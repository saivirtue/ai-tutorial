// 機器人的每一關都走得到嗎？加了新關卡（或小孩自己畫了一關）就跑一次
//   node check-levels.js
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const box = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "../../../games/robot-commands/levels.js"), "utf8"), box);
const MAX_STEPS = 30;       // 跟 games/robot-commands/index.html 的 MAX_COMMANDS 一樣
const MOVES = [["⬆️", 0, -1], ["⬇️", 0, 1], ["⬅️", -1, 0], ["➡️", 1, 0]];

// 一步一步往外試，找最短的走法。撿字母的關卡要連「撿過哪些」一起記
function shortest(level) {
  const at = (x, y) => (level.map[y] || "")[x] || " ";
  const y0 = level.map.findIndex((row) => row.includes("S"));
  const todo = [{ x: level.map[y0].indexOf("S"), y: y0, got: [], way: "", n: 0 }];
  const seen = new Set();
  while (todo.length) {
    const now = todo.shift();
    for (const [icon, dx, dy] of MOVES) {
      const x = now.x + dx, y = now.y + dy, tile = at(x, y), id = x + "," + y;
      if (tile === " " || tile === "#") continue;
      let got = now.got;
      if (/[a-z]/.test(tile) && !got.includes(id)) {
        if (tile !== level.word[got.length]) continue;      // 順序不對，不能踩
        got = got.concat(id);
      }
      const next = { x, y, got, way: now.way + icon, n: now.n + 1 };
      if (tile === "G" || (level.word && got.length === level.word.length)) return next;
      const key = id + "|" + got.join(" ");
      if (!seen.has(key)) { seen.add(key); todo.push(next); }
    }
  }
  return null;
}

let bad = 0;
box.WORLDS.forEach((world) => world.levels.forEach((level, i) => {
  const best = shortest(level);
  let problem = "";
  if (!best) problem = "走不到";
  else if (best.n > MAX_STEPS) problem = `要 ${best.n} 步，超過 ${MAX_STEPS}`;
  else if (world.loops && best.n <= level.limit) problem = "不用重複盒子也走得到，limit 要小一點";
  if (problem) bad++;
  console.log(problem ? "❌" : "✅", world.id, i + 1, level.word || "", best ? `${best.n} 步 ${best.way}` : "", problem);
}));
process.exit(bad ? 1 : 0);
