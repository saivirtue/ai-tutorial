/* 英文題庫：所有英文遊戲共用
   ────────────────────────────────────────────────
   分三批，他熟了一批，下一批就自己打開（見最下面「一批一批打開」）：
     第 1 批　學校單字表 Aa～Mm（第一次英語日測驗 Part 1～Part 4）
     第 2 批　Nn～Zz（學校的單字表還沒發，先放常見的字；發了再換成學校的）
     第 3 批　短短的、照字母的音就唸得出來的字（bat、bed、box……）
   要加字：照樣子加一行就好，不用改遊戲程式；加完要補錄聲音（見 README）。

   中文用 shared/zhuyin.js 的寫法：國字後面用 [ ] 放注音，
   例如 "螞[ㄇㄚˇ]蟻[ㄧˇ]"。要拿掉注音只留國字，用 zyPlain()。

   最外層變數用 var，不要用 let/const——某些電視盒的 WebView 對
   「最外層 let/const」有相容性 bug（函式讀不到）。 */

/* ===== 第 1 批（學校 Part 1 + Part 4）：字母 ＋ 單字 =====
   upper：大寫　lower：小寫　word：單字表上的單字
   zh：中文（含注音）　emoji：題目用的圖
   home：住在單字樂園的哪裡——sky 天空／land 草地／water 水裡 */
var EXAM_LETTERS = [
  { upper: "A", lower: "a", word: "ant",    zh: "螞[ㄇㄚˇ]蟻[ㄧˇ]",          emoji: "🐜", home: "land" },
  { upper: "B", lower: "b", word: "bird",   zh: "鳥[ㄋㄧㄠˇ]",                emoji: "🐦", home: "sky" },
  { upper: "C", lower: "c", word: "cat",    zh: "貓[ㄇㄠ]",                  emoji: "🐱", home: "land" },
  { upper: "D", lower: "d", word: "dog",    zh: "狗[ㄍㄡˇ]",                 emoji: "🐶", home: "land" },
  { upper: "E", lower: "e", word: "egg",    zh: "蛋[ㄉㄢˋ]",                 emoji: "🥚", home: "land" },
  { upper: "F", lower: "f", word: "fish",   zh: "魚[ㄩˊ]",                  emoji: "🐟", home: "water" },
  { upper: "G", lower: "g", word: "girl",   zh: "女[ㄋㄩˇ]孩[ㄏㄞˊ]",         emoji: "👧", home: "land" },
  { upper: "H", lower: "h", word: "hat",    zh: "帽[ㄇㄠˋ]子[˙ㄗ]",          emoji: "🎩", home: "land" },
  { upper: "I", lower: "i", word: "insect", zh: "昆[ㄎㄨㄣ]蟲[ㄔㄨㄥˊ]",      emoji: "🐛", home: "land" },
  { upper: "J", lower: "j", word: "jet",    zh: "噴[ㄆㄣ]射[ㄕㄜˋ]機[ㄐㄧ]",  emoji: "🛩️", home: "sky" },
  { upper: "K", lower: "k", word: "kite",   zh: "風[ㄈㄥ]箏[ㄓㄥ]",          emoji: "🪁", home: "sky" },
  { upper: "L", lower: "l", word: "lion",   zh: "獅[ㄕ]子[˙ㄗ]",             emoji: "🦁", home: "land" },
  { upper: "M", lower: "m", word: "monkey", zh: "猴[ㄏㄡˊ]子[˙ㄗ]",          emoji: "🐵", home: "land" },
];

/* ===== 第 2 批：Nn～Zz =====
   x 開頭的字太難（xylophone），所以用 x 結尾的 fox。 */
var MORE_LETTERS = [
  { upper: "N", lower: "n", word: "nose",     zh: "鼻[ㄅㄧˊ]子[˙ㄗ]",       emoji: "👃", home: "land" },
  { upper: "O", lower: "o", word: "octopus",  zh: "章[ㄓㄤ]魚[ㄩˊ]",        emoji: "🐙", home: "water" },
  { upper: "P", lower: "p", word: "pig",      zh: "豬[ㄓㄨ]",               emoji: "🐷", home: "land" },
  { upper: "Q", lower: "q", word: "queen",    zh: "女[ㄋㄩˇ]王[ㄨㄤˊ]",      emoji: "👸", home: "land" },
  { upper: "R", lower: "r", word: "rabbit",   zh: "兔[ㄊㄨˋ]子[˙ㄗ]",       emoji: "🐰", home: "land" },
  { upper: "S", lower: "s", word: "sun",      zh: "太[ㄊㄞˋ]陽[ㄧㄤˊ]",      emoji: "☀️", home: "sky" },
  { upper: "T", lower: "t", word: "tiger",    zh: "老[ㄌㄠˇ]虎[ㄏㄨˇ]",      emoji: "🐯", home: "land" },
  { upper: "U", lower: "u", word: "umbrella", zh: "雨[ㄩˇ]傘[ㄙㄢˇ]",       emoji: "☂️", home: "land" },
  { upper: "V", lower: "v", word: "van",      zh: "廂[ㄒㄧㄤ]型[ㄒㄧㄥˊ]車[ㄔㄜ]", emoji: "🚐", home: "land" },
  { upper: "W", lower: "w", word: "wolf",     zh: "狼[ㄌㄤˊ]",              emoji: "🐺", home: "land" },
  { upper: "X", lower: "x", word: "fox",      zh: "狐[ㄏㄨˊ]狸[ㄌㄧˊ]",      emoji: "🦊", home: "land" },
  { upper: "Y", lower: "y", word: "yam",      zh: "地[ㄉㄧˋ]瓜[ㄍㄨㄚ]",     emoji: "🍠", home: "land" },
  { upper: "Z", lower: "z", word: "zebra",    zh: "斑[ㄅㄢ]馬[ㄇㄚˇ]",      emoji: "🦓", home: "land" },
];

/* ===== 第 3 批：只有單字 =====
   短、常見、照字母的音拼得出來——外面的英文課教自然發音，就是從這種字開始。 */
var MORE_WORDS = [
  { word: "bat",  zh: "蝙[ㄅㄧㄢ]蝠[ㄈㄨˊ]",  emoji: "🦇", home: "sky" },
  { word: "bee",  zh: "蜜[ㄇㄧˋ]蜂[ㄈㄥ]",    emoji: "🐝", home: "sky" },
  { word: "star", zh: "星[ㄒㄧㄥ]星[ㄒㄧㄥ]", emoji: "⭐", home: "sky" },
  { word: "bed",  zh: "床[ㄔㄨㄤˊ]",          emoji: "🛏️", home: "land" },
  { word: "box",  zh: "箱[ㄒㄧㄤ]子[˙ㄗ]",    emoji: "📦", home: "land" },
  { word: "bus",  zh: "公[ㄍㄨㄥ]車[ㄔㄜ]",   emoji: "🚌", home: "land" },
  { word: "car",  zh: "汽[ㄑㄧˋ]車[ㄔㄜ]",    emoji: "🚗", home: "land" },
  { word: "cup",  zh: "杯[ㄅㄟ]子[˙ㄗ]",      emoji: "🥤", home: "land" },
  { word: "hen",  zh: "母[ㄇㄨˇ]雞[ㄐㄧ]",    emoji: "🐔", home: "land" },
  { word: "key",  zh: "鑰[ㄧㄠˋ]匙[ㄕˊ]",     emoji: "🔑", home: "land" },
  { word: "map",  zh: "地[ㄉㄧˋ]圖[ㄊㄨˊ]",   emoji: "🗺️", home: "land" },
  { word: "pen",  zh: "筆[ㄅㄧˇ]",            emoji: "🖊️", home: "land" },
  { word: "frog", zh: "青[ㄑㄧㄥ]蛙[ㄨㄚ]",   emoji: "🐸", home: "water" },
  { word: "ship", zh: "船[ㄔㄨㄢˊ]",          emoji: "🚢", home: "water" },
];

// 長得像、小孩容易搞混的字母（小寫）：出選項時會刻意放進去
var CONFUSABLE = {
  b: "d", d: "b", i: "j", j: "i", c: "e", e: "c", g: "j", h: "k", k: "h",
  p: "q", q: "p", m: "n", n: "m", u: "v", v: "u", w: "v", y: "v", f: "t", t: "f",
};

/* ===== Part 2：數字 1～10 ===== */
var EXAM_NUMBERS = [
  { digit: "1", word: "one" },
  { digit: "2", word: "two" },
  { digit: "3", word: "three" },
  { digit: "4", word: "four" },
  { digit: "5", word: "five" },
  { digit: "6", word: "six" },
  { digit: "7", word: "seven" },
  { digit: "8", word: "eight" },
  { digit: "9", word: "nine" },
  { digit: "10", word: "ten" },
];

/* ===== Part 3：生活對話 ＋ 中文翻譯 =====
   clip：錄音檔檔名（audio/en/ 底下，不含 .mp3）
   Goodbye / Bye / See you 三句的中文都是「再見」，所以遊戲用中文
   一樣就算對（不會把它們放在同一題當錯誤選項）。 */
var EXAM_PHRASES = [
  { en: "Good morning.",     clip: "good-morning",   zh: "早[ㄗㄠˇ]安[ㄢ]。" },
  { en: "Hi!",               clip: "hi",             zh: "嗨[ㄏㄞ]！" },
  { en: "Hello!",            clip: "hello",          zh: "哈[ㄏㄚ]囉[ㄌㄨㄛ]！" },
  { en: "Line up, please.",  clip: "line-up-please", zh: "請[ㄑㄧㄥˇ]排[ㄆㄞˊ]隊[ㄉㄨㄟˋ]。" },
  { en: "Look!",             clip: "look",           zh: "看[ㄎㄢˋ]！" },
  { en: "Are you ready?",    clip: "are-you-ready",  zh: "準[ㄓㄨㄣˇ]備[ㄅㄟˋ]好[ㄏㄠˇ]了[˙ㄌㄜ]嗎[˙ㄇㄚ]？" },
  { en: "Yes.",              clip: "yes",            zh: "好[ㄏㄠˇ]了[˙ㄌㄜ]。" },
  { en: "Watch out!",        clip: "watch-out",      zh: "小[ㄒㄧㄠˇ]心[ㄒㄧㄣ]！" },
  { en: "Goodbye.",          clip: "goodbye",        zh: "再[ㄗㄞˋ]見[ㄐㄧㄢˋ]。" },
  { en: "Bye.",              clip: "bye",            zh: "再[ㄗㄞˋ]見[ㄐㄧㄢˋ]。" },
  { en: "See you.",          clip: "see-you",        zh: "再[ㄗㄞˋ]見[ㄐㄧㄢˋ]。" },
];

// 跟第 2 批單字一起打開
var MORE_PHRASES = [
  { en: "Thank you.",        clip: "thank-you",      zh: "謝[ㄒㄧㄝˋ]謝[ㄒㄧㄝˋ]。" },
  { en: "You're welcome.",   clip: "youre-welcome",  zh: "不[ㄅㄨˊ]客[ㄎㄜˋ]氣[ㄑㄧˋ]。" },
  { en: "How are you?",      clip: "how-are-you",    zh: "你[ㄋㄧˇ]好[ㄏㄠˇ]嗎[˙ㄇㄚ]？" },
  { en: "I'm fine.",         clip: "im-fine",        zh: "我[ㄨㄛˇ]很[ㄏㄣˇ]好[ㄏㄠˇ]。" },
  { en: "I'm sorry.",        clip: "im-sorry",       zh: "對[ㄉㄨㄟˋ]不[ㄅㄨˋ]起[ㄑㄧˇ]。" },
  { en: "Help me, please.",  clip: "help-me",        zh: "請[ㄑㄧㄥˇ]幫[ㄅㄤ]我[ㄨㄛˇ]。" },
];

// 錯的選項：中文不能跟答案一樣，彼此也不能一樣（Goodbye／Bye／See you 都是再見，
// 不然一題裡會出現兩個一模一樣的「再見」）
function otherPhrases(target, n) {
  var used = [target.zh];
  return shuffle(EXAM_PHRASES).filter(function (x) {
    if (used.indexOf(x.zh) >= 0) return false;
    used.push(x.zh);
    return true;
  }).slice(0, n);
}

/* ===== 一批一批打開 =====
   一次全部丟出來他會累，永遠只有那 13 個他會膩。所以：
     第 1 批有 WAVE_NEED 個（字母或單字都算）第一次就答對過 → 打開第 2 批
     第 2 批也是 → 打開第 3 批
   打開過就不會再關起來。
   大人想直接全部打開：網址後面加 ?open=all（記在這台裝置）；?open=auto 改回自動。

   遊戲用這兩個清單（打開新的一批時，會直接加進同一個清單裡）：
     EXAM_LETTERS　有字母的（字母題用）
     EXAM_WORDS　　所有打開的單字（單字題用） */

var WAVE_NEED = 10;
var WAVE_KEY = "englishWave";
var EXAM_WORDS = EXAM_LETTERS.slice();
var examWave = 1;

function addToExam(items, hasLetter) {
  items.forEach(function (item) {
    // 第 3 批沒寫字母：用單字的第一個字母，「它的開頭是哪個字母」才問得出來
    item.lower = item.lower || item.word.charAt(0);
    item.upper = item.upper || item.lower.toUpperCase();
    if (hasLetter) EXAM_LETTERS.push(item);
    EXAM_WORDS.push(item);
  });
}

// 這一批熟了幾個（字母、單字分開算，取多的那邊）
function waveKnown(items) {
  function count(idOf) { return items.filter(function (i) { return boxOf(idOf(i)) >= 2; }).length; }
  return Math.max(count(letterId), count(wordId));
}

// 看看要不要打開下一批；有新打開的就回傳 true
function openWaves() {
  var before = examWave;
  var saved = 1;
  try { saved = +localStorage.getItem(WAVE_KEY) || 1; } catch (e) {}
  if (examWave < 2 && (saved >= 2 || waveKnown(EXAM_LETTERS) >= WAVE_NEED)) {
    examWave = 2;
    addToExam(MORE_LETTERS, true);
    MORE_PHRASES.forEach(function (p) { EXAM_PHRASES.push(p); });
  }
  if (examWave === 2 && (saved >= 3 || waveKnown(MORE_LETTERS) >= WAVE_NEED)) {
    examWave = 3;
    addToExam(MORE_WORDS, false);
  }
  if (examWave > saved) {
    try { localStorage.setItem(WAVE_KEY, String(examWave)); } catch (e) {}
  }
  return examWave > before;
}

(function () {
  if (typeof boxOf !== "function") return;      // 沒載入 progress.js（錄音工具）就只有第 1 批
  try {
    if (/[?&]open=all\b/.test(location.search)) localStorage.setItem(WAVE_KEY, "3");
    if (/[?&]open=auto\b/.test(location.search)) localStorage.removeItem(WAVE_KEY);
  } catch (e) {}
  openWaves();
})();

/* ===== 錄音檔檔名（audio/en/）：遊戲唸英文時會先找這些檔 ===== */
function letterClip(item) { return "letter-" + item.lower; }   // 字母名稱：letter-b.mp3
function wordClip(item) { return item.word; }                  // 單字：cat.mp3
function numberClip(item) { return item.word; }                // 數字：three.mp3

// 唸出來：第一個是要唸的字（沒錄音檔時給語音合成用），第二個是錄音檔檔名
function sayLetter(item, onDone) { sayEnglishClip(item.upper, onDone, letterClip(item)); }
function sayWord(item, onDone) { sayEnglishClip(item.word, onDone, wordClip(item)); }
function sayNumber(item, onDone) { sayEnglishClip(item.word, onDone, numberClip(item)); }

// 看到大寫就說 "Big F"、看到小寫就說 "Little f"：聽到的和畫面上的一定要一樣。
// （只說 "F" 的話，畫面上是小寫 f，他會不知道到底是在說哪一個）
function caseName(item, isUpper) { return isUpper ? "Big " + item.upper : "Little " + item.lower; }
function sayCase(item, isUpper, onDone) { sayEnglish(caseName(item, isUpper), onDone); }

function sayPhrase(item, onDone) { sayEnglishClip(item.en, onDone, item.clip); }
