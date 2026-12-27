/* 第一步：把小孩的遊戲裡「會唸出來的話」全部收集起來 → lines.json
     node audio/ai/lines.mjs
   第二步是 make_voices.py（拿 lines.json 去錄音）。

   台詞直接從遊戲程式裡抓：學校的單字在 shared/english-exam.js 加一行，
   重跑一次就會多出那個字的英文、中文、「拼出○○」……不用在這裡再打一遍。
   會變動的句子（"3 加 2 等於幾"）把所有可能都列出來。

   lines.json 的格式：{ zh: { 查表用的寫法: 要唸的字 }, en: {…} } */

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");

// 小孩的遊戲（大人的遊戲不在這裡）
const GAMES = ["abc-exam", "abc-train", "math-balloons", "night-market", "robot-commands", "robot-dungeon", "scene-theater",
  "sticker-scene", "teach-pip", "word-zoo", "zhuyin-speak", "zhuyin-train"];
const source = {};
GAMES.forEach((g) => { source[g] = read(`games/${g}/index.html`); });
source["night-market"] += read("games/night-market/learn.js");
source.train = read("shared/train.js");
source.stickers = read("stickers/index.html");
source.quiz = read("shared/quiz-kit.js");

// 把共用的程式真的跑起來，拿裡面的題庫和 voiceKey()
const noop = () => {};
const box = vm.createContext({
  window: {}, document: { addEventListener: noop }, localStorage: { getItem: () => null, setItem: noop },
  fetch: () => new Promise(noop), console,
});
["shared/zhuyin.js", "shared/speech.js", "shared/english-exam.js", "games/robot-commands/levels.js",
  "shared/progress.js", "games/robot-dungeon/floors.js", "games/robot-dungeon/questions.js"].forEach((f) => vm.runInContext(read(f), box));
const { voiceKey, packClips, zyPlain, EXAM_NUMBERS, WORLDS, CHEERS, ENCOURAGES } = box;
// 英文題庫三批全部都要錄（遊戲裡是熟了才打開）
const LETTERS = box.EXAM_LETTERS.concat(box.MORE_LETTERS);
const WORDS = LETTERS.concat(box.MORE_WORDS);
const PHRASES = box.EXAM_PHRASES.concat(box.MORE_PHRASES);
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

// 從遊戲原始碼裡把某個陣列或物件拿出來
function grab(game, name) {
  const start = source[game].search(new RegExp(`var ${name} = [\\[{]`));
  if (start < 0) throw new Error(`${game} 裡找不到 ${name}`);
  const end = source[game].indexOf("\n    }", start), endList = source[game].indexOf("\n    ]", start);
  const stop = Math.min(...[end, endList].filter((i) => i > 0));
  return vm.runInContext("(" + source[game].slice(start, stop + 6).replace(/^var \w+ = /, "") + ")", box);
}

const lines = { zh: {}, en: {} };
function add(lang, text) {
  const key = voiceKey(lang, text);
  if (key && !lines[lang][key]) lines[lang][key] = text.trim();
}
const zh = (...list) => list.forEach((t) => add("zh", t));
const en = (...list) => list.forEach((t) => add("en", t));

/* ===== 中文 ===== */

zh(...CHEERS, ...ENCOURAGES);

for (const text of Object.values(source).concat(read("shared/speech.js"))) {
  // 直接寫死的台詞：say("……")、INSTR 裡的指示、instr: "……"、situation: "……"
  for (const m of text.matchAll(/\bsay\((?:passed \? )?"([^"]+)"/g)) zh(m[1]);
  for (const m of text.matchAll(/\bsay\(passed \? "[^"]+" : "([^"]+)"/g)) zh(m[1]);
  for (const m of text.matchAll(/say\((?:friend\.allFirst \? )"([^"]+)" : "([^"]+)"/g)) zh(m[1], m[2]);
  for (const m of text.matchAll(/(?:instr|situation|byHand|byTouch|reply|understand|ask)\s*:\s*"([^"]*\[[^"]+)"(?!\s*\+)/g)) zh(zyPlain(m[1]));
  for (const m of text.matchAll(/instruct\("([^"]+)"(?! \+)/g)) zh(zyPlain(m[1]));
}

// 英語日小考
zh("聽一聽，找大寫", "聽一聽，找小寫", "小寫是哪一個？", "大寫是哪一個？", "它的英文怎麼寫？", "是哪個數字？",
  "這是什麼意思？", "英文怎麼說？", "英文怎麼寫？", "第一個字母是什麼？", "黃色的空格要放哪個字母？", "把字母排好");
WORDS.forEach((item) => {
  const name = zyPlain(item.zh);
  zh(name, "拼出" + name);
});
ALPHABET.forEach((c) => zh(`哪一個是 ${c} 的小寫？`));
EXAM_NUMBERS.forEach((item) => zh(`${item.digit} 的英文是？`));
zh("教教 Pip，");

// 小火車
for (const m of source.train.matchAll(/\bsay\(next \? "([^"]+)" : "([^"]+)"/g)) zh(m[1], m[2]);

// 夜市
zh(zyPlain(source["night-market"].match(/var MOLE_TASK = "([^"]+)"/)[1]));
for (const m of source["night-market"].matchAll(/^  (?:mole|balloon|fish|ring):\s+"([^"]+)"/gm)) zh(zyPlain(m[1]));

// 數學氣球
grab("math-balloons", "ANIMALS").forEach((a) => zh(`數一數，有幾隻${a.name}？`));
for (let a = 1; a < 20; a++) for (let b = 1; a + b <= 20; b++) zh(`${a} 加 ${b} 等於多少？`);
for (let a = 2; a <= 20; a++) for (let b = 1; b < a; b++) zh(`${a} 減 ${b} 等於多少？`);

// 指令小機器人："第 1 關：往前走！帶機器人走到禮物那裡吧！"、"照順序撿字母，拼出貓！"
WORLDS.forEach((w) => {
  zh(...zyPlain(w.goal).split(/(?<=[，！])/).filter((part) => part !== "拼出"));
  w.levels.forEach((level, i) => {
    if (level.word) zh(zyPlain(level.zh), "拼出" + zyPlain(level.zh));
    else zh(`第 ${i + 1} 關：`, zyPlain(level.name));
  });
});
for (const line of (source["robot-commands"] + source["robot-dungeon"]).split("\n")) {
  // tell("……")、fail("crash", "……")，還有拆成兩行寫的 ? "……" : "……"
  if (!/\btell\("|\bfail\("|^\s*[?:] "/.test(line)) continue;
  for (const m of line.matchAll(/"([^"]*\[[^"]+[！。？])"/g)) zh(zyPlain(m[1]));
}
zh("得到貼紙一張！");

// 機器人地下城：指示、零件的說明、青蛙說的話
const dungeon = read("games/robot-dungeon/questions.js");
for (const m of dungeon.matchAll(/(?:task = |\? |: |var AGAIN = )"([^"]*\[[^"]+[？！])"/g)) zh(zyPlain(m[1]));
zh("大寫在哪一扇門？", "小寫在哪一扇門？", "過關！機器人得到新零件", "魔王投降了！", "牠要跟你做朋友！", "還得到一張新貼紙！");
Object.values(box.PARTS).forEach((p) => zh(zyPlain(p.name), zyPlain(p.how)));
box.HANZI_ITEMS.forEach((item) => {
  zh(zyPlain(box.hanziPhrase(item.c)));
  item.twins.split("").forEach((c) => zh("這是" + zyPlain(box.hanziPhrase(c))));
});
for (let n = 0; n <= 20; n++) zh(`這是 ${n}`, `等於 ${n}`);
zh("再算算看！");

// 注音小火車、跟讀小鸚鵡
for (const m of source["zhuyin-train"].matchAll(/word: "([^"]+)",\s*phrase: "([^"]+)"/g)) zh(m[1], m[2]);
for (const m of source["zhuyin-speak"].matchAll(/hanzi: "([^"]+)"/g)) zh(m[1]);
for (const m of source["zhuyin-speak"].matchAll(/\{ chars: (\[.+\]) \}/g)) {
  zh(vm.runInContext(m[1], box).map((c) => c.h).join(""));
}

/* ===== 英文 ===== */

ALPHABET.forEach((c) => en(c, `Big ${c}`, `Little ${c}`));
WORDS.forEach((item) => en(item.word));
WORLDS.forEach((w) => w.levels.forEach((level) => { if (level.word) en(level.word); }));
en("up", "down", "left", "right");
EXAM_NUMBERS.forEach((item) => en(item.word));
PHRASES.forEach((item) => en(item.en));
for (const text of Object.values(source)) for (const m of text.matchAll(/sayEnglish\("([^"]+)"/g)) en(m[1]);

// 貼紙場景："I see a cat, two dogs and an owl."
const names = WORDS.map((i) => i.word).concat(Object.values(grab("sticker-scene", "STICKER_NAMES")));
const plurals = vm.runInContext("(" + source["sticker-scene"].match(/var PLURALS = (\{.+\});/)[1] + ")", box);
en("I see", "and", "many");
new Set(names).forEach((n) => {
  en((/^[aeiou]/.test(n) && n !== "unicorn" ? "an " : "a ") + n, plurals[n] || n + "s");
});

fs.writeFileSync(path.join(HERE, "lines.json"), JSON.stringify(lines, null, 1) + "\n");
console.log(`中文 ${Object.keys(lines.zh).length} 句、英文 ${Object.keys(lines.en).length} 句 → audio/ai/lines.json`);

/* ===== 檢查：會組合的句子，真的都接得起來嗎？ ===== */
box.VOICE_PACK = Object.fromEntries(["zh", "en"].map((l) => [l, Object.fromEntries(Object.keys(lines[l]).map((k) => [k, ["x", 1]]))]));
const must = [
  ["zh", "太厲害！。3 加 2 等於多少？"], ["zh", "鼻子！鼻子的鼻"], ["zh", "好棒！得到貼紙一張！"],
  ["zh", "第 1 關：往前走！！帶機器人走到禮物那裡吧！"], ["zh", "照順序撿字母，拼出機器人！"],
  ["zh", "第 8 關：大迷宮！！把會重複的放進盒子裡！"], ["zh", "小寫是哪一個？"], ["en", "Little f"], ["en", "Big F"], ["zh", "狗，英文怎麼寫？"],
  ["zh", "拼出狗：第一個字母是什麼？"], ["zh", "拼出狗：把字母排好"], ["zh", "把字母排好，拼出狗"],
  ["zh", "教教 Pip，哪一個是 B 的小寫？"], ["zh", "教教 Pip，3 的英文是？"], ["zh", "教教 Pip，它的英文是？"],
  ["zh", "這是免費的免！"], ["zh", "這是 7，再算算看！"], ["zh", "等於 13！"], ["zh", "狗！再找找看！"], ["zh", "過關！機器人得到新零件，彈簧腳！"],
  ["zh", zyPlain(box.PARTS.dash.how)], ["zh", "魔王投降了！牠要跟你做朋友！還得到一張新貼紙！"],
  ["en", "I see a cat, two dogs and an owl."], ["en", "an owl"],
];
const broken = must.filter(([lang, text]) => !packClips(lang, text));
if (broken.length) { console.error("❌ 這些句子接不起來：", broken); process.exit(1); }
console.log("✅ 會組合的句子都接得起來");
