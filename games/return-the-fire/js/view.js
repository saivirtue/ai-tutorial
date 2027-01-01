// 畫面：先把「第幾號色」畫到小張的圖，最後一步才決定每一格是灰色、火光色還是彩色
import * as M from './map.js'; import { W as AW, H as AH, F, PAL, RAMP, TONES } from '../assets/atlas.js'; import { ground } from './ground.js';
const { T, MW, MH } = M; export const I = (r, t) => RAMP[r] * TONES + t + 1;
const V1 = `#version 300 es
in vec2 p; in vec2 t; in vec2 s; uniform vec2 v; out vec2 u; flat out vec2 f; void main(){ u=t; f=s; gl_Position=vec4(p/v*2.-1.,0,1); }`;
const F1 = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D a; in vec2 u; flat in vec2 f; out vec4 o; void main(){ float i=texelFetch(a,ivec2(floor(u)),0).r; if(i<.001||(f.x>.1&&f.x<.2&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)<.5)) discard; o=vec4(i,f.x,f.y,1); }`;
const V2 = `#version 300 es
in vec2 p; out vec2 u; void main(){ u=p*.5+.5; gl_Position=vec4(p,0,1); }`;
const F2 = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D a,pal; uniform vec2 v,cam,off; uniform vec4 L[24]; uniform int nL; uniform vec3 hue; uniform float time,fade,sun,cell,scale,flash; uniform vec2 me; in vec2 u; out vec4 o;
float h(vec2 p){ p=fract(p*vec2(.1031,.103)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float bay(ivec2 q){ int x=q.x&3,y=q.y&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[y*4+x])+.5)/16.; }
void main(){
  ivec2 q=ivec2(floor(gl_FragCoord.x/scale-off.x), floor(v.y-gl_FragCoord.y/scale+off.y)); q=clamp(q,ivec2(0),ivec2(v)-1);
  vec4 c=texelFetch(a,ivec2(q.x,int(v.y)-1-q.y),0); int i=int(c.r*255.+.5); float s=c.g*255.,ov=c.b; vec2 w=vec2(q)+cam; float b=bay(ivec2(w));
  float l=0.; for(int k=0;k<nL;k++){ vec2 d=(w-L[k].xy)*vec2(1,1.25); float r=L[k].z*(1.+.035*sin(time*7.+float(k)*2.)+.02*sin(time*17.+float(k))); l=max(l,L[k].w*(1.-smoothstep(r*.55,r,length(d)))); }
  float dd=length((w-hue.xy)*vec2(1,1.1))+(n(w/19.)-.5)*34.; float C=hue.z>0.?clamp((hue.z-dd)/22.,0.,1.):0.; if(ov>.9) C=1.; else if(ov>.4&&ov<.6) C=0.; bool hero=ov>.65&&ov<.8;
  vec3 gr=texelFetch(pal,ivec2(i,0),0).rgb, em=texelFetch(pal,ivec2(i,1),0).rgb, co=texelFetch(pal,ivec2(i,2),0).rgb, r;
  float vig=1.-smoothstep(70.,230.,length((w-me)*vec2(1,.8)));
  if(C>b) { float cl=n(w/90.+vec2(time*.05,time*.02)); r=co*mix(1.,mix(.9,1.07,smoothstep(.35,.62,cl)),step(ov,.9)); r*=mix(vec3(1),vec3(1.05,1.,.93),sun); }
  else { float gd=step(.1,ov)*step(ov,.3); r=l>b*.9?mix(em,gr*vec3(1.25,.95,.7),gd*.35)*(.88+.26*l)*(1.-gd*.32):gr*(1.1-gd*.18)*(cell>.5?.0:mix(.74,1.04,vig)); if(cell>.5&&l<=b*.9) r=gr*.16*vig; if(cell>.5) r*=min(1.,.35+l); }
  if(hero&&C<=b) r=mix(em,co,.6)*(cell>.5?.95:1.06); float e=hue.z-dd; if(hue.z>0.&&e>-7.&&e<2.&&sun<.99) r=mix(r,vec3(1.,.86,.45),b<.7?.85:.3);
  if(s>250.) r=vec3(1,.98,.92); else if(s>190.) r=mix(r,vec3(1.,.36,.2),.86); else if(s>150.) r=mix(r,vec3(.95,.25,.16),b<.5?.5:.3); else if(s>110.) r=mix(r,vec3(1.,.82,.4),.8); else if(s>60.) r*=.66;
  if(flash>b) r=mix(r,vec3(1,.93,.75),.8);
  if(fade>0.){ float z=length((vec2(q)-v*.5)/v.y*1.1); if(fade*1.9-z*.9>b*.5) r=vec3(.043,.043,.07); } o=vec4(r,1);
}`;
let gl, P1, P2, B, buf, fb, ft, at, gt, pt, n = 0, data = new Float32Array(60000 * 6), cv, qb; const U = {};
export const view = { w: 200, h: 300, s: 3, x: 384, y: 1200, shake: 0, fade: 1, flash: 0, t: 0, hue: 0, sun: 0, fixed: null };
function prog(a, b) { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 't'); gl.bindAttribLocation(p, 2, 's'); gl.linkProgram(p); return p; }
const tex = (w, h, f, d, ch = gl.RED) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, ch, gl.UNSIGNED_BYTE, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
export let atlas = null, floor = null; const rgb = [0, 1, 2].map(r => Uint8Array.from({ length: 1024 }, (_, i) => i % 4 === 3 ? 255 : parseInt(PAL[r].substr((i >> 2) * 6 + (i % 4) * 2, 2), 16)));
export async function init(canvas) {
  cv = canvas; const b = new Uint8Array(await (await fetch(new URL('../assets/atlas.bin', import.meta.url))).arrayBuffer()); atlas = new Uint8Array(AW * AH); let o = 0; for (let i = 0; i < b.length; i += 2) { atlas.fill(b[i + 1], o, o + b[i]); o += b[i]; }
  floor = ground(); setup(); cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { fb = null; setup(); size(); });
}
function setup() {
  gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) throw new Error('webgl2');
  P1 = prog(V1, F1); P2 = prog(V2, F2); for (const k of ['a', 'pal', 'v', 'cam', 'off', 'nL', 'hue', 'time', 'fade', 'sun', 'cell', 'scale', 'flash', 'me']) U[k] = gl.getUniformLocation(P2, k); U.L = gl.getUniformLocation(P2, 'L[0]'); U.v1 = gl.getUniformLocation(P1, 'v'); U.a1 = gl.getUniformLocation(P1, 'a');
  at = tex(AW, AH, gl.R8, atlas); gt = tex(MW, MH, gl.R8, floor); const p = new Uint8Array(256 * 3 * 4); rgb.forEach((r, i) => p.set(r, i * 1024)); pt = tex(256, 3, gl.RGBA8, p, gl.RGBA);
  B = gl.createVertexArray(); gl.bindVertexArray(B); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 2, gl.FLOAT, false, 24, i * 8); }
  qb = gl.createVertexArray(); gl.bindVertexArray(qb); const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
}
export function size() {
  const d = Math.min(3, devicePixelRatio || 1), W = Math.round(cv.clientWidth * d), H = Math.round(cv.clientHeight * d); if (!W || !H) return; cv.width = W; cv.height = H; const s = Math.max(1, Math.floor(Math.min(W / 176, H / 236))); view.s = s; view.w = Math.ceil(W / s) + 1; view.h = Math.ceil(H / s) + 1;
  if (ft) { gl.deleteTexture(ft); gl.deleteFramebuffer(fb); } ft = tex(view.w, view.h, gl.RGBA8, null, gl.RGBA); fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ft, 0);
}
let cx = 0, cy = 0;
function quad(x, y, w, h, u0, v0, u1, v1, s, o) { if (n + 36 > data.length) return; x -= cx; y -= cy; const a = view.h - y, b = a - h, d = data; let i = n; const f = (px, py, tx, ty) => { d[i++] = px; d[i++] = py; d[i++] = tx; d[i++] = ty; d[i++] = s; d[i++] = o; }; f(x, a, u0, v0); f(x + w, a, u1, v0); f(x, b, u0, v1); f(x, b, u0, v1); f(x + w, a, u1, v0); f(x + w, b, u1, v1); n = i; }
function flush(t) { if (!n) return; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n)); gl.drawArrays(gl.TRIANGLES, 0, n / 6); n = 0; }
// 每一格收集要畫的東西
let L = [], SH = [], TE = [], LI = [], TOP = [];
export const spr = (k, x, y, o) => L.push({ k, x, y, ...o }); // o: f 左右翻、z 高度、s 特效、c 1 彩色 .5 灰色、dy 排序
export const top = (k, x, y, o) => TOP.push({ k, x, y, ...o });
export const shadow = (x, y, w = 14) => SH.push(x, y, w); export const light = (x, y, r, k = 1) => LI.push(x, y, r, k);
export const dot = (x, y, i, s = 1, z = 0, c = 0) => TOP.push({ i, x, y, w: s, z, c });
export const bar = (x, y, w, k) => { TOP.push({ i: I('ink', 0), x: x - 1, y: y - 1, w: w + 2, h: 4, c: 1 }, { i: I('ink', 2), x, y, w, h: 2, c: 1 }); const n = Math.ceil(w * k); if (n) TOP.push({ i: I('fire', 2), x, y, w: n, h: 2 }); };
const on = (x, y, m = 60) => x > cx - m && x < cx + view.w + m && y > cy - m && y < cy + view.h + m;
// 預警：一條一條的橫線拼出來，邊緣和填滿的部分分開
const span = (x0, x1, y, s) => { x0 = Math.round(x0); x1 = Math.round(x1); if (x1 > x0) TE.push(x0, y, x1 - x0, s); };
export function tele(t, hot = 0) {
  const a = Math.min(1, t.a || 0), E = hot ? 120 : 200, K = hot ? 120 : 160;
  if (t.t === 'c') { const ry = t.r * .8, fl = Math.ceil(ry); for (let j = -fl; j <= fl; j++) { const q = 1 - (j / ry) ** 2; if (q <= 0) continue; const w = t.r * Math.sqrt(q), y = Math.round(t.y) + j, q2 = 1 - ((Math.abs(j) + 1) / ry) ** 2, iw = q2 > 0 ? t.r * Math.sqrt(q2) - 1 : 0; span(t.x - w, t.x - iw, y, E); span(t.x + iw, t.x + w, y, E); if (iw > 0) { const g = 1 - (j / (ry * a || 1)) ** 2; if (a > 0 && g > 0) { const k = Math.min(iw, t.r * a * Math.sqrt(g)); span(t.x - k, t.x + k, y, K); } } } }
  else { const ins = t.t === 'l' ? (x, y) => { const k = x * t.ux + y * t.uy, s = Math.abs(x * t.uy - y * t.ux); return k > 4 && k < t.len && s < t.w ? (k > t.len - 1.6 || s > t.w - 1.6 ? 2 : k < t.len * a ? 1 : 0) : 0; } : (x, y) => { const d = Math.hypot(x, y * 1.2); if (d > t.r || d < 5) return 0; let q = Math.abs(Math.atan2(y, x) - t.ang) % 6.2832; if (q > Math.PI) q = 6.2832 - q; return q > t.w ? 0 : d > t.r - 1.6 || (t.w - q) * d < 1.5 ? 2 : d < t.r * a ? 1 : 0; };
    const R = t.t === 'l' ? t.len + 4 : t.r + 1, X0 = Math.max(Math.floor(t.x - R), cx), X1 = Math.min(Math.ceil(t.x + R), cx + view.w), Y0 = Math.max(Math.floor(t.y - R), cy), Y1 = Math.min(Math.ceil(t.y + R), cy + view.h); for (let y = Y0; y < Y1; y++) { let s = 0, x0 = 0; for (let x = X0; x <= X1; x++) { const k = x === X1 ? 0 : ins(x - t.x, y - t.y); if (k !== s) { if (s) span(x0, x, y, s === 2 ? E : K); s = k; x0 = x; } } } }
}
export function ring(x, y, r, w, s = 120, sq = .87) { const H = r * sq; for (let j = -Math.ceil(H); j <= H; j++) { const q = 1 - (j / H) ** 2; if (q <= 0) continue; const o = r * Math.sqrt(q), ri = Math.max(1, r - w), q2 = 1 - (j / (ri * sq)) ** 2, n = q2 > 0 ? ri * Math.sqrt(q2) : 0, yy = Math.round(y) + j; span(x - o, x - n, yy, s); span(x + n, x + o, yy, s); } }
export function begin() {
  L = []; SH = []; TE = []; LI = []; TOP = []; const v = view; cx = Math.round(v.x - v.w / 2 + (Math.random() - .5) * v.shake); cy = Math.round(v.y - v.h * .5 + (Math.random() - .5) * v.shake);
  const lim = v.x >= M.CELLAR - 60 ? [M.CELLAR, MW] : [0, M.CELLAR - 24]; if (v.w < lim[1] - lim[0]) cx = Math.max(lim[0], Math.min(lim[1] - v.w, cx)); cy = Math.max(0, Math.min(MH - v.h, cy)); v.cx = cx; v.cy = cy;
}
export const seen = on;
export function end(me) {
  const v = view; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, v.w, v.h); gl.useProgram(P1); gl.uniform2f(U.v1, v.w, v.h); gl.uniform1i(U.a1, 0); gl.bindVertexArray(B); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.clearColor(I('soot', 0) / 255, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); n = 0;
  quad(0, 0, MW, MH, 0, 0, MW, MH, 0, .2); flush(gt); const pal = F.pal, one = pal[0] + I('ink', 0) + .5, oy = pal[1] + .5;
  gl.colorMask(false, true, false, false); { const q = F.shadow; for (let i = 0; i < SH.length; i += 3) { const w = SH[i + 2], h = Math.max(4, Math.round(w * .45)); quad(Math.round(SH[i] - w / 2), Math.round(SH[i + 1] - h / 2), w, h, q[0], q[1], q[0] + q[2], q[1] + q[3], 90 / 255, 0); } } for (let i = 0; i < TE.length; i += 4) quad(TE[i], TE[i + 1], TE[i + 2], 1, one, oy, one, oy, TE[i + 3] / 255, 0); flush(at); gl.colorMask(true, true, true, true);
  L.sort((a, b) => (a.y + (a.dy || 0)) - (b.y + (b.dy || 0)));
  const put = s => { if (s.i) { const x = pal[0] + s.i + .5; quad(Math.round(s.x), Math.round(s.y - (s.z || 0)), s.w, s.h || s.w, x, oy, x, oy, 0, s.c || 0); return; } const q = F[s.k]; if (!q) return; const x = Math.round(s.x) - Math.round(s.f ? q[2] - q[4] : q[4]), y = Math.round(s.y - (s.z || 0)) - Math.round(q[5]), c = s.cut || 0, hh = q[3] - c; quad(x, y, q[2], hh, s.f ? q[0] + q[2] : q[0], q[1], s.f ? q[0] : q[0] + q[2], q[1] + hh, (s.s || 0) / 255, s.c || 0); };
  for (const s of L) if (on(s.x, s.y, 110)) put(s); for (const s of TOP) if (on(s.x, s.y)) put(s); flush(at);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(P2); gl.bindVertexArray(qb); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ft); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pt); gl.uniform1i(U.a, 0); gl.uniform1i(U.pal, 1);
  gl.uniform2f(U.v, v.w, v.h); gl.uniform2f(U.cam, cx, cy); gl.uniform2f(U.off, 0, cv.height / v.s - v.h); const k = Math.min(24, LI.length / 4); gl.uniform1i(U.nL, k); const la = new Float32Array(96); la.set(LI.slice(0, k * 4)); gl.uniform4fv(U.L, la); gl.uniform3f(U.hue, M.ALTAR.x, M.ALTAR.y, v.hue); gl.uniform1f(U.time, v.t); gl.uniform1f(U.fade, v.fade); gl.uniform1f(U.sun, v.sun); gl.uniform1f(U.cell, v.x > M.CELLAR - 60 ? 1 : 0); gl.uniform1f(U.scale, v.s); gl.uniform1f(U.flash, v.flash); gl.uniform2f(U.me, me.x, me.y); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
// 介面用的小圖：把圖集裡的一張畫成一般的畫布
export function icon(k, z = 3, row = 2) { const q = F[k], c = document.createElement('canvas'); c.width = q[2]; c.height = q[3]; const g = c.getContext('2d'), d = g.createImageData(q[2], q[3]); for (let y = 0; y < q[3]; y++) for (let x = 0; x < q[2]; x++) { const i = atlas[(q[1] + y) * AW + q[0] + x], o = (y * q[2] + x) * 4; if (i) { d.data.set(rgb[row].subarray(i * 4, i * 4 + 3), o); d.data[o + 3] = 255; } } g.putImageData(d, 0, 0); c.style.width = q[2] * z + 'px'; c.style.height = q[3] * z + 'px'; return c; }
export const cols = (r, t) => { const i = I(r, t) * 4; return `rgb(${rgb[2][i]},${rgb[2][i + 1]},${rgb[2][i + 2]})`; };
export const screen = (x, y) => [(x - cx) * view.s / cv.width * cv.clientWidth, (y - cy) * view.s / cv.height * cv.clientHeight];
