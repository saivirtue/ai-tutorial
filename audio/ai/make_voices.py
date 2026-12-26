"""第二步：用 AI 語音把 lines.json 裡的台詞錄成 mp3。

    node audio/ai/lines.mjs                 # 第一步：收集台詞
    python audio/ai/make_voices.py          # 第二步：只錄還沒有的，錄過的不重錄

產生：
    audio/ai/zh/*.mp3、audio/ai/en/*.mp3    錄好的聲音
    shared/voice-pack.js                    哪一句話是哪一個檔（遊戲查這張表）

需要（只有要錄新台詞的人才需要裝，玩遊戲不用）：
    pip install qwen-tts faster-whisper sherpa-onnx pypinyin opencc-python-reimplemented
    還有 ffmpeg。第一次會下載大約 5 GB 的模型，沒有顯示卡也能跑，一句大約一秒。

錄音用 Qwen3-TTS（Apache 2.0，可以自由使用），中文是 Serena（溫柔的女老師），
英文是 Aiden（美式發音）。每錄完一句就讓另一個 AI 聽寫成文字（中文用
SenseVoice、英文用 Whisper），跟原本的台詞比對；聽起來不對就換個亂數重錄，
最多 TRIES 次，還是不行的會列出來，請大人自己聽聽看（很短的字聽寫本來就
常聽錯，不一定真的有問題）。
單獨一個國字另外會量音高，確定聲調沒有唸歪。

重錄某一句：把那個 mp3 刪掉再跑一次。整批換聲音：改下面的 VOICES，加 --all。
"""

import argparse
import difflib
import hashlib
import json
import os
import re
import subprocess
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent

VOICES = {
    "zh": dict(speaker="serena", language="Chinese",
               instruct="用溫柔、親切、開朗的語氣說話，像幼兒園老師在跟小朋友說話，咬字清楚。"),
    "en": dict(speaker="aiden", language="English",
               instruct="Speak clearly, warmly and cheerfully, like a kindergarten teacher talking to young children."),
}

# 單獨一個國字：語氣太活潑，三聲會唸得像二聲。小孩正在學注音，聲調要標準，
# 所以改用平穩的語氣
ONE_CHAR = "用平穩、溫和的語氣，慢慢地、清楚地唸出這一個字，聲調要標準、完整，像國語課本的示範錄音。"

BATCH = 16      # 一次錄幾句
TRIES = 5       # 一句最多錄幾次
PASS = 0.95     # 聽寫跟台詞有多像才算過（1 是一模一樣）

# 照字面唸會怪的，改成這樣唸
READ_AS = {
    "ㄇ字型": "摸字型",          # 注音 ㄇ 唸「摸」
    "y": "Why", "u": "You",      # 單獨一個字母容易唸糊，借同音的字來唸
}

DIGITS = "零一二三四五六七八九十"


def number_zh(n):
    """0～20 的中文唸法：12 → 十二"""
    if n <= 10:
        return DIGITS[n]
    return "二十" if n == 20 else "十" + DIGITS[n - 10]


def spoken(lang, key, text):
    """要交給 AI 唸的字：數字寫成國字、補上句號（單獨一個字沒有句號容易唸壞）"""
    text = READ_AS.get(key, text)
    if lang == "zh":
        text = re.sub(r"\d+", lambda m: number_zh(int(m.group())), text)
        text = re.sub(r"(?<![A-Za-z])\s+|\s+(?![A-Za-z])", "", text)
        text = re.sub(r"[：，]$", "。", text)
    return text if re.search(r"[。！？.!?]$", text) else text + ("。" if lang == "zh" else ".")


# ===== 聽寫檢查 =====

def syllables(text):
    """中文 → 一個一個音（含聲調），這樣同音字就算一樣：他／她／它"""
    from pypinyin import Style, lazy_pinyin
    text = re.sub("[囉嘍喽啰咯]", "了", re.sub("[喔噢]", "哦", text))      # 語助詞怎麼寫都行
    text = text.replace("著", "着")          # 跟著：字典只認得簡體的「着」才會唸輕聲
    text = re.sub(r"\d+", lambda m: number_zh(int(m.group())) if int(m.group()) <= 20 else m.group(), text)
    text = text.replace("+", "加").replace("-", "減").replace("=", "等於")
    text = re.sub(r"[^\w]", "", text.lower())
    return lazy_pinyin(text, style=Style.TONE3, neutral_tone_with_five=True)


# 字母的名字，Whisper 會寫成各種樣子
LETTER_SOUNDS = {
    "a": "a eh hey", "b": "b be bee", "c": "c see sea", "d": "d dee", "e": "e ee he", "g": "g gee",
    "h": "h aitch age", "i": "i eye aye", "j": "j jay", "k": "k kay okay", "l": "l el elle", "m": "m em",
    "n": "n en and", "o": "o oh", "p": "p pee pea", "q": "q cue queue", "r": "r are our", "s": "s es yes",
    "t": "t tee tea", "u": "u you", "v": "v vee we", "x": "x ex eggs", "y": "y why", "f": "f ef eff", "w": "w",
    "z": "z zee see", "two": "two to too", "four": "four for", "eight": "eight ate", "ant": "ant aunt",
    "bye": "bye by buy", "bee": "bee b be", "ten": "ten 10", "one": "one won", "hi": "hi high", "sun": "sun son", "flamingos": "flamingos flamingoes",
}


def likeness(lang, want, heard):
    """聽到的跟原本的有多像：0～1"""
    if lang == "zh":
        if "Pip" in want:             # 中文裡夾的英文名字，聽寫會寫成各種樣子，不比
            want, heard = want.replace("Pip", ""), re.sub(r"[A-Za-z]+|皮+[普匹]?", "", heard)
        a, b = syllables(want), syllables(heard)
        exact = difflib.SequenceMatcher(None, a, b, autojunk=False).ratio()
        # 變調（你好 → ní hǎo）不算錯：聲調不同只扣一點點
        flat = [[re.sub(r"\d", "", s) for s in x] for x in (a, b)]
        return 0.8 * difflib.SequenceMatcher(None, *flat, autojunk=False).ratio() + 0.2 * exact
    clean = lambda t: re.sub(r"[^a-z0-9 ]", "", t.lower()).split()
    a, b = clean(want), clean(heard)
    if len(a) == 1 and len(b) == 1 and b[0] in LETTER_SOUNDS.get(a[0], a[0]).split():
        return 1.0
    return difflib.SequenceMatcher(None, " ".join(a), " ".join(b), autojunk=False).ratio()


def length_ok(lang, text, seconds):
    """太長＝多講了別的，太短＝被切掉"""
    n = len(re.sub(r"\W", "", text.replace("Pip", "皮"))) if lang == "zh" else len(re.findall(r"[aeiouy]+|^[a-z]\.?$", text.lower())) or 1
    return 0.13 * n + 0.08 <= seconds <= 0.42 * n + (0.6 if n == 1 else 1.0)


# ===== 單字的聲調檢查 =====
# 聽寫 AI 聽單一個字只聽得出「是哪個音」，聽不準聲調，所以直接量音高：
# 把一個字切成五段，看高低的樣子最像幾聲。數字是跟 220 Hz 差幾個半音
# （照 Serena 的聲音高度訂的，換別人的聲音要跟著調）。
TONES = {
    "1": [7, 7, 7, 7, 7],        # ˉ 高、平
    "2": [1, 1.5, 3, 5.5, 8],    # ˊ 往上
    "3": [1, -2, -3, -2, 2.5],   # ˇ 低，最後翹起來
    "4": [10, 9, 6, 2, -2],      # ˋ 從高往下掉
}


def tone_distance(wave, rate):
    """跟每一種聲調差多少（越小越像）；量不到音高就回傳 None"""
    import librosa
    wave = librosa.resample(np.asarray(wave, dtype=np.float32), orig_sr=rate, target_sr=16000)
    pitch = librosa.pyin(wave, fmin=80, fmax=600, sr=16000, frame_length=1024, hop_length=160)[0]
    notes = 12 * np.log2(pitch[~np.isnan(pitch)] / 220)
    if len(notes) < 10:
        return None
    shape = np.array([np.median(x) for x in np.array_split(notes[len(notes) // 14:], 5)])
    result = {}
    for tone, ideal in TONES.items():
        diff = shape - np.array(ideal)
        diff = diff - np.clip(np.mean(diff), -2.5, 2.5)      # 整個高一點或低一點沒關係
        result[tone] = float(np.sqrt(np.mean(diff ** 2)))
    return result


def tone_score(wave, rate, char):
    """1 分＝聲調最像該有的那一種，而且夠標準"""
    want = syllables(char)[0][-1]
    distance = tone_distance(wave, rate)
    if want not in TONES or distance is None:
        return 0.5
    closest = min(distance, key=distance.get)
    return max(0.0, 1 - max(0.0, distance[want] - 2.2) / 8) if closest == want else 0.0


# ===== 整理聲音 =====

def tidy(wave, rate):
    """切掉頭尾的空白、音量調成一樣大"""
    wave = np.asarray(wave, dtype=np.float32)
    hop = rate // 100
    level = np.array([np.sqrt(np.mean(wave[i:i + hop] ** 2)) for i in range(0, len(wave), hop)])
    loud = np.where(level > max(level.max() * 0.02, 1e-4))[0]
    if len(loud) == 0:
        return wave
    wave = wave[max(0, (loud[0] - 3) * hop):(loud[-1] + 7) * hop].copy()
    voiced = level[level > level.max() * 0.2]
    gain = 0.13 / max(1e-4, np.sqrt(np.mean(voiced ** 2)))
    wave *= min(gain, 0.95 / max(1e-4, np.abs(wave).max()))
    fade = rate // 100
    wave[:fade] *= np.linspace(0, 1, fade)
    wave[-fade * 3:] *= np.linspace(1, 0, fade * 3)[-len(wave[-fade * 3:]):]
    return wave


def save_mp3(path, wave, rate):
    path.parent.mkdir(exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-",
                    "-codec:a", "libmp3lame", "-b:a", "48k", "-map_metadata", "-1", str(path)],
                   input=wave.astype(np.float32).tobytes(), check=True)


def file_name(key):
    return hashlib.sha1(key.encode()).hexdigest()[:10]


def write_pack(lines, seconds):
    """寫出遊戲要查的那張表（只列真的有錄到的）"""
    pack = {lang: {key: [file_name(key), seconds[f"{lang}/{file_name(key)}"]]
                   for key in lines[lang] if (HERE / lang / f"{file_name(key)}.mp3").exists()}
            for lang in ("zh", "en")}
    body = ",\n".join(f'  {lang}: {{\n' + ",\n".join(
        f"    {json.dumps(k, ensure_ascii=False)}: {json.dumps(v)}" for k, v in pack[lang].items()) + "\n  }"
        for lang in pack)
    (ROOT / "shared/voice-pack.js").write_text(
        "/* AI 錄音的清單：哪一句話 → [檔名, 幾秒]（檔案在 audio/ai/zh、audio/ai/en）\n"
        "   這個檔案是 audio/ai/make_voices.py 自動產生的，不要手改。 */\n"
        f"var VOICE_PACK = {{\n{body}\n}};\n", encoding="utf-8")
    return {lang: len(pack[lang]) for lang in pack}


def mp3_seconds(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                         capture_output=True, text=True).stdout
    return round(float(out), 2)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice")
    parser.add_argument("--whisper", default="small")
    parser.add_argument("--sense", help="SenseVoice 的資料夾（不給就自動下載）")
    parser.add_argument("--all", action="store_true", help="全部重錄")
    parser.add_argument("--tries", type=int, default=TRIES, help="一句最多錄幾次")
    parser.add_argument("--part", default="1/1", help="分幾份同時錄，例如開兩個視窗各跑 1/2、2/2；"
                        "都跑完之後，不加這個選項再跑一次，把清單寫好")
    args = parser.parse_args()

    lines = json.loads((HERE / "lines.json").read_text(encoding="utf-8"))
    jobs = [dict(lang=lang, key=key, text=spoken(lang, key, text), path=HERE / lang / f"{file_name(key)}.mp3",
                 one=lang == "zh" and len(key) == 1, best=None, score=-1.0, heard="")
            for lang in ("en", "zh") for key, text in lines[lang].items()]
    part, parts = map(int, args.part.split("/"))
    todo = [j for j in jobs if args.all or not j["path"].exists()][part - 1::parts]
    print(f"共 {len(jobs)} 句，要錄 {len(todo)} 句", flush=True)

    if todo:
        import torch
        from faster_whisper import WhisperModel
        from opencc import OpenCC
        from qwen_tts import Qwen3TTSModel
        import librosa
        import sherpa_onnx

        gpu = torch.cuda.is_available()
        threads = max(1, (os.cpu_count() or 4) // parts)
        torch.set_num_threads(threads)
        tts = Qwen3TTSModel.from_pretrained(args.model, device_map="cuda" if gpu else "cpu",
                                            dtype=torch.bfloat16, attn_implementation="sdpa")
        ear = WhisperModel(args.whisper, device="cuda" if gpu else "cpu", compute_type="default" if gpu else "int8",
                           cpu_threads=threads)
        if not args.sense:
            from huggingface_hub import snapshot_download
            args.sense = snapshot_download("csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17",
                                           allow_patterns=["model.int8.onnx", "tokens.txt"])
        ear_zh = sherpa_onnx.OfflineRecognizer.from_sense_voice(
            model=f"{args.sense}/model.int8.onnx", tokens=f"{args.sense}/tokens.txt",
            num_threads=threads, language="zh", use_itn=False)
        simplify = OpenCC("t2s")

        def listen(lang, wave, rate):
            wave = librosa.resample(np.pad(wave, (rate // 4, rate // 4)), orig_sr=rate, target_sr=16000)
            if lang == "zh":
                stream = ear_zh.create_stream()
                stream.accept_waveform(16000, wave)
                ear_zh.decode_stream(stream)
                return stream.result.text
            return "".join(s.text for s in ear.transcribe(wave, language=lang, beam_size=3,
                                                          condition_on_previous_text=False)[0]).strip()

        for attempt in range(args.tries):
            left = sorted((j for j in todo if j["score"] < PASS), key=lambda j: (j["lang"], len(j["text"])))
            if not left:
                break
            print(f"— 第 {attempt + 1} 輪：{len(left)} 句", flush=True)
            # 中文、英文分開錄（聲音不一樣）；長度差不多的放一起，比較快
            kinds = [[j for j in left if j["lang"] == "en"], [j for j in left if j["one"]],
                     [j for j in left if j["lang"] == "zh" and not j["one"]]]
            groups = [kind[i:i + BATCH] for kind in kinds for i in range(0, len(kind), BATCH)]
            for turn, group in enumerate(groups):
                voice = VOICES[group[0]["lang"]]
                torch.manual_seed(1000 * attempt + turn)
                waves, rate = tts.generate_custom_voice(
                    text=[simplify.convert(j["text"]) if j["lang"] == "zh" else j["text"] for j in group],
                    language=[voice["language"]] * len(group), speaker=[voice["speaker"]] * len(group),
                    instruct=[ONE_CHAR if group[0]["one"] else voice["instruct"]] * len(group),
                    max_new_tokens=int(20 + 6 * max(len(j["text"]) for j in group)))
                for job, wave in zip(group, waves):
                    wave = tidy(wave, rate)
                    heard = listen(job["lang"], wave, rate)
                    if job["one"]:
                        # 聽寫只比音（ㄇㄚ），聲調用量的
                        same = likeness("zh", job["text"], heard) >= 0.79
                        score = 0.5 * same + 0.5 * tone_score(wave, rate, job["key"])
                    else:
                        score = likeness(job["lang"], job["text"], heard)
                    if not length_ok(job["lang"], job["text"], len(wave) / rate):
                        score -= 0.5
                    if score > job["score"]:
                        job.update(score=score, heard=heard, best=(wave, rate))
                        if score >= PASS:             # 聽寫對得上才存，中途停掉也不會留下沒檢查的
                            save_mp3(job["path"], wave, rate)
                            job["best"] = None
                print(f"  {turn + 1}/{len(groups)}", flush=True)

        doubtful = sorted((j for j in todo if j["score"] < PASS), key=lambda j: j["score"])
        print(f"\n聽寫對得上：{len(todo) - len(doubtful)} 句；請大人聽聽看：{len(doubtful)} 句")
        for j in doubtful:
            save_mp3(j["path"], *j["best"])           # 錄了幾次都不確定：留最像的那一次
            print(f"  {j['score']:.2f}  {j['text']}　聽成「{j['heard']}」　{j['path'].relative_to(ROOT)}")

    if parts > 1:
        return

    # 台詞改掉之後，沒人用的舊錄音收掉
    used = {j["path"] for j in jobs}
    for lang in ("zh", "en"):
        for old in (HERE / lang).glob("*.mp3"):
            if old not in used:
                old.unlink()

    seconds = {f"{j['lang']}/{j['path'].stem}": mp3_seconds(j["path"]) for j in jobs if j["path"].exists()}
    print("寫好 shared/voice-pack.js：", write_pack(lines, seconds))


if __name__ == "__main__":
    main()
