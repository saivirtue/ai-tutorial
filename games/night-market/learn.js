/* 夜市的「學英文模式」
   ────────────────────────────────────────────────
   為什麼要做：以前是「先去答題賺貼紙，才能來夜市玩」，學習只是收費站。
   現在四攤本身就用英文玩——要聽懂、要認得，才打得到、射得到、撈得到。
   開關在攤位上方，可以關掉回到原本純玩的夜市。

   四攤的英文版：
     打地鼠　看到大寫 B，打小寫 b 的地鼠（還不認得的先看小寫、打小寫）
     射氣球　氣球上是單字，要找 dog 就射 dog；射錯的不會破
     撈金魚　魚身上有字母，照著上面的字一個一個撈
     套圈圈　三個圖片，聽到 "dog" 就套狗

   ★ 英文一定要聽得懂：
   只念 "insect"，一年級不會知道那是什麼。所以上面那一格永遠有圖、有
   中文和注音，語音也是念完英文、停一下、再念中文（"dog……狗"）。
   只有套圈圈是考「聽不聽得懂」，已經練熟的字才會把中文提示收起來。

   ★ 找對的才有反應，找錯的不罰：
   手只是經過別的字母，什麼事都不會發生。只有明確點到錯的才會記一次。

   用到的字全部來自 shared/english-exam.js（學校的單字表），而且
   出題偏向還不熟的（shared/progress.js），答對答錯都會記進精熟度。

   這個檔案接在 index.html 主程式後面載入。怎麼動、怎麼打都在 index.html
   （playMole、playField、playRing），這裡只決定「現在要找哪一個」。

   最外層變數用 var，不要用 let/const——某些電視盒的 WebView 對
   「最外層 let/const」有相容性 bug（函式讀不到）。 */

var LEARN_KEY = "nightMarketLearn";

/* ===== 難度（要看字，所以都比純玩的更慢） ===== */

var LEARN_MOLE_SECONDS = 75;     // 打地鼠限時
var LEARN_MOLE_TARGET = 5;       // 打對幾次就贏
var LEARN_MOLE_STAY_MS = 5000;   // 地鼠停留多久
var LEARN_MOLE_HOLD_MS = 350;    // 手要在那一排停多久才打（免得亂揮也一直中）

var LEARN_BALLOON_SECONDS = 75;  // 射氣球限時
var LEARN_BALLOON_TARGET = 5;    // 射對幾顆就贏
var LEARN_BALLOON_SPEED = 6.5;   // 每秒往上飄多少（%）
var LEARN_BALLOON_HOLD_MS = 350; // 手碰著多久才破

var LEARN_FISH_SECONDS = 90;     // 撈金魚限時
var LEARN_FISH_TARGET = 2;       // 拼出幾個單字就贏
var LEARN_FISH_SPEED = 5;        // 每秒游多遠（%）
var LEARN_FISH_MAX_LETTERS = 3;  // 拼的單字最多幾個字母

var NEXT_MS = 1000;              // 答對之後，隔多久出下一個

var learnMode = (function () {
  try { return localStorage.getItem(LEARN_KEY) !== "off"; } catch (e) { return true; }
})();

var hudEl = document.getElementById("hud");
var learnToggleEl = document.getElementById("learn-toggle");
var learnRecent = [];   // 最近出過的題目編號，不要連續出同一個

/* ===== 開關與攤位說明 ===== */

var LEARN_DESC = {
  mole:    "聽[ㄊㄧㄥ]一[ㄧ]聽[ㄊㄧㄥ]，打[ㄉㄚˇ]對[ㄉㄨㄟˋ]的[˙ㄉㄜ]字[ㄗˋ]母[ㄇㄨˇ]！",
  balloon: "聽[ㄊㄧㄥ]一[ㄧ]聽[ㄊㄧㄥ]，射[ㄕㄜˋ]對[ㄉㄨㄟˋ]的[˙ㄉㄜ]單[ㄉㄢ]字[ㄗˋ]！",
  fish:    "撈[ㄌㄠ]字[ㄗˋ]母[ㄇㄨˇ]，拼[ㄆㄧㄣ]出[ㄔㄨ]單[ㄉㄢ]字[ㄗˋ]！",
  ring:    "聽[ㄊㄧㄥ]一[ㄧ]聽[ㄊㄧㄥ]，套[ㄊㄠˋ]中[ㄓㄨㄥˋ]對[ㄉㄨㄟˋ]的[˙ㄉㄜ]圖[ㄊㄨˊ]！",
};

function refreshLearnUi() {
  setZy(learnToggleEl, learnMode ? "📖 學[ㄒㄩㄝˊ]英[ㄧㄥ]文[ㄨㄣˊ]：開[ㄎㄞ]" : "🎪 純[ㄔㄨㄣˊ]玩[ㄨㄢˊ]：學[ㄒㄩㄝˊ]英[ㄧㄥ]文[ㄨㄣˊ]關[ㄍㄨㄢ]");
  learnToggleEl.className = "big-btn zy " + (learnMode ? "blue" : "gray");
  if (!learnMode) {
    refreshStallDesc();
    return;
  }
  Object.keys(LEARN_DESC).forEach(function (name) {
    setZy(document.getElementById("desc-" + name), LEARN_DESC[name]);
  });
}

function toggleLearn() {
  if (playing) return;
  learnMode = !learnMode;
  try { localStorage.setItem(LEARN_KEY, learnMode ? "on" : "off"); } catch (e) {}
  playSound("click");
  refreshLearnUi();
}

// 回到攤位選單時收拾學英文模式留下的東西
function learnCleanup() {
  hudEl.hidden = true;
  hudEl.innerHTML = "";
}

/* ===== 念給他聽：英文 → 停一下 → 中文 ===== */

var SAY_GAP_MS = 350;   // 兩句中間停多久，不然會黏在一起聽不清楚
var sayRun = 0;         // 換題目就加一：上一題還沒念完的就不念了

// sayInOrder([function (done) {…}, …])：一個念完再念下一個
function sayInOrder(steps) {
  var mine = ++sayRun;
  function next(i) {
    if (mine !== sayRun || i >= steps.length) return;
    steps[i](function () { setTimeout(function () { next(i + 1); }, SAY_GAP_MS); });
  }
  next(0);
}

function learnStop() { sayRun++; }

function sayZh(item) { return function (done) { say(zyPlain(item.zh), done); }; }
function sayEnWord(item) { return function (done) { sayWord(item, done); }; }

// "dog……狗"
function sayWordAndMeaning(item) { sayInOrder([sayEnWord(item), sayZh(item)]); }

// "Big F" 或 "Little f"（shared/english-exam.js）
function sayTheCase(item, isUpper) { return function (done) { sayCase(item, isUpper, done); }; }

var MOLE_TASK = "打[ㄉㄚˇ]它[ㄊㄚ]的[˙ㄉㄜ]小[ㄒㄧㄠˇ]寫[ㄒㄧㄝˇ]";
function sayMoleTask(done) { say(zyPlain(MOLE_TASK), done); }

/* ===== 小工具 ===== */

function learnPick(items, idOf) {
  var item = pickWeighted(items, idOf, learnRecent);
  learnRecent.push(idOf(item));
  if (learnRecent.length > 3) learnRecent.shift();
  return item;
}

// 上面那一格：現在要找什麼。點一下可以再聽一次。
function showHud(html, answer, sayAgain) {
  hudEl.hidden = false;
  hudEl.innerHTML = html + ' <span class="small">🔊</span>';
  hudEl.dataset.answer = answer;   // 測試用：現在要找的答案
  hudEl.onclick = sayAgain;
}

function hudZh(item) { return '<span class="zh zy">' + zy(item.zh) + "</span>"; }

// 答錯記一次、答對（沒錯過）記一次；同一個題目只記一次，亂打不會把精熟度洗掉
function makeJudge(id) {
  var missed = false;
  return {
    wrong: function () {
      if (!missed) recordAnswer(id, false);
      missed = true;
    },
    right: function () {
      if (!missed) recordAnswer(id, true);
    },
  };
}

// 打對了：過一下再出下一題（已經贏了就不用出了）
function nextAfterRight(newTarget) {
  later(NEXT_MS, function () { if (live) newTarget(); });
}

/* ===== 四攤的題目（欄位的意思見 index.html「四攤的玩法」） ===== */

var LEARN_SPECS = {

  /* 打地鼠：大小寫配對。
     還不熟的字母（精熟度 0～1）先打一樣的：看到小寫 f、聽到 "Little f"、打 f。
     認得了才升級成配對：看到大寫 F、聽到 "Big F，打它的小寫"，打小寫 f。
     聽到的、上面寫的、要打的，一定說清楚是大寫還是小寫。 */
  mole: function () {
    var target = null;
    var judge = null;

    function newTarget() {
      target = learnPick(EXAM_LETTERS, letterId);
      judge = makeJudge(letterId(target));
      var item = target;
      var match = boxOf(letterId(item)) >= 2;      // 認得了：看大寫、打小寫
      var again = function () { sayInOrder(match ? [sayTheCase(item, true), sayMoleTask] : [sayTheCase(item, false), sayEnWord(item), sayZh(item)]); };
      var hint = '<span class="zh zy">' + zy(match ? "大[ㄉㄚˋ]寫[ㄒㄧㄝˇ]" : "小[ㄒㄧㄠˇ]寫[ㄒㄧㄝˇ]") + "</span>";
      showHud('<span class="big">' + (match ? item.upper : item.lower) + "</span> " + hint +
        (match ? ' ➜ <span class="zh zy">' + zy(MOLE_TASK) + "</span>" : "　" + item.emoji + " " + item.word + " " + hudZh(item)),
        item.lower, again);
      again();
    }

    return {
      intro: LEARN_DESC.mole,
      result: function (n) { return "你打對 " + n + " 個"; },
      seconds: LEARN_MOLE_SECONDS, goal: LEARN_MOLE_TARGET,
      stayMs: LEARN_MOLE_STAY_MS, gapMs: 800, maxUp: 3, holdMs: LEARN_MOLE_HOLD_MS,
      cls: "letter abc",
      onStart: newTarget,
      make: function (needRight) {
        var letter;
        var twin = target && CONFUSABLE[target.lower];
        if (target && needRight) {
          letter = target.lower;
        } else if (twin && boxOf(letterId(target)) >= 3 && Math.random() < 0.4) {
          letter = twin;     // 長得像的（b／d）等他熟了才拿來考他，不要一開始就混
        } else {
          letter = randomFrom(EXAM_LETTERS.filter(function (l) {
            return l !== target && l.lower !== twin;
          })).lower;
        }
        return { html: letter, key: letter };
      },
      isRight: function (key) { return !!target && key === target.lower; },
      onRight: function () {
        judge.right();
        // 打對了：把這一對完整唸一次、寫出來
        showHud('<span class="big">' + target.upper + " " + target.lower + "</span>　" + target.emoji + " " + target.word + " " + hudZh(target), "", function () {});
        sayInOrder([sayTheCase(target, false)]);
        target = null;
        nextAfterRight(newTarget);
        return 1;
      },
      onWrong: function () { if (target) judge.wrong(); },
    };
  },

  /* 射氣球：找寫著那個單字的氣球 */
  balloon: function () {
    var target = null;
    var judge = null;

    function newTarget() {
      target = learnPick(EXAM_WORDS, wordId);
      judge = makeJudge(wordId(target));
      var item = target;
      showHud(item.emoji + ' <span class="big">' + item.word + "</span> " + hudZh(item),
        item.word, function () { sayWordAndMeaning(item); });
      sayWordAndMeaning(item);
    }

    return {
      intro: LEARN_DESC.balloon,
      result: function (n) { return "你射對 " + n + " 顆"; },
      seconds: LEARN_BALLOON_SECONDS, goal: LEARN_BALLOON_TARGET,
      speed: LEARN_BALLOON_SPEED, count: 4, holdMs: LEARN_BALLOON_HOLD_MS,
      onStart: newTarget,
      make: function (needRight) {
        var item = target && needRight ? target
          : randomFrom(EXAM_WORDS.filter(function (l) { return l !== target; }));
        return { html: item.word, key: item.word, cls: "bubble abc c" + Math.floor(Math.random() * 5) };
      },
      isRight: function (key) { return !!target && key === target.word; },
      onRight: function () {
        judge.right();
        target = null;
        nextAfterRight(newTarget);
        return 1;
      },
      onWrong: function () { if (target) judge.wrong(); },
    };
  },

  /* 撈金魚：照著上面的字，一個一個字母撈 */
  fish: function () {
    var shortWords = EXAM_WORDS.filter(function (l) { return l.word.length <= LEARN_FISH_MAX_LETTERS; });
    var target = null;
    var filled = 0;
    var judge = null;

    function drawHud() {
      var item = target;
      // 整個字都看得到：撈過的變綠、現在要撈的那個底下有黃線
      var letters = item.word.split("").map(function (ch, i) {
        return '<span class="' + (i < filled ? "done" : i === filled ? "next" : "todo") + '">' + ch + "</span>";
      }).join(" ");
      showHud(item.emoji + " " + hudZh(item) + ' <span class="big">' + letters + "</span>",
        item.word.charAt(filled), function () { sayWordAndMeaning(item); });
    }

    function newWord() {
      target = learnPick(shortWords, wordId);
      judge = makeJudge(wordId(target));
      filled = 0;
      drawHud();
      sayWordAndMeaning(target);
    }

    function need() { return target && filled < target.word.length ? target.word.charAt(filled) : null; }

    return {
      intro: LEARN_DESC.fish,
      result: function (n) { return "你拼好 " + n + " 個單字"; },
      seconds: LEARN_FISH_SECONDS, goal: LEARN_FISH_TARGET,
      swim: true, speed: LEARN_FISH_SPEED, count: 5, holdMs: FISH_HOLD_MS,
      onStart: newWord,
      make: function (needRight) {
        var letter = need();
        if (!letter || !needRight) {
          // 其他的魚：一半是這個字裡的字母（等一下就會用到），一半是別的
          letter = target && Math.random() < 0.5
            ? randomFrom(target.word.split(""))
            : randomFrom(EXAM_LETTERS).lower;
        }
        return { html: "🐟<b>" + letter + "</b>", key: letter, cls: "fish-letter abc" };
      },
      isRight: function (key) { return need() !== null && key === need(); },
      onRight: function (key) {
        filled++;
        drawHud();
        if (filled < target.word.length) {
          sayInOrder([function (done) { sayEnglishClip(key.toUpperCase(), done, "letter-" + key); }]);
          return 0;          // 還沒拼完，先不給星星
        }
        judge.right();
        sayWordAndMeaning(target);
        later(NEXT_MS + 1200, function () { if (live) newWord(); });   // 等他聽完整個字
        return 1;
      },
      onWrong: function () { if (need()) judge.wrong(); },
    };
  },

  /* 套圈圈：聽單字，套對的圖 */
  ring: function () {
    var target = null;
    var judge = null;

    return {
      intro: LEARN_DESC.ring,
      how: {
        byHand: "手[ㄕㄡˇ]移[ㄧˊ]到[ㄉㄠˋ]圖[ㄊㄨˊ]上[ㄕㄤˋ]面[ㄇㄧㄢˋ]，停[ㄊㄧㄥˊ]一[ㄧˊ]下[ㄒㄧㄚˋ]！",
        byTouch: "點[ㄉㄧㄢˇ]一[ㄧˊ]下[ㄒㄧㄚˋ]對[ㄉㄨㄟˋ]的[˙ㄉㄜ]圖[ㄊㄨˊ]！",
      },
      goal: RING_TARGET,
      direct: true,          // 用點的時候直接點圖，不用抓時機
      round: function () {
        target = learnPick(EXAM_WORDS, wordId);
        judge = makeJudge(wordId(target));
        var item = target;
        var known = boxOf(wordId(item)) >= 3;    // 已經練熟了：不給中文，考他聽不聽得懂
        var wrongs = shuffle(EXAM_WORDS.filter(function (l) { return l !== item; })).slice(0, 2);
        var items = shuffle([item].concat(wrongs));
        var again = function () {
          sayInOrder(known ? [sayEnWord(item), sayEnWord(item)] : [sayEnWord(item), sayZh(item)]);
        };
        showHud('<span class="big">' + item.word + "</span>" + (known ? "" : " " + hudZh(item)),
          String(items.indexOf(item)), again);
        again();
        return { items: items.map(function (l) { return l.emoji; }), right: items.indexOf(item) };
      },
      onRight: function () { judge.right(); sayWordAndMeaning(target); return 1; },
      onWrong: function () { judge.wrong(); sayWordAndMeaning(target); },
    };
  },
};

refreshLearnUi();
refreshProgress();   // 跟伺服器對一下進度，出題才知道哪些還不熟
