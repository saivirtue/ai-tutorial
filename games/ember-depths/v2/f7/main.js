// 入口：載入 → 標題 → 一趟三場（灰燼迴廊 → 休息 → 沉默書庫門口 → 休息 → 熔爐前廳）或單場 → 結算
import { $, S, loadAssets, resize, render, audioInit, hideFx, hideBalls, setDrone, toggleMute, isMuted } from './engine.js?v=f7';
import * as fight from './fight.js?v=f7';
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* 舊版沒有 */ }
addEventListener('pointerdown', () => audioInit(), { passive: true });
addEventListener('touchend', () => audioInit(), { passive: true });

const ROUTE = ['hall', 'lib', 'forge']; // 一趟：灰燼迴廊 → 沉默書庫門口 → 熔爐前廳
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
  if (mode === 'run') { if (leg < 2 && result === 'win') { carry = fight.carryOut(); leg++; lv = ROUTE[leg]; } else { leg = 0; carry = null; lv = ROUTE[0]; return depart(); } }
  $('fade').style.opacity = 1; setTimeout(start, 350); };
// 出發前：撿一點餘燼（一趟從頭開始，餘燼也是）
function depart() { if (on) { fight.teardown(); on = false; } $('end').classList.add('hide'); $('fade').style.opacity = 0;
  fight.pickEmber([], '出發前，篝火裡有三點餘燼', id => { carry = { tr: { gren: [], fia: [], al: [] }, hp: {}, emb: [id] }; $('fade').style.opacity = 1; setTimeout(start, 350); }); }
$('other').onclick = () => { audioInit(); lv = ROUTE[(ROUTE.indexOf(lv) + 1) % 3]; $('fade').style.opacity = 1; setTimeout(start, 350); };
window.__f1 = fight._t;
(async () => {
  resize(); $('fade').style.opacity = 0;
  $('mute').textContent = isMuted() ? '🔇' : '🔊'; $('mute').onclick = e => { e.stopPropagation(); $('mute').textContent = toggleMute() ? '🔇' : '🔊'; };
  try { await loadAssets(k => { $('loadBar').firstElementChild.style.width = k * 100 + '%'; }); }
  catch (e) { $('loadBar').outerHTML = `<p style="color:#f88">載入失敗：${e.message}</p>`; return; }
  $('loadBar').classList.add('hide'); $('tgo').classList.remove('hide');
  requestAnimationFrame(frame);
  setDrone('title');
  for (const b of document.querySelectorAll('#tgo .lv')) b.onclick = () => { if (on) return; audioInit(); mode = b.dataset.lv === 'run' ? 'run' : 'one'; lv = mode === 'run' ? ROUTE[0] : b.dataset.lv; leg = 0; carry = null; $('fade').style.opacity = 1; setTimeout(() => { $('menu').classList.add('hide'); if (mode === 'run') depart(); else start(); }, 600); };
})();
