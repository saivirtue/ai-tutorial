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
const GAMES = ["abc-exam", "abc-train", "math-balloons", "night-market", "robot-commands", "scene-theater",
  "sticker-scene", "teach-pip", "word-zoo", "zhuyin-speak", "zhuyin-train"];
const source = {};
GAMES.forEach((g) => { source[g] = read(`games/${g}/index.html`); });
source["night-market"] += read("games/night-market/learn.js");
source.stickers = read("stickers/index.html");
source.quiz = read("shared/quiz-kit.js");

// 把共用的程式真的跑起來，拿裡面的題庫和 voiceKey()
const noop = () => {};
const box = vm.createContext({
  window: {}, document: { addEventListener: noop }, localStorage: { getItem: () => null, setItem: noop },
  fetch: () => new Promise(noop), console,
});
["shared/zhuyin.js", "shared/speech.js", "shared/english-exam.js"].forEach((f) => vm.runInContext(read(f), box));
const { voiceKey, packClips, zyPlain, EXAM_LETTERS, EXAM_NUMBERS, EXAM_PHRASES, CHEERS, ENCOURAGES } = box;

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
  for (const m of text.matchAll(/(?:instr|situation|byHand|byTouch|reply|understand)\s*:\s*"([^"]*\[[^"]+)"(?!\s*\+)/g)) zh(zyPlain(m[1]));
  for (const m of text.matchAll(/instruct\("([^"]+)"(?! \+)/g)) zh(zyPlain(m[1]));
}

// 英語日小考
zh("聽一聽，找大寫", "聽一聽，找小寫", "找出它的小寫", "找出它的大寫", "它的英文怎麼寫？", "是哪個數字？",
  "這是什麼意思？", "英文怎麼說？", "英文怎麼寫？", "第一個字母是什麼？", "黃色的空格要放哪個字母？", "把字母排好");
EXAM_LETTERS.forEach((item) => {
  const name = zyPlain(item.zh);
  zh(name, "拼出" + name);
  zh(`哪一個是 ${item.upper} 的小寫？`);
});
EXAM_NUMBERS.forEach((item) => zh(`${item.digit} 的英文是？`));
zh("教教 Pip，");

// 夜市
for (const m of source["night-market"].matchAll(/^  (?:mole|balloon|fish|ring):\s+"([^"]+)"/gm)) zh(zyPlain(m[1]));

// 數學氣球
grab("math-balloons", "ANIMALS").forEach((a) => zh(`數一數，有幾隻${a.name}？`));
for (let a = 1; a < 20; a++) for (let b = 1; a + b <= 20; b++) zh(`${a} 加 ${b} 等於多少？`);
for (let a = 2; a <= 20; a++) for (let b = 1; b < a; b++) zh(`${a} 減 ${b} 等於多少？`);

// 指令小機器人
for (const m of source["robot-commands"].matchAll(/name: "(第 \d+ 關：)([^"]+)"/g)) zh(m[1], m[2]);
zh("帶機器人走到禮物那裡吧！", "得到貼紙一張！");

// 注音小火車、跟讀小鸚鵡
for (const m of source["zhuyin-train"].matchAll(/word: "([^"]+)",\s*phrase: "([^"]+)"/g)) zh(m[1], m[2]);
for (const m of source["zhuyin-speak"].matchAll(/hanzi: "([^"]+)"/g)) zh(m[1]);
for (const m of source["zhuyin-speak"].matchAll(/\{ chars: (\[.+\]) \}/g)) {
  zh(vm.runInContext(m[1], box).map((c) => c.h).join(""));
}

/* ===== 英文 ===== */

"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach((c) => en(c));
EXAM_LETTERS.forEach((item) => en(item.word));
EXAM_NUMBERS.forEach((item) => en(item.word));
EXAM_PHRASES.forEach((item) => en(item.en));
for (const text of Object.values(source)) for (const m of text.matchAll(/sayEnglish\("([^"]+)"/g)) en(m[1]);
for (const m of source["abc-train"].matchAll(/word: "([^"]+)",\s*hint/g)) en(m[1]);

// 貼紙場景："I see a cat, two dogs and an owl."
const names = EXAM_LETTERS.map((i) => i.word).concat(Object.values(grab("sticker-scene", "STICKER_NAMES")));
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
  ["zh", "第 1 關：往前走！！帶機器人走到禮物那裡吧！"], ["zh", "狗，英文怎麼寫？"],
  ["zh", "拼出狗：第一個字母是什麼？"], ["zh", "拼出狗：把字母排好"], ["zh", "把字母排好，拼出狗"],
  ["zh", "教教 Pip，哪一個是 B 的小寫？"], ["zh", "教教 Pip，3 的英文是？"], ["zh", "教教 Pip，它的英文是？"],
  ["en", "Cat! C, Cat!"], ["en", "Ice cream! I, Ice cream!"], ["en", "I see a cat, two dogs and an owl."], ["en", "an owl"],
];
const broken = must.filter(([lang, text]) => !packClips(lang, text));
if (broken.length) { console.error("❌ 這些句子接不起來：", broken); process.exit(1); }
console.log("✅ 會組合的句子都接得起來");
