/* 共用語音模組：唸題目、鼓勵話、英文單字
   ────────────────────────────────────────────────
   一句話要用什麼聲音唸，照這個順序找，找到就用：
     1. 家人錄的（audio/、audio/en/）
     2. 事先用 AI 語音錄好的（audio/ai/，清單在 shared/voice-pack.js）
     3. 瀏覽器內建的機器語音（最後才用；聽起來像機器人）
   AI 語音是「先錄好的 mp3」，不是玩的時候才上網產生：不用錢、不用等、
   沒網路也能播。遊戲裡加了新台詞，重跑 audio/ai/ 的工具就會補錄，
   還沒補之前自動用機器語音頂著。
   被 🔇 靜音時全部靜默跳過——遊戲照常能玩。 */

/* 這個檔案最外層的變數全部用 var，不要用 let/const——某些電視盒的
   WebView 對「最外層 let/const」有相容性 bug（函式讀不到），var 沒
   有這個問題。函式內部的 let/const 不受影響，不用改。 */
var SPEECH_KEY = "speech-enabled";   // 記住 🔊/🔇 的選擇

// 這個檔案所在的網站根目錄（例如本機是 "/"，GitHub Pages 是 "/ai-tutorial/"）。
// 錄音檔路徑要靠它組出來，寫死 "/audio/" 在 Pages 上會找不到。
var SITE_ROOT = (function () {
  try {
    var src = document.currentScript && document.currentScript.src;
    if (src) return src.replace(/shared\/speech\.js(\?.*)?$/, "");
  } catch (e) {}
  return "/";
})();

var speechEnabled = localStorage.getItem(SPEECH_KEY) !== "off";
var chineseVoice = null;
var englishVoice = null;

// 挑中文語音（優先台灣 zh-TW）和英文語音（優先美式 en-US）。
// 同語系裡優先選「進階／加強」版語音——聽起來自然很多，沒那麼像機器人。
// macOS：系統設定 → 輔助使用 → 語音內容，可以下載「Mei-Jia（進階）」之類的語音。
function pickVoice() {
  if (!window.speechSynthesis) return;
  const voices = speechSynthesis.getVoices();
  const isEnhanced = (v) => /enhanced|premium|進階|加強/i.test(v.name);

  const zhVoices = voices.filter((v) => v.lang === "zh-TW");
  chineseVoice =
    zhVoices.find(isEnhanced) ||
    zhVoices[0] ||
    voices.find((v) => v.lang.startsWith("zh")) ||
    null;

  // 英文語音：Windows／Chrome 上中英文常常一個是 Google、一個是 Microsoft，音色差很多，
  // 所以那兩家優先挑同一家。iPhone／Mac 的語音全是 Apple 的，不用配對；而且清單裡有很多
  // 「怪聲音」（Bells、Bubbles、Zarvox…）和還沒下載的語音，挑到會沒聲音——
  // 所以 Apple 裝置一律用系統預設的英文語音（通常是 Samantha）。
  const family = chineseVoice ? voiceFamily(chineseVoice) : null;
  const pairable = family === "google" || family === "microsoft";
  const sameFamily = (v) => pairable && voiceFamily(v) === family;
  const enVoices = voices.filter((v) => v.lang === "en-US" || v.lang === "en_US");
  const safe = enVoices.filter((v) => !NOVELTY_VOICES.test(v.name));
  englishVoice =
    safe.find(sameFamily) ||
    (pairable ? null : safe.find((v) => v.default)) ||
    safe.find((v) => /^samantha$/i.test(v.name)) ||
    safe.find(isEnhanced) ||
    safe[0] ||
    voices.find((v) => v.lang.startsWith("en")) ||
    null;
}

// Apple 裝置內建的「特效」語音：唱歌、氣泡、外星人……念單字不能用
var NOVELTY_VOICES = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|grandma|grandpa|junior|ralph|fred|kathy|rocko|eddy|flo|reed|sandy|shelley/i;

// 語音是哪一家做的：看名字
function voiceFamily(v) {
  const name = (v.name || "").toLowerCase();
  if (name.indexOf("google") >= 0) return "google";
  if (name.indexOf("microsoft") >= 0) return "microsoft";
  return "other";
}

if (window.speechSynthesis) {
  pickVoice();
  // 有些瀏覽器語音清單是之後才載入的
  speechSynthesis.onvoiceschanged = pickVoice;
}

var voicePitch = 1;      // 音高（1 是平常）；角色要尖尖的聲音就用 withPitch() 暫時調高

// withPitch(1.5, function () { sayEnglish("dog"); })：這一句用尖尖的聲音唸
// （音高是「呼叫當下」讀的，所以唸完馬上改回來，不會影響後面的語音）
function withPitch(pitch, fn) {
  voicePitch = pitch;
  try { fn(); } finally { voicePitch = 1; }
}

var NORMAL_RATE = 0.9;   // 平常說話的速度（稍微慢一點，小孩聽得清楚）
var SLOW_RATE = 0.6;     // 「跟我唸」示範用的慢速

/* ===== 播放錄好的聲音 =====
   全站共用同一個 <audio>：iPhone 規定「手指碰過才能出聲」是一個一個
   <audio> 在算的，每句話都開新的，第二句開始就會沒聲音。 */

var voicePlayer = null;
var voiceTicket = 0;       // 每講一句新的就加一：舊的看到號碼變了就不再往下播
var voiceTimer = null;
var voiceDone = null;      // 現在這一句唸完要通知誰
var CLAUSE_GAP_MS = 160;   // 一句話拆成幾段播的時候，標點的地方停多久

function getVoicePlayer() {
  if (!voicePlayer) voicePlayer = new Audio();
  return voicePlayer;
}

// 馬上閉嘴（換題目、離開遊戲時用）。被打斷的那一句也會收到「唸完了」，
// 在等它的流程才不會卡住。
function stopSpeaking() {
  voiceTicket++;
  clearTimeout(voiceTimer);
  try {
    if (voicePlayer) voicePlayer.pause();
    if (window.speechSynthesis) speechSynthesis.cancel();
  } catch (e) {}
  var waiting = voiceDone;
  voiceDone = null;
  if (waiting) setTimeout(waiting, 0);
}

// 依序播放 clips：[{ url, sec（大約幾秒，不知道就不給）, gap（播完停多久）}]
// 任何一個播不出來就呼叫 onFail（改用別的聲音）；全部播完呼叫 onDone
function playClips(clips, rate, onDone, onFail) {
  stopSpeaking();
  var ticket = voiceTicket;
  var pitch = voicePitch;       // 呼叫當下的音高，等一下就會被改回去
  voiceDone = onDone;

  function finish() {
    if (ticket !== voiceTicket) return;
    var cb = voiceDone;
    voiceDone = null;
    if (cb) cb();
  }

  function playAt(i) {
    if (ticket !== voiceTicket) return;
    if (i >= clips.length) { finish(); return; }
    var clip = clips[i];
    var settled = false;

    function next(ok) {
      if (settled || ticket !== voiceTicket) return;
      settled = true;
      clearTimeout(voiceTimer);
      if (ok) {
        if (clip.gap && i < clips.length - 1) voiceTimer = setTimeout(function () { playAt(i + 1); }, clip.gap);
        else playAt(i + 1);
      } else {
        voiceDone = null;       // 交給 onFail 接手，這裡不要再通知一次
        onFail();
      }
    }

    try {
      var player = getVoicePlayer();
      player.onended = function () { next(true); };
      player.onerror = function () { next(false); };
      player.src = clip.url;
      // 角色的聲音要尖尖的：關掉「保持音高」再加快一點，聽起來就像小外星人
      var speed = pitch === 1 ? rate : rate * (1 + (pitch - 1) * 0.6);
      player.preservesPitch = player.webkitPreservesPitch = pitch === 1;
      player.defaultPlaybackRate = speed;
      player.playbackRate = speed;
      var started = player.play();
      if (started && started.catch) started.catch(function (err) {
        // 還沒有人碰過畫面，瀏覽器不准出聲：安靜就好，不要改用機器語音
        next(!!err && err.name === "NotAllowedError");
      });
      // 保險：onended 沒來也不能卡住
      voiceTimer = setTimeout(function () { next(true); }, (clip.sec || 6) * 1000 / speed + 4000);
    } catch (e) {
      next(false);
    }
  }
  playAt(0);
}

/* ===== AI 語音包 =====
   VOICE_PACK（shared/voice-pack.js，工具自動產生）：
     { zh: { "要唸的話": [檔名, 秒數], … }, en: { … } } */

// 查表用的寫法：不管空格、大小寫和句尾標點（"讚！" 和 "讚。" 是同一句）
function voiceKey(lang, text) {
  var key = String(text).toLowerCase().replace(/[。！？：，、!?:,.\s]+$/, "").replace(/^\s+/, "");
  return lang === "zh" ? key.replace(/\s+/g, "") : key.replace(/\s+/g, " ");
}

// 把一句話對應到錄好的檔案。整句有錄就用整句；沒有就拆開來接，
// 每次都挑最長的一段：
//   "讚！3 加 2 等於幾？"             → 「讚」＋「3加2等於幾」
//   "I see a cat and two dogs."      → "i see"＋"a cat"＋"and"＋"two dogs"
// 只要有一段沒錄到就回傳 null（整句改用別的聲音，不要一句話兩種聲音）
function packClips(lang, text) {
  var pack = typeof VOICE_PACK !== "undefined" && VOICE_PACK[lang];
  if (!pack) return null;
  var parts = lang === "zh"
    ? String(text).match(/[^。！？：，]+[。！？：，]*/g)
    : String(text).match(/\S+/g);
  if (!parts) return null;

  var clips = [];
  var i = 0;
  while (i < parts.length) {
    var found = null;
    for (var j = parts.length; j > i && !found; j--) {
      var piece = parts.slice(i, j).join(lang === "zh" ? "" : " ");
      var entry = pack[voiceKey(lang, piece)];
      if (entry) {
        found = {
          url: SITE_ROOT + "audio/ai/" + lang + "/" + entry[0] + ".mp3",
          sec: entry[1],
          gap: /[。！？：，!?:,.]\s*$/.test(piece) ? CLAUSE_GAP_MS : 0,
        };
        i = j;
      }
    }
    if (!found) return null;
    clips.push(found);
  }
  return clips;
}

/* ===== 機器語音（最後的備案） ===== */

// 唸出一段話（會先打斷上一句，遊戲節奏才不會拖）
// onDone：唸完會呼叫（沒開聲音、或語音壞掉時也會呼叫，不會把流程卡死）
// rate：語速，不給就用 NORMAL_RATE
function speak(text, voice, lang, onDone, rate) {
  var speed = rate || NORMAL_RATE;
  var finished = false;
  function done() {
    if (finished) return;
    finished = true;
    if (onDone) onDone();
  }

  try {
    if (!speechEnabled || !window.speechSynthesis) {
      done();
      return;
    }
    stopSpeaking();
    const utterance = new SpeechSynthesisUtterance(text);
    if (voice) utterance.voice = voice;
    utterance.lang = lang;
    utterance.rate = speed;
    utterance.pitch = voicePitch;
    utterance.onend = done;
    utterance.onerror = done;
    speechSynthesis.speak(utterance);

    // 保險：有些瀏覽器的 onend 不一定會來，估一個時間硬叫一次，
    // 免得「等唸完再錄音」永遠等不到。唸得越慢就要等越久。
    setTimeout(done, (1200 + text.length * 180) * (NORMAL_RATE / speed));
  } catch (e) {
    done();   // 語音壞了也不能讓遊戲壞掉
  }
}

/* ===== 遊戲用的：say 中文、sayEnglish 英文 ===== */

// 有 AI 錄音就播錄音，沒有就用機器語音。clipRate 是錄音檔的播放速度，1 是原速
function sayPacked(lang, text, onDone, clipRate, robot) {
  if (!speechEnabled) {
    if (onDone) onDone();
    return;
  }
  var clips = packClips(lang, text);
  if (clips) playClips(clips, clipRate, onDone, robot);
  else robot();
}

function say(text, onDone) {
  sayPacked("zh", text, onDone, 1, function () { speak(text, chineseVoice, "zh-TW", onDone); });
}

// 慢慢唸（跟讀小鸚鵡示範用：唸慢一點小孩才聽得出每個音）
// 錄音檔放太慢聲音會糊掉，所以比機器語音的慢速快一點
var SLOW_CLIP_RATE = 0.8;

function saySlow(text, onDone) {
  sayPacked("zh", text, onDone, SLOW_CLIP_RATE, function () {
    speak(text, chineseVoice, "zh-TW", onDone, SLOW_RATE);
  });
}

// 唸英文（ABC 小火車用）
// 英文的語速：預設跟中文一樣；剛開始學的遊戲可以自己把它調慢（例如英語日小考）
var englishRate = NORMAL_RATE;

function sayEnglish(text, onDone) {
  sayPacked("en", text, onDone, englishRate / NORMAL_RATE, function () {
    speak(text, englishVoice, "en-US", onDone, englishRate);
  });
}

/* ===== 英文錄音檔（audio/en/） =====
   想讓小孩聽到爸爸媽媽的聲音，或是要跟學校的發音一模一樣，就自己錄。
   把錄好的 mp3 放進 audio/en/，檔名照清單，不用改任何程式碼：
     audio/en/cat.mp3　audio/en/letter-b.mp3　audio/en/good-morning.mp3
   遊戲會先找家人的錄音檔，找不到才用 AI 語音。清單見 audio/README.md。 */

var englishClipsAvailable = false;   // audio/en/ 有放錄音檔嗎？（開頁面時偵測一次）

try {
  // 探測一個一定會被需要的檔案；有就代表家人錄過了，聽力題不用擔心沒聲音
  fetch(SITE_ROOT + "audio/en/cat.mp3", { method: "HEAD" })
    .then(function (res) { englishClipsAvailable = res.ok; })
    .catch(function () {});
} catch (e) {}

// 聽得到英文嗎？沒開聲音、或這台裝置沒有英文語音又沒有錄音檔，就是聽不到。
// 聽力題用這個決定要不要改成顯示文字，不要讓小孩卡在只有一個喇叭圖示的題目。
function canHearEnglish() {
  if (!speechEnabled) return false;
  if (englishClipsAvailable || (typeof VOICE_PACK !== "undefined" && !!VOICE_PACK.en)) return true;
  return !!window.speechSynthesis && englishVoice !== null;
}

// 試過、確定沒有的錄音檔就記下來，不要每次都去要一次（會一直 404）
var missingClips = {};

// 播家人錄的檔案；沒有這個檔就呼叫 otherwise()
function playFamilyClip(url, rate, onDone, otherwise) {
  if (missingClips[url]) {
    otherwise();
    return;
  }
  playClips([{ url: url }], rate, onDone, function () {
    missingClips[url] = true;
    otherwise();
  });
}

// 唸英文：先找家人的錄音，沒有就 sayEnglish（AI 語音 → 機器語音）。
// onDone 一定會被呼叫。clipName：錄音檔檔名（不含 .mp3）；不給就用 text 當檔名。
function sayEnglishClip(text, onDone, clipName) {
  if (!speechEnabled) {
    if (onDone) onDone();
    return;
  }
  // 沒有家人錄音的時候不要每次都去試，直接用 AI 語音
  if (!englishClipsAvailable) {
    sayEnglish(text, onDone);
    return;
  }
  var url = SITE_ROOT + "audio/en/" + encodeURIComponent(clipName || text) + ".mp3";
  playFamilyClip(url, 1, onDone, function () { sayEnglish(text, onDone); });
}

/* ===== 家人的中文錄音（跟讀小鸚鵡專用） =====
   把錄好的檔案放進 repo 根目錄的 audio/ 資料夾，檔名是「要唸的字」，
   例如 audio/你.mp3、audio/你好.mp3——不用改任何程式碼，遊戲會自動
   優先播放，找不到才用 AI 語音。 */

// sayWithClip(要唸的字, 唸完要做什麼, 要不要慢慢唸)
// onDone 一定會被呼叫——就算靜音、沒有錄音檔、或播放失敗也一樣。
// 這很重要：跟讀小鸚鵡是「唸完就自動開始錄音」，onDone 沒來就會卡住。
function sayWithClip(text, onDone, slow) {
  // 靜音時不出聲，但還是要回報「唸完了」，不然流程會停在這裡
  if (!speechEnabled) {
    if (onDone) onDone();
    return;
  }
  var url = SITE_ROOT + "audio/" + encodeURIComponent(text) + ".mp3";
  playFamilyClip(url, slow ? SLOW_CLIP_RATE : 1, onDone, function () {
    if (slow) saySlow(text, onDone);
    else say(text, onDone);
  });
}

/* ===== 鼓勵語 ===== */

/* 鼓勵語刻意都很短（一到三個字）——講太長會拖慢節奏，而且下一題的
   題目會把它打斷，聽起來反而更亂。想聽長一點的就自己加長。 */
var CHEERS = ["讚！", "答對了！", "好棒！", "太厲害！", "對！"];
var ENCOURAGES = ["再試一次！", "再想想！", "差一點點！", "加油！"];

function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function cheer() {
  say(randomFrom(CHEERS));
}

function encourage() {
  say(randomFrom(ENCOURAGES));
}

/* ===== 🔊/🔇 切換鈕：放在遊戲頁右上角 ===== */

function createSpeechToggle() {
  const btn = document.createElement("button");
  btn.id = "speech-toggle";
  btn.style.cssText =
    "position:fixed;top:10px;right:10px;z-index:100;font-size:26px;" +
    "background:rgba(0,0,0,0.3);border:none;border-radius:50%;" +
    "width:52px;height:52px;cursor:pointer;";
  const refresh = () => (btn.textContent = speechEnabled ? "🔊" : "🔇");
  refresh();
  btn.onclick = () => {
    speechEnabled = !speechEnabled;
    localStorage.setItem(SPEECH_KEY, speechEnabled ? "on" : "off");
    if (!speechEnabled) stopSpeaking();
    if (speechEnabled) say("打開聲音囉！");
    refresh();
  };
  document.body.appendChild(btn);
}

/* 手機瀏覽器規定：要等使用者碰過畫面才能出聲。
   iPhone Safari 更嚴格：第一次 speechSynthesis.speak() 一定要在「手指放開」那一下
   （touchend／click）裡面呼叫，光是 resume() 不算——不然之後念什麼都沒聲音。
   所以第一次碰畫面時先念一句聽不到的空白（音量 0）「解鎖」，之後的 say() 就都能出聲了。 */
var speechUnlocked = false;
// 一小段空白的 wav（8 個取樣點），只拿來解鎖用
var SILENCE = "data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YRAAAAAAAAAAAAAAAAAAAAAAAAAA";
function unlockSpeech() {
  if (speechUnlocked) return;
  speechUnlocked = true;
  try {
    if (window.speechSynthesis) {
      speechSynthesis.resume();
      var u = new SpeechSynthesisUtterance(" ");
      u.volume = 0;
      speechSynthesis.speak(u);
    }
    // 播錄音用的那個 <audio> 也要「解鎖」：放一段很短的空白，之後用 setTimeout
    // 觸發（不是直接在點擊事件裡）也不會被瀏覽器的自動播放限制擋掉。
    // 正在講話就不用了——能出聲代表已經解鎖過
    var player = getVoicePlayer();
    if (player.paused) {
      player.src = SILENCE;
      player.play().catch(function () {});
    }
  } catch (e) {}
}
document.addEventListener("touchend", unlockSpeech, { once: true, capture: true });
document.addEventListener("click", unlockSpeech, { once: true, capture: true });
document.addEventListener("keydown", unlockSpeech, { once: true, capture: true });
