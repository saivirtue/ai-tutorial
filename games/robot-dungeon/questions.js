/* 機器人地下城的題目
   ────────────────────────────────────────────────
   一題＝上面一個「要找的東西」＋三扇門，只有一扇是對的。
   字母和單字用 shared/english-exam.js 的題庫（開到第幾批就考到第幾批）；
   國字和算式的題庫在這裡。

   每一題都記在 shared/progress.js：第一次就走對算會了，走錯的以後會比較常遇到。
     letter:a　word:ant　hanzi:兔　math:3+5

   makeQuestion(考什麼) 回傳：
     id       記熟練度用的編號
     show     上面要找的東西（HTML）　solved 走對以後換成這個
     task     畫面上的指示（含注音）
     ask      要唸的話，一句一個函式，照順序唸
     right    走對了要唸的話　rightText 畫面上寫的
     help     走錯一次以後多給的提示（HTML，可以沒有）
     doors    三扇門 [{ html, correct, text, say }]：text、say 是走錯時青蛙說的

   最外層變數用 var，不要用 let/const——某些電視盒的 WebView 對
   「最外層 let/const」有相容性 bug（函式讀不到）。 */

/* ===== 國字 =====
   每個字配一個詞（門牌上的字不認得時，青蛙會說「這是免費的免」）。 */
var HANZI = {
  "兔": "兔[ㄊㄨˋ]子[˙ㄗ]", "免": "免[ㄇㄧㄢˇ]費[ㄈㄟˋ]", "兒": "兒[ㄦˊ]子[˙ㄗ]",
  "鳥": "小[ㄒㄧㄠˇ]鳥[ㄋㄧㄠˇ]", "烏": "烏[ㄨ]龜[ㄍㄨㄟ]", "島": "小[ㄒㄧㄠˇ]島[ㄉㄠˇ]", "馬": "騎[ㄑㄧˊ]馬[ㄇㄚˇ]",
  "牛": "牛[ㄋㄧㄡˊ]奶[ㄋㄞˇ]", "午": "中[ㄓㄨㄥ]午[ㄨˇ]", "生": "生[ㄕㄥ]日[ㄖˋ]",
  "刀": "菜[ㄘㄞˋ]刀[ㄉㄠ]", "力": "力[ㄌㄧˋ]氣[ㄑㄧˋ]", "九": "九[ㄐㄧㄡˇ]個[˙ㄍㄜ]",
  "太": "太[ㄊㄞˋ]陽[ㄧㄤˊ]", "大": "大[ㄉㄚˋ]小[ㄒㄧㄠˇ]", "天": "天[ㄊㄧㄢ]空[ㄎㄨㄥ]",
  "山": "高[ㄍㄠ]山[ㄕㄢ]", "出": "出[ㄔㄨ]去[ㄑㄩˋ]", "小": "小[ㄒㄧㄠˇ]心[ㄒㄧㄣ]",
  "火": "火[ㄏㄨㄛˇ]焰[ㄧㄢˋ]", "水": "喝[ㄏㄜ]水[ㄕㄨㄟˇ]", "木": "木[ㄇㄨˋ]頭[˙ㄊㄡ]", "冰": "冰[ㄅㄧㄥ]塊[ㄎㄨㄞˋ]",
  "月": "月[ㄩㄝˋ]亮[ㄌㄧㄤˋ]", "日": "日[ㄖˋ]記[ㄐㄧˋ]", "用": "用[ㄩㄥˋ]力[ㄌㄧˋ]",
  "雲": "白[ㄅㄞˊ]雲[ㄩㄣˊ]", "雪": "下[ㄒㄧㄚˋ]雪[ㄒㄩㄝˇ]", "電": "電[ㄉㄧㄢˋ]話[ㄏㄨㄚˋ]", "雨": "下[ㄒㄧㄚˋ]雨[ㄩˇ]", "兩": "兩[ㄌㄧㄤˇ]個[˙ㄍㄜ]",
  "車": "車[ㄔㄜ]子[˙ㄗ]", "東": "東[ㄉㄨㄥ]邊[ㄅㄧㄢ]", "軍": "軍[ㄐㄩㄣ]人[ㄖㄣˊ]",
  "樹": "大[ㄉㄚˋ]樹[ㄕㄨˋ]", "村": "村[ㄘㄨㄣ]子[˙ㄗ]", "林": "森[ㄙㄣ]林[ㄌㄧㄣˊ]",
  "花": "小[ㄒㄧㄠˇ]花[ㄏㄨㄚ]", "草": "小[ㄒㄧㄠˇ]草[ㄘㄠˇ]", "茶": "喝[ㄏㄜ]茶[ㄔㄚˊ]", "葉": "葉[ㄧㄝˋ]子[˙ㄗ]", "菜": "青[ㄑㄧㄥ]菜[ㄘㄞˋ]",
  "狗": "小[ㄒㄧㄠˇ]狗[ㄍㄡˇ]", "貓": "小[ㄒㄧㄠˇ]貓[ㄇㄠ]", "豬": "小[ㄒㄧㄠˇ]豬[ㄓㄨ]",
  "熊": "大[ㄉㄚˋ]熊[ㄒㄩㄥˊ]", "能": "能[ㄋㄥˊ]力[ㄌㄧˋ]", "黑": "黑[ㄏㄟ]色[ㄙㄜˋ]",
  "西": "西[ㄒㄧ]瓜[ㄍㄨㄚ]", "四": "四[ㄙˋ]個[˙ㄍㄜ]", "要": "想[ㄒㄧㄤˇ]要[ㄧㄠˋ]", "瓜": "西[ㄒㄧ]瓜[ㄍㄨㄚ]", "爪": "爪[ㄓㄨㄚˇ]子[˙ㄗ]", "爬": "爬[ㄆㄚˊ]山[ㄕㄢ]",
  "衣": "衣[ㄧ]服[ㄈㄨˊ]", "農": "農[ㄋㄨㄥˊ]夫[ㄈㄨ]", "表": "表[ㄅㄧㄠˇ]演[ㄧㄢˇ]",
  "羊": "綿[ㄇㄧㄢˊ]羊[ㄧㄤˊ]", "美": "美[ㄇㄟˇ]麗[ㄌㄧˋ]", "半": "一[ㄧˊ]半[ㄅㄢˋ]",
  "魚": "小[ㄒㄧㄠˇ]魚[ㄩˊ]", "角": "牛[ㄋㄧㄡˊ]角[ㄐㄧㄠˇ]",
  "手": "小[ㄒㄧㄠˇ]手[ㄕㄡˇ]", "毛": "毛[ㄇㄠˊ]巾[ㄐㄧㄣ]", "耳": "耳[ㄦˇ]朵[˙ㄉㄨㄛ]", "目": "題[ㄊㄧˊ]目[ㄇㄨˋ]", "牙": "牙[ㄧㄚˊ]齒[ㄔˇ]", "才": "剛[ㄍㄤ]才[ㄘㄞˊ]",
  "蛋": "雞[ㄐㄧ]蛋[ㄉㄢˋ]", "蛇": "小[ㄒㄧㄠˇ]蛇[ㄕㄜˊ]", "蛙": "青[ㄑㄧㄥ]蛙[ㄨㄚ]", "蚊": "蚊[ㄨㄣˊ]子[˙ㄗ]",
  "星": "星[ㄒㄧㄥ]星[ㄒㄧㄥ]", "早": "早[ㄗㄠˇ]安[ㄢ]",
  "人": "大[ㄉㄚˋ]人[ㄖㄣˊ]", "入": "進[ㄐㄧㄣˋ]入[ㄖㄨˋ]", "八": "八[ㄅㄚ]個[˙ㄍㄜ]",
  "門": "大[ㄉㄚˋ]門[ㄇㄣˊ]", "問": "問[ㄨㄣˋ]題[ㄊㄧˊ]", "間": "時[ㄕˊ]間[ㄐㄧㄢ]",
  "書": "書[ㄕㄨ]包[ㄅㄠ]", "畫": "畫[ㄏㄨㄚˋ]圖[ㄊㄨˊ]", "筆": "鉛[ㄑㄧㄢ]筆[ㄅㄧˇ]",
  "王": "國[ㄍㄨㄛˊ]王[ㄨㄤˊ]", "玉": "玉[ㄩˋ]米[ㄇㄧˇ]", "主": "主[ㄓㄨˇ]人[ㄖㄣˊ]",
  "肉": "牛[ㄋㄧㄡˊ]肉[ㄖㄡˋ]", "內": "室[ㄕˋ]內[ㄋㄟˋ]",
};

/* 要考的字：圖案、還有兩個長得像的（唸起來要不一樣，不然會有兩個答案）。
   想加新的字？照樣子加一行，字都要在上面的 HANZI 裡。 */
var HANZI_ITEMS = [
  { c: "兔", emoji: "🐰", twins: "免兒" }, { c: "鳥", emoji: "🐦", twins: "烏島" },
  { c: "烏", emoji: "🐢", twins: "鳥馬" }, { c: "馬", emoji: "🐴", twins: "鳥烏" },
  { c: "牛", emoji: "🐮", twins: "午生" }, { c: "刀", emoji: "🔪", twins: "力九" },
  { c: "力", emoji: "💪", twins: "刀九" }, { c: "太", emoji: "☀️", twins: "大天" },
  { c: "山", emoji: "⛰️", twins: "出小" }, { c: "火", emoji: "🔥", twins: "水木" },
  { c: "水", emoji: "💧", twins: "冰火" }, { c: "冰", emoji: "🧊", twins: "水火" },
  { c: "月", emoji: "🌙", twins: "日用" }, { c: "雲", emoji: "☁️", twins: "雪電" },
  { c: "雨", emoji: "🌧️", twins: "兩雪" }, { c: "車", emoji: "🚙", twins: "東軍" },
  { c: "樹", emoji: "🌳", twins: "村林" }, { c: "花", emoji: "🌸", twins: "草茶" },
  { c: "葉", emoji: "🍃", twins: "茶菜" }, { c: "狗", emoji: "🐶", twins: "貓豬" },
  { c: "熊", emoji: "🐻", twins: "能黑" }, { c: "西", emoji: "🍉", twins: "四要" },
  { c: "瓜", emoji: "🍉", twins: "爪爬" }, { c: "衣", emoji: "👕", twins: "農表" },
  { c: "羊", emoji: "🐑", twins: "美半" }, { c: "魚", emoji: "🐟", twins: "角黑" },
  { c: "手", emoji: "✋", twins: "毛牛" }, { c: "耳", emoji: "👂", twins: "目月" },
  { c: "牙", emoji: "🦷", twins: "才手" }, { c: "蛋", emoji: "🥚", twins: "蛇蛙" },
  { c: "蛇", emoji: "🐍", twins: "蛋蛙" }, { c: "蛙", emoji: "🐸", twins: "蛇蚊" },
  { c: "星", emoji: "⭐", twins: "早生" }, { c: "人", emoji: "🧑", twins: "入八" },
  { c: "門", emoji: "🚪", twins: "問間" }, { c: "書", emoji: "🎒", twins: "畫筆" },
  { c: "王", emoji: "🤴", twins: "玉主" }, { c: "玉", emoji: "🌽", twins: "王主" },
  { c: "肉", emoji: "🥩", twins: "內兩" },
];

function hanziId(item) { return "hanzi:" + item.c; }

// "兔" → "兔[ㄊㄨˋ]"
function hanziMark(c) { return c + HANZI[c].match(new RegExp(c + "(\\[[^\\]]+\\])"))[1]; }

// "免" → "免[ㄇㄧㄢˇ]費[ㄈㄟˋ]的[˙ㄉㄜ]免[ㄇㄧㄢˇ]"
function hanziPhrase(c) { return HANZI[c] + "的[˙ㄉㄜ]" + hanziMark(c); }

/* ===== 算式 =====
   先考 10 以內；有 MATH_NEED 題第一次就算對過，才開始出 20 以內的。 */
var MATH_NEED = 12;

function mathId(item) { return "math:" + item.a + item.op + item.b; }

function mathItems(max) {
  var list = [];
  for (var a = 1; a <= max; a++) {
    for (var b = 1; b <= max; b++) {
      if (a + b <= max) list.push({ a: a, op: "+", b: b, answer: a + b });
      if (b < a) list.push({ a: a, op: "-", b: b, answer: a - b });
    }
  }
  return list;
}

var MATH_EASY = mathItems(10);
var MATH_ALL = mathItems(20);

function openMath() {
  var known = MATH_EASY.filter(function (i) { return boxOf(mathId(i)) >= 2; }).length;
  return known >= MATH_NEED ? MATH_ALL : MATH_EASY;
}

// 圓點：加法兩種顏色，減法把拿走的變淡。一排 10 個，跟課本的十格板一樣
function mathDots(item) {
  var total = item.op === "+" ? item.a + item.b : item.a;
  var out = "";
  for (var i = 0; i < total; i++) {
    var cls = item.op === "+" ? (i < item.a ? "" : " second") : (i < item.answer ? "" : " gone");
    out += '<span class="dot' + cls + '"></span>';
  }
  return '<span class="dots">' + out + "</span>";
}

/* ===== 挑題目 ===== */

// 圖太像、分不出來的，不要放在同一題（螞蟻也是昆蟲；箱型車和汽車）
var LOOK_SAME = [["ant", "insect"], ["bee", "insect"], ["bird", "hen"], ["car", "van", "bus"], ["girl", "queen"], ["dog", "wolf", "fox"]];

function looksSame(a, b) {
  return LOOK_SAME.some(function (group) { return group.indexOf(a.word) >= 0 && group.indexOf(b.word) >= 0; });
}

var recentIds = [];       // 最近考過的，先不要再出

// 一半的機會先出他走錯過的；其他時候照熟練度抽（越不熟越容易抽到）
function pickItem(items, idOf) {
  var weak = items.filter(function (i) { return isWeak(idOf(i)) && recentIds.indexOf(idOf(i)) < 0; });
  var item = weak.length && Math.random() < 0.5 ? randomFrom(weak) : pickWeighted(items, idOf, recentIds);
  recentIds.push(idOf(item));
  if (recentIds.length > 8) recentIds.shift();
  return item;
}

/* ===== 出題 ===== */

var AGAIN = "再[ㄗㄞˋ]找[ㄓㄠˇ]找[ㄓㄠˇ]看[ㄎㄢˋ]！";

function sayLine(markup) { return function (done) { say(zyPlain(markup), done); }; }

function letterQuestion() {
  var target = pickItem(EXAM_LETTERS, letterId);
  var askUpper = Math.random() < 0.5;                 // 門上放大寫還是小寫
  var show = function (item, isUpper) { return '<span class="abc">' + (isUpper ? item.upper : item.lower) + "</span>"; };
  var twin = CONFUSABLE[target.lower];
  var all = EXAM_LETTERS.concat(MORE_LETTERS).filter(function (x, i, list) { return x !== target && list.indexOf(x) === i; });
  var wrongs = all.filter(function (x) { return x.lower === twin; })
    .concat(shuffle(all.filter(function (x) { return x.lower !== twin; }))).slice(0, 2);
  var name = askUpper ? "大[ㄉㄚˋ]寫[ㄒㄧㄝˇ]" : "小[ㄒㄧㄠˇ]寫[ㄒㄧㄝˇ]";
  var task = name + "在[ㄗㄞˋ]哪[ㄋㄚˇ]一[ㄧˊ]扇[ㄕㄢˋ]門[ㄇㄣˊ]？";
  return {
    id: letterId(target),
    show: show(target, !askUpper) + '<span class="arrow">➜</span><span class="blank">?</span>',
    solved: show(target, !askUpper) + '<span class="arrow">➜</span>' + show(target, askUpper),
    task: task,
    ask: [function (done) { sayCase(target, !askUpper, done); }, sayLine(task)],
    right: [function (done) { sayCase(target, !askUpper, done); }, function (done) { sayCase(target, askUpper, done); }],
    rightText: "找[ㄓㄠˇ]到[ㄉㄠˋ]了[˙ㄌㄜ]！",
    doors: [target].concat(wrongs).map(function (x) {
      return {
        html: show(x, askUpper), correct: x === target,
        text: "這[ㄓㄜˋ]是[ㄕˋ] " + (askUpper ? x.upper : x.lower) + "，" + AGAIN,
        say: [function (done) { sayCase(x, askUpper, done); }, sayLine(AGAIN)],
      };
    }),
  };
}

function wordQuestion() {
  var target = pickItem(EXAM_WORDS, wordId);
  var wrongs = [];
  shuffle(EXAM_WORDS).forEach(function (x) {
    if (x === target || wrongs.length >= 2) return;
    if (!looksSame(x, target)) wrongs.push(x);
  });
  var known = boxOf(wordId(target)) >= 3;             // 熟的字不先唸，讓他自己讀（點上面的字還是聽得到）
  var task = known ? "讀[ㄉㄨˊ]讀[ㄉㄨˊ]看[ㄎㄢˋ]，是[ㄕˋ]哪[ㄋㄚˇ]一[ㄧˋ]張[ㄓㄤ]圖[ㄊㄨˊ]？"
                   : "圖[ㄊㄨˊ]在[ㄗㄞˋ]哪[ㄋㄚˇ]一[ㄧˊ]扇[ㄕㄢˋ]門[ㄇㄣˊ]？";
  var sayIt = function (done) { sayWord(target, done); };
  return {
    id: wordId(target),
    show: '<span class="abc">' + target.word + "</span>",
    solved: '<span class="abc">' + target.word + "</span> " + target.emoji,
    task: task,
    ask: known ? [sayLine(task)] : [sayIt, sayLine(task)],
    hear: [sayIt],
    right: [sayIt, sayLine(target.zh)],
    rightText: target.word + "，" + target.zh + "！",
    doors: [target].concat(wrongs).map(function (x) {
      return {
        html: x.emoji, correct: x === target,
        text: "這[ㄓㄜˋ]是[ㄕˋ] " + x.word + "，" + x.zh + "！",
        say: [function (done) { sayWord(x, done); }, sayLine(x.zh + "！" + AGAIN)],
      };
    }),
  };
}

function hanziQuestion() {
  var target = pickItem(HANZI_ITEMS, hanziId);
  var c = target.c;
  var task = "是[ㄕˋ]哪[ㄋㄚˇ]一[ㄧˊ]個[˙ㄍㄜ]國[ㄍㄨㄛˊ]字[ㄗˋ]？";
  // 要找的那個字挖空，只留注音
  var hole = hanziMark(c).replace(c, "□");
  var sayIt = sayLine(hanziPhrase(c) + "！");
  return {
    id: hanziId(target),
    show: target.emoji + ' <span class="zy">' + zy(HANZI[c].split(hanziMark(c)).join(hole)) + "</span>",
    solved: target.emoji + ' <span class="zy">' + zy(HANZI[c]) + "</span>",
    task: task,
    ask: [sayIt, sayLine(task)],
    right: [sayIt],
    rightText: hanziPhrase(c) + "！",
    doors: [c].concat(target.twins.split("")).map(function (x) {
      return {
        html: x, correct: x === c,
        text: "這[ㄓㄜˋ]是[ㄕˋ]" + hanziPhrase(x) + "！",
        say: [sayLine("這是" + hanziPhrase(x) + "！")],
      };
    }),
  };
}

function mathQuestion() {
  var item = pickItem(openMath(), mathId);
  var sum = item.a + " " + (item.op === "+" ? "+" : "−") + " " + item.b;
  var spoken = `${item.a} ${item.op === "+" ? "加" : "減"} ${item.b} 等於多少？`;
  // 錯的門：差一點點的、還有「加減看錯」會算出來的
  var other = item.op === "+" ? item.a - item.b : item.a + item.b;
  var near = shuffle([item.answer - 1, item.answer + 1, item.answer + 2, item.answer - 2]);
  var wrongs = (Math.random() < 0.5 ? [other] : []).concat(near)
    .filter(function (n, i, list) { return n >= 0 && n <= 20 && n !== item.answer && list.indexOf(n) === i; }).slice(0, 2);
  return {
    id: mathId(item),
    show: sum + ' = <span class="blank">?</span>',
    solved: sum + " = " + item.answer,
    task: "答[ㄉㄚˊ]案[ㄢˋ]在[ㄗㄞˋ]哪[ㄋㄚˇ]一[ㄧˊ]扇[ㄕㄢˋ]門[ㄇㄣˊ]？",
    ask: [function (done) { say(spoken, done); }],
    right: [function (done) { say(`等於 ${item.answer}！`, done); }],
    rightText: "等[ㄉㄥˇ]於[ㄩˊ] " + item.answer + "！",
    help: mathDots(item),
    doors: [item.answer].concat(wrongs).map(function (n) {
      return {
        html: String(n), correct: n === item.answer,
        text: "這[ㄓㄜˋ]是[ㄕˋ] " + n + "，再[ㄗㄞˋ]算[ㄙㄨㄢˋ]算[ㄙㄨㄢˋ]看[ㄎㄢˋ]！",
        say: [function (done) { say(`這是 ${n}，再算算看！`, done); }],
      };
    }),
  };
}

var QUESTION_MAKERS = { letter: letterQuestion, word: wordQuestion, hanzi: hanziQuestion, math: mathQuestion };

function makeQuestion(kind) { return QUESTION_MAKERS[kind](); }
