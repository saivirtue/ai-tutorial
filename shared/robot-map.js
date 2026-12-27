/* 機器人地圖：指令小機器人、機器人地下城共用
   ────────────────────────────────────────────────
   只管「地圖怎麼讀、怎麼畫、機器人站在哪一格」，規則（撿字母、開門……）
   在各自的遊戲裡。樣子在 shared/robot-map.css。

   頁面要有 <div id="grid">，還要自己寫一個 currentMap()，回傳現在這張地圖：
     一個字串陣列，一個字元一格。"." 路、"#" 石頭、" " 沒有地板、"S" 起點，
     其他字元由遊戲自己決定。沒有地圖（在選關）就回傳 null。

   最外層變數用 var，不要用 let/const——某些電視盒的 WebView 對
   「最外層 let/const」有相容性 bug（函式讀不到）。 */

var TILE_ROCK = "#";
var TILE_VOID = " ";
var MAP_GAP = 6;                       // 格子間距（跟 CSS 的 gap、padding 一樣）
var CMD_ICONS = { up: "⬆️", down: "⬇️", left: "⬅️", right: "➡️" };
// 每個方向會讓 x 和 y 怎麼變（y 往下是加）
var MOVES = {
  up:    { x: 0, y: -1 },
  down:  { x: 0, y: 1 },
  left:  { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

var robot = { x: 0, y: 0 };            // 機器人現在的位置
var robotEl = null;
var gridEl = document.getElementById("grid");

/* ===== 讀地圖 ===== */

// 幾格寬、幾格高（每張地圖可以不一樣大）
function mapSize() {
  const map = currentMap();
  let width = 0;
  for (let i = 0; i < map.length; i++) width = Math.max(width, map[i].length);
  return { width: width, height: map.length };
}

// 拿地圖上某一格的字元；超出範圍就當作「沒有地板」
function tileAt(x, y) {
  const map = currentMap();
  if (y < 0 || y >= map.length) return TILE_VOID;
  const row = map[y];
  if (x < 0 || x >= row.length) return TILE_VOID;
  return row[x];
}

// 找地圖上的某個記號（例如 S 起點）在哪一格
function findTile(mark) {
  const map = currentMap();
  for (let y = 0; y < map.length; y++) {
    const x = map[y].indexOf(mark);
    if (x >= 0) return { x: x, y: y };
  }
  return { x: 0, y: 0 };
}

// 這一格可以站嗎？石頭和「沒有地板」都不行
function canStand(x, y) {
  const tile = tileAt(x, y);
  return tile !== TILE_ROCK && tile !== TILE_VOID;
}

function cellAt(x, y) { return gridEl.children[y * mapSize().width + x]; }

/* ===== 畫地圖 ===== */

// 地圖最大可以畫多大。版面不一樣的遊戲可以換成自己的
var mapSpace = function (wide, high) {
  if (wide > 860) return { w: Math.min(wide - 540, 760), h: high * 0.68 };   // 寬螢幕：地圖和按鈕左右排
  return { w: wide * 0.9, h: high * 0.46 };
};

/* 地圖大小不同，而且不一定是正方形，所以整張圖的寬高直接用算的
   （不靠 CSS 的 aspect-ratio——舊瀏覽器不支援那個屬性）。
   算出來的格子一定是正方形，而且寬高都不會超出畫面。 */
function sizeGrid() {
  if (!currentMap()) return;
  const size = mapSize();
  const space = mapSpace(document.documentElement.clientWidth, window.innerHeight);
  const extraW = MAP_GAP * (size.width + 1);
  const extraH = MAP_GAP * (size.height + 1);
  const cell = Math.max(22, Math.min((space.w - extraW) / size.width, (space.h - extraH) / size.height, 110));

  gridEl.style.width = (cell * size.width + extraW) + "px";
  gridEl.style.height = (cell * size.height + extraH) + "px";
  gridEl.style.fontSize = Math.floor(cell * 0.62) + "px";
}

// 畫出整張地圖，機器人站在起點。
// paint(cell, tile, x, y)：遊戲自己的格子（寶物、字母、門）怎麼畫
function drawMap(paint) {
  const size = mapSize();
  gridEl.innerHTML = "";
  gridEl.style.gridTemplateColumns = `repeat(${size.width}, 1fr)`;
  gridEl.style.gridTemplateRows = `repeat(${size.height}, 1fr)`;
  sizeGrid();

  for (let y = 0; y < size.height; y++) {
    for (let x = 0; x < size.width; x++) {
      const cell = document.createElement("div");
      const tile = tileAt(x, y);
      cell.className = "cell";
      if (tile === TILE_VOID) cell.classList.add("void");        // 沒有地板：畫成空的
      else if (tile === TILE_ROCK) cell.textContent = "🪨";
      else paint(cell, tile, x, y);
      gridEl.appendChild(cell);
    }
  }

  // 機器人另外畫，蓋在格子上面。外面那層管位置，裡面那層管動作（晃、跳）：
  // 兩個都用 transform，寫在同一個元素上會互相蓋掉
  robotEl = document.createElement("div");
  robotEl.id = "robot";
  robotEl.innerHTML = '<span class="bot">🤖</span>';
  gridEl.appendChild(robotEl);
  robot = findTile("S");
  robotEl.style.transition = "none";     // 一開始就站在起點，不要從角落滑過來
  placeRobot();
  robotEl.offsetWidth;                   // 讓瀏覽器先畫好這個位置，再把動畫打開
  robotEl.style.transition = "";
}

// 依 robot 的 x, y 把機器人移到正確的格子上（transform 會自動有滑順動畫）
function placeRobot() {
  if (!currentMap() || !robotEl) return;
  const cell = gridEl.children[0];                    // 用第一格量出格子多大
  robotEl.style.width = cell.offsetWidth + "px";
  robotEl.style.height = cell.offsetHeight + "px";
  robotEl.style.transform = `translate(${MAP_GAP + robot.x * (cell.offsetWidth + MAP_GAP)}px, ${MAP_GAP + robot.y * (cell.offsetHeight + MAP_GAP)}px)`;
}

// 讓機器人做一個動作（"shake" 撞到、"hop" 跳過去），做完自己恢復
function robotAct(name, ms) {
  const bot = robotEl.querySelector(".bot");
  bot.classList.add(name);
  setTimeout(function () { bot.classList.remove(name); }, ms);
}
