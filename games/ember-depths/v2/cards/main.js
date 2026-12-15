// 入口：載入 → 片頭 → 營火與一趟一趟往下
import { $, S, loadAssets, resize, render, fade, hideFx, hideBalls, audioInit, setDrone, toggleMute, isMuted } from './engine.js?v=k3b';
// iPhone：讓網頁聲音不受靜音鍵影響（Safari 16.4 以後支援）；第一次碰螢幕就開聲音
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 舊版沒有 */ }
addEventListener('pointerdown', () => audioInit(), { passive: true });
addEventListener('touchend', () => audioInit(), { passive: true });
import * as cards from './cards.js?v=k3b';
import { trip } from './trip.js?v=k3b';

let on = false, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!on) return;
  cards.update(dt); render(dt, cards.focus(), cards.draw);
}
async function go() {
  $('title').classList.remove('hide'); setDrone('title');
  await new Promise(r => { $('title').onclick = () => { audioInit(); r(); }; });
  $('title').classList.add('hide'); await fade(true);
  for (;;) {
    hideFx(); hideBalls(); S.parts.length = 0; S.texts.length = 0;
    cards.setup(); on = true;
    const r = await trip();
    await fade(true); cards.teardown();
    if (r !== 'again') break;
  }
}
window.__k = cards._t; window.__k_pos = t => { const G = cards._t.G, u = t === 'e' ? cards._t.liveE(G)[0] : cards._t.liveP(G)[0]; return u && cards._t.scr(u); };
(async () => {
  resize(); $('fade').style.opacity = 0;
  $('mute').textContent = isMuted() ? '🔇' : '🔊'; $('mute').onclick = e => { e.stopPropagation(); $('mute').textContent = toggleMute() ? '🔇' : '🔊'; };
  try { await loadAssets(k => { $('loadBar').firstElementChild.style.width = k * 100 + '%'; }); }
  catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  $('loadBar').classList.add('hide'); $('tgo').classList.remove('hide');
  requestAnimationFrame(frame);
  go();
})();
