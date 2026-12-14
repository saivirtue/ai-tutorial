// 草圖入口：載入模型 → 選打法 → 跑同一段劇情
import { $, S, ui, loadAssets, resize, render, audioInit, fade, hideFx, hideBalls } from './engine.js?v=e5c';
import { story } from './story.js?v=e5c';
import { tale } from './tale.js?v=e5c';
import { run } from './run.js?v=e5c';

let mode = null, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!mode) return;
  if (!ui.busy) mode.update(dt); else mode.idle && mode.idle(dt);
  render(dt, mode.focus(), mode.draw);
}
async function play(name) {
  audioInit(); $('menu').classList.add('hide');
  await fade(true);
  if (mode) mode.teardown(); hideFx(); hideBalls(); S.parts.length = 0; S.texts.length = 0;
  mode = await import({ arpg: './arpg.js?v=e5c', turn: './turn.js?v=e5c', auto: './auto.js?v=e5c', tale: './auto.js?v=e5c', run: './auto.js?v=e5c' }[name]); mode.setup();
  const r = await ({ tale, run }[name] || story)(mode.fight);
  if (r === 'again') return play(name);
  $('menu').classList.remove('hide'); mode.teardown(); mode = null; return;
}
window.__sk = { get mode() { return mode; }, play };
(async () => {
  resize(); $('fade').style.opacity = 0;
  try { await loadAssets(k => { $('loadBar').firstElementChild.style.width = k * 100 + '%'; }); }
  catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  $('loadBar').classList.add('hide'); $('mList').classList.remove('hide');
  for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => play(b.dataset.mode);
  const q = new URLSearchParams(location.search).get('m'); if (['arpg', 'turn', 'auto', 'tale', 'run'].includes(q)) play(q);
  requestAnimationFrame(frame);
})();
