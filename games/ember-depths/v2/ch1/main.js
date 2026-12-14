// 第一章入口：載入模型 → 選單 → 開始
import { $, S, ui, loadAssets, resize, render, audioInit, fade, hideFx, hideBalls } from './engine.js?v=c1a';
import * as battle from './battle.js?v=c1a';
import { chapter1 } from './ch1.js?v=c1a';

let mode = null, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!mode) return;
  if (!ui.busy) mode.update(dt); else mode.idle(dt);
  render(dt, mode.focus(), mode.draw);
}
async function play() {
  audioInit(); $('menu').classList.add('hide');
  await fade(true);
  if (mode) mode.teardown(); hideFx(); hideBalls(); S.parts.length = 0; S.texts.length = 0;
  mode = battle; mode.setup();
  const r = await chapter1(mode.fight);
  if (r === 'again') return play();
  $('menu').classList.remove('hide'); mode.teardown(); mode = null;
}
window.__sk = { get mode() { return mode; }, play };
(async () => {
  resize(); $('fade').style.opacity = 0;
  try { await loadAssets(k => { $('loadBar').firstElementChild.style.width = k * 100 + '%'; }); }
  catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  $('loadBar').classList.add('hide'); $('mList').classList.remove('hide');
  try { if (localStorage.getItem('ember-v2-ch1')) $('btnStart').textContent = '▶ 繼續'; } catch (e) { /* 沒差 */ }
  $('btnStart').onclick = () => play();
  if (new URLSearchParams(location.search).get('go')) play();
  requestAnimationFrame(frame);
})();
