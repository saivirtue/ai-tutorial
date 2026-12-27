/* 兩台小火車（注音、ABC）共用的玩法
   ────────────────────────────────────────────────
   看圖、聽聲音、選一個答案；答對了動物就上車，裝滿 8 節車廂出發。
   每台火車有三種玩法，由簡單到難。一種玩得很順（8 題裡至少 7 題第一次
   就對），出發的時候會直接邀他挑戰下一種——會了就往上，不要一直原地打轉。

   用法：startTrain({ title, engine, modes })
     engine 火車頭的圖（不寫就是 🚂）；modes 是由簡單到難的陣列：
     id        記獎盃用（shared/stickers.js 的 TROPHIES）
     sample    選單上的範例，例如 "c＿t"
     label     玩法的名字（含注音）
     ask       中文指示（含注音），進來的時候唸一次
     items     題庫（洗牌後照順序出，不會一直重複）
     make(item) 出一題，回傳：
       picture、word（題目那行字，已經是 HTML）、solved（答對後換成這行）
       options：[{ text, correct }]
       say(done)：唸題目
     letters   選項用英文字體
     idOf(item) 要記熟練度的話，這一題的編號（shared/progress.js）；不寫就不記

   需要先載入：game-utils.js、speech.js、stickers.js、vision-client.js、zhuyin.js

   最外層變數用 var，不要用 let/const——某些電視盒的 WebView 對
   「最外層 let/const」有相容性 bug（函式讀不到）。 */

var TRAIN_SIZE = 8;          // 裝滿幾節車廂算一輪
var TRAIN_LEVEL_UP = 7;      // 其中幾題第一次就對，就邀他挑戰下一種
var TRAIN_REVEAL_AFTER = 2;  // 連錯幾次就直接教他
var TRAIN_NEXT_MS = 1300;    // 答對之後多久出下一題（要等他聽完）

function startTrain(spec) {
  var mode = null;
  var deck = [];
  var q = null;
  var qId = null;      // 這一題記熟練度的編號；選過第一次就清掉
  var loaded = 0;      // 車上有幾隻了
  var firstTry = 0;    // 幾題第一次就對
  var tries = 0;
  var locked = false;

  document.getElementById("train-root").innerHTML =
    '<div id="title"></div>' +
    '<div id="train-menu"></div>' +
    '<div id="train-play" class="hidden">' +
      '<div id="card"><div id="picture"></div><div id="word"></div>' +
        '<button id="replay-btn" class="big-btn blue">🔁</button></div>' +
      '<div id="message"></div><div id="choices"></div><div id="train"></div>' +
      '<button id="train-back" class="link-btn"></button>' +
    "</div>";
  var el = {};
  ["title", "train-menu", "train-play", "picture", "word", "message", "choices", "train", "train-back", "replay-btn"]
    .forEach(function (id) { el[id] = document.getElementById(id); });
  setZy(el.title, spec.title);
  setZy(el["train-back"], "⬅ 選[ㄒㄩㄢˇ]別[ㄅㄧㄝˊ]的[˙ㄉㄜ]玩[ㄨㄢˊ]法[ㄈㄚˇ]");
  el["train-back"].onclick = showMenu;
  el["replay-btn"].onclick = function () { if (q) q.say(); };

  /* ===== 選玩法 ===== */

  function showMenu() {
    stopSpeaking();
    q = null;
    el["train-play"].classList.add("hidden");
    el["train-menu"].classList.remove("hidden");
    el["train-menu"].innerHTML = "";
    var trophies = getCollection().trophies || {};
    spec.modes.forEach(function (m, i) {
      var btn = document.createElement("button");
      btn.className = "big-btn train-mode " + ["green", "blue", "orange"][i % 3];
      btn.dataset.mode = m.id;
      btn.innerHTML = '<span class="sample' + (m.letters ? " abc" : "") + '">' + escapeHtml(m.sample) + "</span>" +
        '<span class="zy">' + zy(m.label) + "</span>" +
        '<span class="level">' + "🌶️".repeat(i + 1) + (trophies[m.id] ? " 🏆" : "") + "</span>";
      btn.onclick = function () { playSound("click"); startMode(m); };
      el["train-menu"].appendChild(btn);
    });
  }

  function startMode(m) {
    mode = m;
    deck = shuffle(m.items);
    loaded = 0;
    firstTry = 0;
    el["train-menu"].classList.add("hidden");
    el["train-play"].classList.remove("hidden");
    el.train.innerHTML = '<span id="engine">' + (spec.engine || "🚂") + "</span>" + '<span class="wagon"></span>'.repeat(TRAIN_SIZE);
    nextQuestion(true);
  }

  /* ===== 出題、作答 ===== */

  function nextQuestion(first) {
    if (deck.length === 0) deck = shuffle(mode.items);
    var item = deck.pop();
    q = mode.make(item);
    qId = mode.idOf ? mode.idOf(item) : null;
    tries = 0;
    locked = false;
    el.picture.textContent = q.picture;
    el.word.className = mode.letters ? "abc" : "";
    el.word.innerHTML = q.word;
    setZy(el.message, mode.ask);
    el.choices.innerHTML = "";
    shuffle(q.options).forEach(function (opt) {
      var btn = document.createElement("button");
      btn.className = "big-btn" + (mode.letters ? " abc" : "");
      btn.textContent = opt.text;
      btn.dataset.correct = opt.correct ? "1" : "0";   // 測試用
      btn.onclick = function () { pick(opt, btn); };
      el.choices.appendChild(btn);
    });

    var cur = q;
    if (first) say(zyPlain(mode.ask), function () { setTimeout(function () { if (cur === q) q.say(); }, 300); });
    else q.say();
  }

  function pick(opt, btn) {
    if (locked) return;
    var cur = q;
    if (qId) recordAnswer(qId, opt.correct);
    qId = null;
    if (opt.correct) {
      locked = true;
      if (tries === 0) firstTry++;
      playSound("pop");
      btn.classList.remove("reveal");
      btn.style.background = "var(--good)";
      el.word.innerHTML = q.solved;
      q.say();                       // 答對了再聽一次完整的
      var wagon = el.train.querySelectorAll(".wagon")[loaded];
      wagon.classList.add("full");
      wagon.textContent = q.picture;
      loaded++;
      setTimeout(function () {
        if (cur !== q) return;
        if (loaded >= TRAIN_SIZE) trainFull();
        else nextQuestion(false);
      }, TRAIN_NEXT_MS);
      return;
    }

    tries++;
    playSound("wrong");
    btn.disabled = true;
    btn.classList.add("shake");
    if (tries >= TRAIN_REVEAL_AFTER) {
      // 連錯兩次：把答案閃出來，這時候該教他，不是讓他繼續猜
      el.choices.querySelectorAll("button").forEach(function (b) {
        if (b.dataset.correct === "1") b.classList.add("reveal");
        else b.disabled = true;
      });
      say("是這個喔！", function () { if (cur === q && !locked) q.say(); });
    } else {
      setTimeout(function () { if (cur === q && !locked) q.say(); }, 700);   // 再唸一次給他聽
    }
  }

  function trainFull() {
    var sticker = awardSticker();
    awardTrophy(mode.id);
    notifyMilestone();   // 通知伺服器：讓 SwitchBot 按一下實體按鈕！
    var next = firstTry >= TRAIN_LEVEL_UP ? spec.modes[spec.modes.indexOf(mode) + 1] : null;
    say(next ? "火車滿載出發囉！你好厲害，挑戰更難的吧！" : "火車滿載出發囉！你得到一張新貼紙！");
    celebrate("🎉 滿[ㄇㄢˇ]載[ㄗㄞˋ]出[ㄔㄨ]發[ㄈㄚ]！\n得[ㄉㄜˊ]到[ㄉㄠˋ]貼[ㄊㄧㄝ]紙[ㄓˇ] " + sticker,
      next ? "🌶️ 挑[ㄊㄧㄠˇ]戰[ㄓㄢˋ]更[ㄍㄥˋ]難[ㄋㄢˊ]的[˙ㄉㄜ]！" : "再[ㄗㄞˋ]玩[ㄨㄢˊ]一[ㄧˋ]輪[ㄌㄨㄣˊ]", function () {
      startMode(next || mode);
    });
  }

  showMenu();
}
