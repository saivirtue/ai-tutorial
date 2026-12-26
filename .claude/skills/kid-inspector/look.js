// 監看官的眼睛和耳朵：每張卡片拍下畫面，同時印出那個畫面說了什麼
//   node look.js http://localhost:8001 輸出資料夾
const { chromium } = require("playwright");
const fs = require("fs");
const [base = "http://localhost:8001", out = "/tmp/look"] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });

// 名字、網址、[畫面名稱, 要在頁面裡做的事, 做完等多久]
const CARDS = [
  ["home", "", [["首頁", "1", 300]]],
  ["robot", "games/robot-commands/", [
    ["選關", "1", 300], ["走到禮物", "loadLevel(0, WORLDS[0])", 2500], ["重複", "loadLevel(2, WORLDS[1])", 2500],
    ["撿字母", "loadLevel(4, WORLDS[2])", 4000]]],
  ["math", "games/math-balloons/", [["選單", "1", 300], ["加減", "startGame('addsub')", 1800]]],
  ["abc-train", "games/abc-train/", [["選單", "1", 300]].concat([0, 1, 2].map((i) =>
    ["玩法" + (i + 1), `document.querySelectorAll('.train-mode')[${i}].click()`, 3200]))],
  ["zhuyin-train", "games/zhuyin-train/", [["選單", "1", 300]].concat([0, 1, 2].map((i) =>
    ["玩法" + (i + 1), `document.querySelectorAll('.train-mode')[${i}].click()`, 3200]))],
  ["word-zoo", "games/word-zoo/", [["島", "1", 300], ["新朋友", "startRun([EXAM_WORDS[5]], false)", 1800],
    ["拼字", "friend.step = friend.steps.length - 1; nextStep()", 2500]]],
  ["pip", "games/teach-pip/", ["word", "letter", "number", "phrase"].map((k) =>
    [k, `document.getElementById("intro-view").style.display = "none"; document.getElementById("class-view").style.display = "flex"; var L = ${k}Lesson(false); makeLesson = function () { return L; }; nextLesson()`, 2600])],
  ["theater", "games/scene-theater/", [["選單", "1", 300], ["故事", "startScene(SCENES[0])", 3000]]],
  ["scene", "games/sticker-scene/", [["舞台", "place('cat', 30, 70); place('dog', 50, 70); place('dog', 60, 70); readSentence()", 2500]]],
  ["exam", "games/abc-exam/", [["選單", "1", 300]].concat(["letters", "numbers", "phrases", "words", "spelling"].map((k) =>
    [k, `startMode('${k}')`, 3800]))],
  ["speak", "games/zhuyin-speak/", [["選單", "1", 300]]],
  ["market", "games/night-market/", [["攤位", "1", 300]]],
].concat(["mole", "balloon", "fish", "ring"].map((k) =>      // 一次只能開一攤，所以分開看
  ["market-" + k, "games/night-market/", [["學英文", `for (var i = 0; i < 9; i++) awardSticker(); learnMode = true; startGame('${k}')`, 6500]]]
), [
  ["stickers", "stickers/", [["貼紙簿", "1", 300]]],
]);

(async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const report = {};
  await Promise.all(CARDS.map(async ([name, url, shots]) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const lines = (report[name] = []);
    page.on("pageerror", (e) => lines.push("  ❌ 程式錯誤：" + e.message));
    await page.addInitScript(() => {
      window.__said = [];
      window.addEventListener("load", () => {
        // sayEnglishClip 會再呼叫 sayEnglish，所以只記最底層的這兩個；沒錄到的會走 speak（機器語音）
        [["say", "中"], ["sayEnglish", "英"], ["speak", "⚠️機器"]].forEach(([fn, tag]) => {
          const old = window[fn];
          if (old) window[fn] = function (t) { window.__said.push(tag + "「" + t + "」"); return old.apply(this, arguments); };
        });
      });
    });
    await page.goto(base + "/" + url);
    await page.waitForTimeout(400);
    for (const [label, code, wait] of shots) {
      await page.evaluate(() => { window.__said = []; });
      await page.evaluate(code).catch((e) => lines.push("  ❌ " + label + "：" + e.message.split("\n")[0]));
      await page.waitForTimeout(wait);
      const said = await page.evaluate(() => window.__said);
      const file = `${name}-${label}.png`;
      await page.screenshot({ path: `${out}/${file}`, fullPage: name === "home" });
      lines.push(`  ${file}　${said.join(" → ") || "（沒說話）"}`);
    }
    await page.close();
  }));
  CARDS.forEach(([name]) => console.log(name + "\n" + report[name].join("\n")));
  await browser.close();
})();
