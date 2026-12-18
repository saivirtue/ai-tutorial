// 入口：載入 → 標題 → 一趟兩場（書庫門口 → 休息 → 熔爐前廳）或單場 → 結算
import { $, S, loadAssets, resize, render, audioInit, hideFx, hideBalls, setDrone, toggleMute, isMuted } from './engine.js?v=f4a';
import * as fight from './fight.js?v=f4a';
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 舊版沒有 */ }
addEventListener('pointerdown', () => audioInit(), { passive: true });
addEventListener('touchend', () => audioInit(), { passive: true });

let on = false, last = performance.now(), lv = 'lib', mode = 'run', leg = 0, carry = null, result = null;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!on) return;
  const d2 = fight.update(dt);
  render(d2 === undefined ? dt : d2, fight.focus(), fight.draw);
}
function start() {
  if (on) fight.teardown(); hideFx(); hideBalls(); S.parts.length = 0; S.texts.length = 0;
  fight.setLevel(lv, mode === 'run' ? { leg, carry } : null); fight.setup(); result = null; on = true; $('fade').style.opacity = 0;
}
fight.onFinish(r => { result = r; });
// 一趟：第一場贏了往下走（帶著記得的事）；輸了或走完，從頭再走一趟
$('again').onclick = () => { audioInit();
  if (mode === 'run') { if (leg === 0 && result === 'win') { carry = fight.carryOut(); leg = 1; lv = 'forge'; } else { leg = 0; carry = null; lv = 'lib'; } }
  $('fade').style.opacity = 1; setTimeout(start, 350); };
$('other').onclick = () => { audioInit(); lv = lv === 'forge' ? 'lib' : 'forge'; $('fade').style.opacity = 1; setTimeout(start, 350); };
window.__f1 = fight._t;
(async () => {
  resize(); $('fade').style.opacity = 0;
  $('mute').textContent = isMuted() ? '🔇' : '🔊'; $('mute').onclick = e => { e.stopPropagation(); $('mute').textContent = toggleMute() ? '🔇' : '🔊'; };
  try { await loadAssets(k => { $('loadBar').firstElementChild.style.width = k * 100 + '%'; }); }
  catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  $('loadBar').classList.add('hide'); $('tgo').classList.remove('hide');
  requestAnimationFrame(frame);
  setDrone('title');
  for (const b of document.querySelectorAll('#tgo .lv')) b.onclick = () => { if (on) return; audioInit(); mode = b.dataset.lv === 'run' ? 'run' : 'one'; lv = mode === 'run' ? 'lib' : b.dataset.lv; leg = 0; carry = null; $('fade').style.opacity = 1; setTimeout(() => { $('menu').classList.add('hide'); start(); }, 600); };
})();
