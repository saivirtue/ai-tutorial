// 入口：載入 → 片頭 → 營火與一趟一趟往下（實驗七）
import { $, S, ui, loadAssets, resize, render, audioInit, fade, hideFx, hideBalls, setDrone, toggleMute, isMuted } from './engine.js?v=e7a';
import * as auto from './auto.js?v=e7a';
import { run } from './run.js?v=e7a';
// iPhone：讓網頁聲音不受靜音鍵影響（Safari 16.4 以後支援）；第一次碰螢幕就開聲音
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 舊版沒有 */ }
addEventListener('pointerdown', () => audioInit(), { passive: true });
addEventListener('touchend', () => audioInit(), { passive: true });

let on = false, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!on) return;
  if (!ui.busy) auto.update(dt); else auto.idle(dt);
  render(dt, auto.focus(), auto.draw);
}
async function go() {
  for (;;) {
    $('menu').classList.remove('hide'); setDrone('title');
    await new Promise(r => { $('menu').onclick = () => { audioInit(); r(); }; });
    $('menu').classList.add('hide'); await fade(true);
    let r;
    do { hideFx(); hideBalls(); S.parts.length = 0; S.texts.length = 0; auto.setup(); on = true; r = await run(auto.fight); await fade(true); on = false; auto.teardown(); } while (r === 'again');
    $('fade').style.opacity = 0;
  }
}
window.__e7 = auto._t;
(async () => {
  resize(); $('fade').style.opacity = 0;
  $('mute').textContent = isMuted() ? '🔇' : '🔊'; $('mute').onclick = e => { e.stopPropagation(); $('mute').textContent = toggleMute() ? '🔇' : '🔊'; };
  try { await loadAssets(k => { $('loadBar').firstElementChild.style.width = k * 100 + '%'; }); }
  catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  $('loadBar').classList.add('hide'); $('tgo').classList.remove('hide');
  requestAnimationFrame(frame);
  go();
})();
