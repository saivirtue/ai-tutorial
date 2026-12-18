// 入口：載入 → 標題 → 一場戰鬥 → 結算 → 再打一次
import { $, S, loadAssets, resize, render, audioInit, hideFx, hideBalls, setDrone, toggleMute, isMuted } from './engine.js?v=f1b';
import * as fight from './fight.js?v=f1b';
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 舊版沒有 */ }
addEventListener('pointerdown', () => audioInit(), { passive: true });
addEventListener('touchend', () => audioInit(), { passive: true });

let on = false, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!on) return;
  const d2 = fight.update(dt);
  render(d2 === undefined ? dt : d2, fight.focus(), fight.draw);
}
function start() {
  if (on) fight.teardown(); hideFx(); hideBalls(); S.parts.length = 0; S.texts.length = 0;
  fight.setup(); on = true; $('fade').style.opacity = 0;
}
$('again').onclick = () => { audioInit(); $('fade').style.opacity = 1; setTimeout(start, 350); };
window.__f1 = fight._t;
(async () => {
  resize(); $('fade').style.opacity = 0;
  $('mute').textContent = isMuted() ? '🔇' : '🔊'; $('mute').onclick = e => { e.stopPropagation(); $('mute').textContent = toggleMute() ? '🔇' : '🔊'; };
  try { await loadAssets(k => { $('loadBar').firstElementChild.style.width = k * 100 + '%'; }); }
  catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  $('loadBar').classList.add('hide'); $('tgo').classList.remove('hide');
  requestAnimationFrame(frame);
  setDrone('title');
  $('menu').onclick = () => { audioInit(); $('menu').onclick = null; $('fade').style.opacity = 1; setTimeout(() => { $('menu').classList.add('hide'); start(); }, 600); };
})();
