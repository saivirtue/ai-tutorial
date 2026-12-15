// 卡牌草稿入口：載入 → 片頭 → 四場戰鬥
import { $, S, ui, loadAssets, resize, render, fade, hideFx, hideBalls } from './engine.js?v=k1a';
import * as cards from './cards.js?v=k1a';

let on = false, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!on) return;
  cards.update(dt); render(dt, cards.focus(), cards.draw);
}
let n = 0;
async function go() {
  for (;;) {
    hideFx(); hideBalls(); S.parts.length = 0; S.texts.length = 0;
    cards.setup(); on = true;
    const r = await cards.run(n++ > 0);
    await fade(true); cards.teardown();
    if (r !== 'again') break;
  }
}
window.__k = cards._t; window.__k_pos = t => { const G = cards._t.G, u = t === 'e' ? cards._t.liveE(G)[0] : cards._t.liveP(G)[0]; return u && cards._t.scr(u); };
(async () => {
  resize(); $('fade').style.opacity = 0;
  try { await loadAssets(k => { $('loadBar').firstElementChild.style.width = k * 100 + '%'; }); }
  catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  $('loadBar').classList.add('hide'); $('tgo').classList.remove('hide');
  requestAnimationFrame(frame);
  go();
})();
