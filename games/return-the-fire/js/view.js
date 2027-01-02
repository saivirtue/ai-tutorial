// 畫面：先把「第幾號色」畫到小張的圖，最後一步才決定每一格是灰色、火光色還是彩色
import * as M from './map.js'; import { W as AW, H as AH, F, PAL, RAMP, TONES, D } from '../assets/atlas.js'; import { ground, ferryGround, postGround } from './ground.js'; import { strips } from './ferryground.js'; import { planks } from './postground.js';
const { T, MW, MH } = M; export const I = (r, t) => RAMP[r] * TONES + t + 1;
// 第一趟：把圖貼進「色號」畫布。位置可以停在半格上，捲動才不會一跳一跳
const V1 = `#version 300 es
in vec2 p; in vec2 t; in vec2 s; uniform vec2 v; out vec2 u; flat out vec2 f; void main(){ u=t; f=s; gl_Position=vec4(p/v*2.-1.,0,1); }`;
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
`;
const F1 = HEAD + `uniform sampler2D a; in vec2 u; flat in vec2 f; out vec4 o; void main(){ float i=texelFetch(a,ivec2(floor(u)),0).r; if(i<.001||(f.x>.1&&f.x<.2&&mod(floor(u.x)+floor(u.y),2.)<.5)) discard; o=vec4(i,f.x,f.y,1); }`;
// 地上的預警和光圈：一個方塊一個形狀，讓顯示晶片算
const FT = HEAD + `in vec2 u; uniform vec4 A,B; uniform vec3 C; out vec4 o; void main(){ vec2 w=(floor(u*${D.toFixed(1)})+.5)/${D.toFixed(1)}-A.xy; float e=1.15,s=0.; int k=int(B.x);
  if(k==0){ float q=length(w/vec2(A.z,A.z*.8)); if(q<1.) s=q>1.-e/A.z?2.:q<A.w?1.:0.; }
  else if(k==1){ float g=dot(w,B.yz),d=abs(w.x*B.z-w.y*B.y); if(g>4.&&g<A.z&&d<B.w) s=(g>A.z-e||d>B.w-e)?2.:g<A.z*A.w?1.:0.; }
  else if(k==2){ float d=length(w*vec2(1,1.2)); float q=abs(mod(atan(w.y,w.x)-B.y+9.42478,6.28318)-3.14159); if(d>5.&&d<A.z&&q<B.w) s=(d>A.z-e||(B.w-q)*d<e)?2.:d<A.z*A.w?1.:0.; }
  else { float d=length(w/vec2(1,B.y)); if(d<A.z&&d>A.z-A.w) s=2.; }
  if(s<.5) discard; o=vec4(0,(s>1.5?C.x:C.y)/255.,0,1); }`;
// 地面：風一陣一陣吹過草尖，吹到的地方亮一階；人腳邊的草往旁邊倒
const FG = HEAD + `uniform sampler2D a,g; uniform float time; uniform vec3 me; in vec2 u; flat in vec2 f; out vec4 o;
float h(vec2 p){ p=fract(p*vec2(.1031,.103)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 q=floor(u); ivec2 t=ivec2(q); float H=texelFetch(g,t,0).r*10.2; float w=0.; if(H>.5){ w=n(vec2(q.x/88.-time*.62,q.y/46.+time*.1))+n(vec2(q.x/21.-time*1.3,q.y/17.))*.22; vec2 d=q-me.xy; d.y*=1.25; float k=length(d); if(w>.72&&H>3.) t.x-=1; if(k<me.z&&H>2.) t.x-=int(sign(d.x)*(k<me.z*.6?2.:1.)); }
  float i=floor(texelFetch(a,t,0).r*255.+.5); if(H>4.5&&w>.74&&mod(i-1.,5.)<3.5) i+=1.; else if(H>1.&&w<.24&&mod(i-1.,5.)>1.5) i-=1.; o=vec4(i/255.,f.x,f.y,1); }`;
const V2 = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0,1); }`;
// 第二趟：每一格有多亮、有沒有顏色。只算一次，不用每個螢幕點都算
const FM = HEAD + `uniform vec2 mo,me; uniform vec4 L[24]; uniform int nL; uniform vec3 hue,bub,sun; uniform float time,cell,heat; out vec4 o;
float h(vec2 p){ p=fract(p*vec2(.1031,.103)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 w=(mo+floor(gl_FragCoord.xy)+.5)/${D.toFixed(1)}; float l=0.; for(int k=0;k<nL;k++){ vec2 d=(w-L[k].xy)*vec2(1,1.25); float q=length(d); if(q<L[k].z*1.62){ float r=L[k].z*1.55*(1.+.03*sin(time*7.+float(k)*2.)+.015*sin(time*17.+float(k))); float g=max(0.,1.-q/r); g=g*g*(1.55-.55*g); l=1.-(1.-l)*(1.-min(1.,g*1.15)*L[k].w); } } if(heat>0.) l=1.-(1.-l)*(1.-heat*(.62+.5*n(w/38.+vec2(time*.5,-time*.9)))*(1.-smoothstep(90.,240.,length(w-me))));
  float dd=length((w-hue.xy)*vec2(1,1.1))+(n(w/19.)-.5)*34.; float C=hue.z>0.?clamp((hue.z-dd)/26.,0.,1.):0., e=hue.z-dd, rim=hue.z>0.&&e>-7.&&e<2.?1.:0.; if(bub.z>1.){ float q=length((w-bub.xy)*vec2(1,1.15))+(n(w/9.+time*.35)-.5)*13.; C=max(C,clamp((bub.z-q)/15.,0.,1.)); } if(sun.z>1.){ float q=length((w-sun.xy)*vec2(1,1.2))+(n(w/9.+time*.35)-.5)*13.; C=max(C,clamp((sun.z-q)/15.,0.,1.)); }
  float vig=1.-smoothstep(60.,215.,length((w-me)*vec2(1,.8))); float fog=n(w/vec2(70.,34.)+vec2(time*.06,time*.015))*.6+n(w/vec2(31.,17.)-vec2(time*.05,0))*.4; float bm=dot(w,vec2(.50,-.86)), al=dot(w,vec2(.86,.50)); float cl=n(vec2(bm/23.+time*.045,al/260.))*.62+n(vec2(bm/9.-time*.03,al/170.+5.))*.2+n(w/95.+vec2(time*.04,time*.02))*.34;
  o=vec4(l,C,C>.5?smoothstep(.34,.86,cl):clamp(smoothstep(.45,.8,fog)*.45+smoothstep(.5,.9,cl)*.55,0.,1.),floor(vig*200.+.5)/255.+(rim>.5?55./255.:0.)); }`;
// 第三趟：色號配上顏色。灰、火光、彩色三張色票
const F2 = HEAD + `uniform sampler2D a,pal,m,bl; uniform vec2 cam,bs,ss; uniform float time,fade,sun,cell,scale,sub,flash; out vec4 o; uniform vec2 mo;
float bay(ivec2 q){ int x=q.x&3,y=q.y&3; int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[y*4+x])+.5)/16.; }
float gnd(ivec2 q){ float v=texelFetch(a,ivec2(q.x,int(bs.y)-1-q.y),0).b; return step(.1,v)*step(v,.3); }
void main(){ vec2 fc=vec2(gl_FragCoord.x,ss.y-gl_FragCoord.y)/scale; ivec2 q=ivec2(floor(fc*sub+.001)); vec4 c=texelFetch(a,ivec2(q.x,int(bs.y)-1-q.y),0); vec2 wt=floor(cam+fc+.001); ivec2 mq=ivec2(wt-mo); vec4 k=texelFetch(m,mq,0);
  int i=int(c.r*255.+.5); float s=c.g*255.,ov=c.b,b=bay(ivec2(wt)),l=k.r,C=k.g,rim=k.a>.79?1.:0.,vig=rim>.5?1.:k.a*255./200.; bool hero=ov>.65&&ov<.8; if(ov>.9) C=1.; else if(ov>.4&&ov<.6) C=0.; float gd=step(.1,ov)*step(ov,.3); int S1=int(sub+.5);
  vec3 gr=texelFetch(pal,ivec2(i,0),0).rgb, r; vec2 uv=gl_FragCoord.xy/ss; bool lamp=i>160&&i<171;
  float edge=gd>.5||ov>.9?0.:gnd(q+ivec2(-S1,-S1)); // 迎著太陽那一側的邊
  if(C>b) { r=texelFetch(pal,ivec2(i,2),0).rgb; if(ov<.9){ float bm=k.b; r*=mix(vec3(.70,.80,.93),vec3(1.20,1.10,.88),bm); r+=vec3(.060,.040,.0)*bm*bm*sun; r=mix(r,r*vec3(1.42,1.30,1.02)+vec3(.07,.05,.01),edge*(.35+.65*bm)); r+=vec3(.16,.075,.01)*l*l; r*=mix(.74,1.04,smoothstep(.0,.8,vig)); } }
  else { vec3 em=texelFetch(pal,ivec2(i,1),0).rgb; float t=clamp(floor(l*14.+b*.9)/14.,0.,1.); // 火光一階一階淡出去
    vec3 g=gr*mix(.50,1.02,vig)*mix(vec3(.74,.84,1.04),vec3(1.08,1.14,1.24),k.b); g=mix(g,g*1.5+vec3(.035,.045,.06),edge*(.25+.6*k.b)); if(cell>.5) g=gr*.15*vig;
    vec3 w=mix(em,texelFetch(pal,ivec2(i,2),0).rgb*vec3(1.1,.72,.45),.34)*mix(vec3(.66,.24,.17),vec3(1.12,1.,.84),smoothstep(.05,.62,l))*(.72+.42*l); r=mix(g,w+g*.18,smoothstep(.0,.34,t));
    if(ov<.9&&gd<.5&&l>.05){ vec2 d=vec2(texelFetch(m,mq+ivec2(3,0),0).r-texelFetch(m,mq-ivec2(3,0),0).r,texelFetch(m,mq+ivec2(0,3),0).r-texelFetch(m,mq-ivec2(0,3),0).r); float e=gnd(q+ivec2(sign(d)*step(.006,abs(d)))*S1); r+=vec3(1.,.52,.2)*e*l*.55; }
    if(lamp) r=gr; if(hero) r=mix(r,texelFetch(pal,ivec2(i,2),0).rgb,.55)*(cell>.5?1.:1.06); }
  if(rim>.5&&sun<.99) r=mix(r,vec3(1.,.86,.45),b<.7?.8:.35);
  if(s>250.) r=vec3(1,.98,.92); else if(s>190.) r=vec3(1.,.66,.58); else if(s>150.) r=mix(r,vec3(1.,.10,.20),.5+.12*sin(time*16.)); else if(s>122.) r=mix(r,vec3(1.,.86,.5),.95); else if(s>110.) r=mix(r,vec3(1.,.82,.4),.75); else if(s>60.) r*=mix(vec3(1),vec3(.30,.36,.56),(s-60.)*.0165);
  vec3 B=texture(bl,vec2((fc.x+.5)/(bs.x/sub),1.-(fc.y+.5)/(bs.y/sub))).rgb; r+=B*(1.-r*.45)*1.25;
  r+=vec3(.085,.055,.02)*sun*C*pow(max(0.,1.-length((uv-vec2(.05,1.02))*vec2(.9,1.))),1.6); // 太陽那一角比較亮
  float lum=dot(r,vec3(.3,.59,.11)); r=mix(vec3(lum),r,1.08); r=mix(r,r*r*(3.-2.*r),.22);
  r=mix(r,vec3(1,.93,.75),flash*.55);
  if(fade>0.){ float z=length((fc-ss/scale*.5)/(ss.y/scale)*1.1); if(fade*1.9-z*.9>b*.5) r=vec3(.043,.043,.07); } o=vec4(r,1);
}`;
// 發光的東西往外暈開：先挑出會亮的格子，縮小一半，再橫著、直著各糊一次
const FE = HEAD + `uniform sampler2D a,pal; uniform vec2 bs; uniform float sub; out vec4 o; void main(){ vec3 s=vec3(0); ivec2 p=ivec2(gl_FragCoord.xy)*2; for(int y=0;y<2;y++) for(int x=0;x<2;x++){ vec4 c=texelFetch(a,ivec2((vec2(p+ivec2(x,y))+.5)*sub),0); float i=floor(c.r*255.+.5),g=c.g*255.; if(g>190.&&g<250.) s+=vec3(1.,.24,.1)*.8; else if(g>110.&&g<150.) s+=vec3(1.,.72,.3)*.5; else if(i>161.&&i<171.) s+=texelFetch(pal,ivec2(int(i),2),0).rgb*(i>163.?.95:.5); } o=vec4(s*.25,1); }`;
const FB = HEAD + `uniform sampler2D a; uniform vec2 d; out vec4 o; void main(){ vec2 z=1./vec2(textureSize(a,0)),u=gl_FragCoord.xy*z; vec3 s=texture(a,u).rgb*.16; for(int i=1;i<7;i++){ float f=float(i),w=.15*exp(-f*f*.075); s+=(texture(a,u+d*z*f*1.6).rgb+texture(a,u-d*z*f*1.6).rgb)*w; } o=vec4(s,1); }`;
let gl, P1, PT, PM, P2, B, buf, fb, ft, mb, mt, at, gt, hT, PG, PE, PB, b0, b0f, b1, b1f, pt, n = 0, data = new Float32Array(60000 * 6), cv, qb; const U = {}; export { D };
export const view = { w: 200, h: 300, s: 3, k: 2, x: 384, y: 1200, shake: 0, fade: 1, flash: 0, t: 0, hue: 0, hx: M.ALTAR.x, hy: M.ALTAR.y, sun: 0, heat: 0, cap: 3, fixed: null };
function prog(a, b, N) { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, a], [gl.FRAGMENT_SHADER, b]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 't'); gl.bindAttribLocation(p, 2, 's'); gl.linkProgram(p); U[N] = {}; const c = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < c; i++) { const u = gl.getActiveUniform(p, i).name; U[N][u.replace('[0]', '')] = gl.getUniformLocation(p, u); } return p; }
const tex = (w, h, f, d, ch = gl.RED) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, f, w, h, 0, ch, gl.UNSIGNED_BYTE, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
export let atlas = null, floor = null, tall = null; const rgb = [0, 1, 2].map(r => Uint8Array.from({ length: 1024 }, (_, i) => i % 4 === 3 ? 255 : parseInt(PAL[r].substr((i >> 2) * 6 + (i % 4) * 2, 2), 16)));
export async function init(canvas) {
  cv = canvas; const b = new Uint8Array(await (await fetch(new URL('../assets/atlas.bin' + new URL(import.meta.url).search, import.meta.url))).arrayBuffer()); atlas = new Uint8Array(AW * AH); let o = 0; for (let i = 0; i < b.length; i += 2) { atlas.fill(b[i + 1], o, o + b[i]); o += b[i]; }
  tall = new Uint8Array(GWt * GHt); floor = ground(tall); setup(); more = { 2: ferryGround(floor, GWt, GHt, tall), 3: postGround(floor, GWt, GHt, tall) }; cv.addEventListener('webglcontextlost', e => e.preventDefault()); cv.addEventListener('webglcontextrestored', () => { fb = ft = mt = mb = b0 = null; setup(); size(); });
}
const GWt = MW * D, GHt = MH * D; let more = {};
// 渡口、郵站的地面比較慢，玩家還沒走到的時候分小段先畫好；已經在那裡就一次畫完
function upload(x0, x1) { const x = x0 * D | 0, w = (x1 * D | 0) - x; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, GWt); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x); for (const [t, a] of [[gt, floor], [hT, tall]]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, 0, w, GHt, gl.RED, gl.UNSIGNED_BYTE, a); } gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); dn = -1; pk = ''; }
export function floorMore(z) { const t = performance.now(); for (const k of z === 3 ? [3, 2] : [2, 3]) { const g = more[k]; if (!g) continue; let d; do d = g.next(); while (!d.done && (k === z || performance.now() - t < 5)); if (!d.done) return; more[k] = null; upload(...(k === 2 ? [M.FERRY, M.POST] : [M.POST, MW])); } }
let pk = ''; export function plank(made) { const k = `${+!!made.winch}${+!!made.way3}`; if (more[3] || pk === k) return; pk = k; gl.bindTexture(gl.TEXTURE_2D, gt); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); for (const s of planks) gl.texSubImage2D(gl.TEXTURE_2D, 0, s.x, s.y, s.w, s.h, gl.RED, gl.UNSIGNED_BYTE, s.a[+!!made[s.k]]); }
let dn = -1; export function bridge(down) { const s = strips[+!!down]; if (more[2] || !s || dn === +!!down) return; dn = +!!down; gl.bindTexture(gl.TEXTURE_2D, gt); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, s.x, s.y, s.w, s.h, gl.RED, gl.UNSIGNED_BYTE, s.a); }
function setup() {
  gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl2');
  P1 = prog(V1, F1, 'a'); PT = prog(V1, FT, 't'); PG = prog(V1, FG, 'g'); PM = prog(V2, FM, 'm'); P2 = prog(V2, F2, 'z'); PE = prog(V2, FE, 'e'); PB = prog(V2, FB, 'b');
  at = tex(AW, AH, gl.R8, atlas); gt = tex(GWt, GHt, gl.R8, floor); hT = tex(GWt, GHt, gl.R8, tall); const p = new Uint8Array(256 * 3 * 4); rgb.forEach((r, i) => p.set(r, i * 1024)); pt = tex(256, 3, gl.RGBA8, p, gl.RGBA);
  B = gl.createVertexArray(); gl.bindVertexArray(B); buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 2, gl.FLOAT, false, 24, i * 8); }
  qb = gl.createVertexArray(); gl.bindVertexArray(qb); const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
}
const SUB = { 1: 1, 2: 2, 3: 3, 4: 2, 5: 5, 6: 3, 8: 4 }; let tw = 0, th = 0; // 一格圖再分幾份：捲動和人物可以停在中間
const target = (w, h) => { const t = tex(w, h, gl.RGBA8, null, gl.RGBA), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return [t, f]; };
export function size() {
  if (!gl) return;
  const d = Math.min(view.cap, devicePixelRatio || 1), W = Math.round(cv.clientWidth * d), H = Math.round(cv.clientHeight * d); if (!W || !H) return; cv.width = W; cv.height = H; const s = Math.max(1, Math.floor(Math.min(W / 176, H / 236) / D)); view.s = s; view.k = SUB[s] || s; view.w = W / s / D; view.h = H / s / D; tw = Math.ceil(W / s) + 1; th = Math.ceil(H / s) + 1;
  if (ft) { gl.deleteTexture(ft); gl.deleteFramebuffer(fb); gl.deleteTexture(mt); gl.deleteFramebuffer(mb); } [ft, fb] = target(tw * view.k, th * view.k); [mt, mb] = target(tw + 1, th + 1); if (b0) { gl.deleteTexture(b0); gl.deleteFramebuffer(b0f); gl.deleteTexture(b1); gl.deleteFramebuffer(b1f); } [b0, b0f] = target(tw + 1 >> 1, th + 1 >> 1); [b1, b1f] = target(tw + 1 >> 1, th + 1 >> 1); for (const t of [b0, b1]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
}
let cx = 0, cy = 0, VH = 0, Q = 3;
const sn = v => Math.round(v * Q) / Q, st = v => Math.round(v * D) / D; // 會動的停在半格上，不會動的對齊格子
function quad(x, y, w, h, u0, v0, u1, v1, s, o) { if (n + 36 > data.length) return; x -= cx; y -= cy; const a = VH - y, b = a - h, d = data; let i = n; d[i] = x; d[i + 1] = a; d[i + 2] = u0; d[i + 3] = v0; d[i + 6] = x + w; d[i + 7] = a; d[i + 8] = u1; d[i + 9] = v0; d[i + 12] = x; d[i + 13] = b; d[i + 14] = u0; d[i + 15] = v1; d[i + 18] = x; d[i + 19] = b; d[i + 20] = u0; d[i + 21] = v1; d[i + 24] = x + w; d[i + 25] = a; d[i + 26] = u1; d[i + 27] = v0; d[i + 30] = x + w; d[i + 31] = b; d[i + 32] = u1; d[i + 33] = v1; for (let k = 4; k < 36; k += 6) { d[i + k] = s; d[i + k + 1] = o; } n += 36; }
function flush(t) { if (!n) return; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n)); gl.drawArrays(gl.TRIANGLES, 0, n / 6); n = 0; }
// ---------- 每一格收集要畫的東西。物件重複使用，不讓瀏覽器一直清垃圾 ----------
const POOL = [], TOP = [], LI = [], SH = [], TE = [], LA = new Float32Array(96), NB = 2400, HD = new Int32Array(NB), TL = new Int32Array(NB), NX = new Int32Array(9000); let N = 0, NT = 0;
const ent = (A, i) => A[i] || (A[i] = { q: null, i: 0, x: 0, y: 0, z: 0, f: 0, s: 0, c: 0, w: 0, h: 0, r: 0 });
function put0(e, k, x, y, o, r) { e.q = typeof k === 'string' ? F[k] : k; e.i = 0; e.x = x; e.y = y; e.r = r; if (o) { e.z = o.z || 0; e.f = o.f ? 1 : 0; e.s = o.s || 0; e.c = o.c || 0; } else e.z = e.f = e.s = e.c = 0; return e; }
const order = (y, dy) => { let b = (y + dy - cy + 130) * 2.5 | 0; b = b < 0 ? 0 : b >= NB ? NB - 1 : b; const i = N++; NX[i] = -1; if (HD[b] < 0) HD[b] = i; else NX[TL[b]] = i; TL[b] = i; };
export const spr = (k, x, y, o) => { if (N >= 8990) return; put0(ent(POOL, N), k, x, y, o, 0); order(y, o && o.dy || 0); }; // 會動的
export const put = (k, x, y, o) => { if (N >= 8990) return; put0(ent(POOL, N), k, x, y, o, 1); order(y, o && o.dy || 0); }; // 不會動的
export const top = (k, x, y, o) => { put0(ent(TOP, NT++), k, x, y, o, 0); };
export const shadow = (x, y, w = 14, h) => SH.push(x, y, w, h || Math.max(4, w * .45)); export const light = (x, y, r, k = 1) => LI.push(x, y, r, k);
// 會擋光的東西：火光照過來，影子往另一邊倒；天亮以後全部往同一邊
const CA = []; let NC = 0; export const cast = (k, x, y, f = 0, sun = 0) => { const e = CA[NC] || (CA[NC] = {}); NC++; e.q = typeof k === 'string' ? F[k] : k; e.x = x; e.y = y; e.f = f; e.sun = sun; };
function lean(c, ux, uy, k, s) { // 把整張圖的剪影放倒在地上，腳底不動
  if (n + 36 > data.length) return; const q = c.q, a0 = (c.f ? q[4] - q[2] : -q[4]) / D, a1 = a0 + q[2] / D, b0 = q[5] / D * k, b1 = (q[5] - q[3]) / D * k, x = c.x - cx, y = c.y - cy - 1, px = -uy, py = ux, sg = px < 0 ? -1 : 1, d = data, P = [[a0, b0, 0, 0], [a1, b0, 1, 0], [a0, b1, 0, 1], [a0, b1, 0, 1], [a1, b0, 1, 0], [a1, b1, 1, 1]];
  for (const [a, b, u, v] of P) { const A = a * sg; d[n] = x + px * A + ux * b; d[n + 1] = VH - (y + (py * A + uy * b) * .8); d[n + 2] = q[0] + (c.f ? 1 - u : u) * q[2]; d[n + 3] = q[1] + v * q[3]; d[n + 4] = s / 255; d[n + 5] = 0; n += 6; } }
function casts() { for (let i = 0; i < NC; i++) { const c = CA[i]; const h = c.q[3] / D; if (c.sun) { lean(c, .86, .5, h < 34 ? 1.25 : .8, 92); continue; } if (c.q[2] > 84) continue; for (let j = 0; j < LI.length; j += 4) { const dx = c.x - LI[j], dy = (c.y - LI[j + 1]) * 1.25, r = LI[j + 2], d = Math.hypot(dx, dy); if (d < 9 || d > r) continue; const m = 1 - d / r; lean(c, dx / d, dy / d, Math.min(1.1, .35 + d / 62) * Math.min(1, 42 / h), 66 + Math.min(1, m * 3) * 34); } } }
const box = (x, y, w, h, i, c) => { const e = ent(TOP, NT++); e.q = null; e.i = i; e.x = x; e.y = y; e.z = 0; e.w = w; e.h = h; e.c = c; e.s = 0; };
export const dot = (x, y, i, s = 1, z = 0, c = 0) => { const w = (s + 1) / D; box(x - w / 2, y - z - w / 2, w, w, i, c); };
// 貼在地上的一條橫線（雲、影子用）
export const strip = (x, y, w, i) => { if (N >= 8990) return; const e = ent(POOL, N); e.q = null; e.i = i; e.x = x; e.y = y; e.z = 0; e.w = w; e.h = 2 / D; e.c = 0; e.s = 0; e.f = 0; order(y, -60); };
export const bar = (x, y, w, k) => { const e = 1 / D; box(x - e, y - e, w + 2 * e, 2 + 2 * e, I('ink', 0), 1); box(x, y, w, 2, I('ink', 2), 1); if (k > 0) box(x, y, Math.max(e, w * k), 2, I('fire', 2), 0); };
const on = (x, y, m = 60) => x > cx - m && x < cx + view.w + m && y > cy - m && y < cy + view.h + m; export const seen = on;
// 預警：邊緣和填滿的部分分開
export function tele(t) { const a = Math.min(1, t.a || 0), R = (t.t === 'l' ? t.len : t.r) + 3; if (!on(t.x, t.y, R)) return; TE.push({ R, A: [t.x, t.y, t.t === 'l' ? t.len : t.r, a], B: t.t === 'c' ? [0, 0, 0, 0] : t.t === 'l' ? [1, t.ux, t.uy, t.w] : [2, t.ang, 0, t.w], C: [200, 160] }); }
export const ring = (x, y, r, w, s = 120, sq = .87) => { TE.push({ R: r + 2, A: [x, y, r, w], B: [3, sq, 0, 0], C: [s, s] }); };
export function begin() {
  N = NT = NC = 0; LI.length = SH.length = TE.length = 0; HD.fill(-1); const v = view; Q = D * v.k; VH = th / D; const sh = v.shake; cx = v.x - v.w / 2 + (Math.random() - .5) * sh; cy = v.y - v.h * .5 + (Math.random() - .5) * sh;
  const lim = M.zone(v.x) === 3 ? [M.POST + 2, MW - 2] : M.zone(v.x) === 2 ? [M.FERRY + 8, M.POST - 6] : M.zone(v.x) ? [M.CELLAR, M.FERRY - 16] : [0, M.CELLAR - 24]; if (v.w < lim[1] - lim[0]) cx = Math.max(lim[0], Math.min(lim[1] - v.w, cx)); else cx = (lim[0] + lim[1] - v.w) / 2; cy = Math.max(0, Math.min(MH - v.h, cy)); cx = sn(cx); cy = sn(cy); v.cx = cx; v.cy = cy;
}
function emit(s) { if (!s.q) { if (s.i) { const x = F.pal[0] + s.i + .5, y = F.pal[1] + .5; quad(sn(s.x), sn(s.y), s.w, s.h, x, y, x, y, s.s / 255, s.c); } return; } const q = s.q, x = (s.r ? st(s.x) : sn(s.x)) - Math.round(s.f ? q[2] - q[4] : q[4]) / D, y = (s.r ? st(s.y - s.z) : sn(s.y - s.z)) - Math.round(q[5]) / D; quad(x, y, q[2] / D, q[3] / D, s.f ? q[0] + q[2] : q[0], q[1], s.f ? q[0] : q[0] + q[2], q[1] + q[3], s.s / 255, s.c); }
export function end(me) {
  const v = view, c = M.zone(v.x) === 1 ? 1 : 0; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, tw * v.k, th * v.k); gl.useProgram(P1); gl.uniform2f(U.a.v, tw / D, VH); gl.uniform1i(U.a.a, 0); gl.bindVertexArray(B); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.clearColor(I('soot', 0) / 255, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); n = 0;
  gl.useProgram(PG); gl.uniform2f(U.g.v, tw / D, VH); gl.uniform1i(U.g.a, 0); gl.uniform1i(U.g.g, 1); gl.uniform1f(U.g.time, v.t); gl.uniform3f(U.g.me, me.x * D, me.y * D, 13); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, hT); quad(0, 0, MW, MH, 0, 0, GWt, GHt, 0, .2); flush(gt); gl.useProgram(P1); gl.colorMask(false, true, false, false); { const q = F.shadow; for (let i = 0; i < SH.length; i += 4) { const w = SH[i + 2], h = SH[i + 3]; quad(sn(SH[i] - w / 2), sn(SH[i + 1] - h / 2), w, h, q[0], q[1], q[0] + q[2], q[1] + q[3], 90 / 255, 0); } } casts(); flush(at);
  if (TE.length) { gl.useProgram(PT); gl.uniform2f(U.t.v, tw / D, VH); for (const t of TE) { const x = t.A[0] - t.R, y = t.A[1] - t.R, w = t.R * 2; gl.uniform4fv(U.t.A, t.A); gl.uniform4fv(U.t.B, t.B); gl.uniform3f(U.t.C, t.C[0], t.C[1], 0); quad(x, y, w, w, x, y, x + w, y + w, 0, 0); flush(at); } gl.useProgram(P1); } gl.colorMask(true, true, true, true);
  for (let b = 0; b < NB; b++) for (let i = HD[b]; i >= 0; i = NX[i]) { const s = POOL[i]; if (on(s.x, s.y, 110)) emit(s); } for (let i = 0; i < NT; i++) if (on(TOP[i].x, TOP[i].y)) emit(TOP[i]); flush(at);
  const ox = cx * D, oy = cy * D, mx = Math.floor(ox + .001), my = Math.floor(oy + .001), k = Math.min(24, LI.length / 4); for (let i = 0; i < k * 4; i++) LA[i] = LI[i];
  gl.bindVertexArray(qb); gl.bindFramebuffer(gl.FRAMEBUFFER, mb); gl.viewport(0, 0, tw + 1, th + 1); gl.useProgram(PM); const m = U.m; gl.uniform2f(m.mo, mx, my); gl.uniform2f(m.me, me.x, me.y); gl.uniform1i(m.nL, k); gl.uniform4fv(m.L, LA); gl.uniform3f(m.hue, v.hx, v.hy, v.hue); gl.uniform3f(m.bub, v.bx || 0, v.by || 0, v.br || 0); gl.uniform3f(m.sun, v.sx || 0, v.sy || 0, v.sr || 0); gl.uniform1f(m.time, v.t); gl.uniform1f(m.heat, v.heat); if (m.cell) gl.uniform1f(m.cell, c); gl.drawArrays(gl.TRIANGLES, 0, 3);
  { const w = tw + 1 >> 1, h = th + 1 >> 1, e = U.e; gl.viewport(0, 0, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, b0f); gl.useProgram(PE); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pt); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ft); gl.uniform1i(e.a, 0); gl.uniform1i(e.pal, 1); gl.uniform1f(e.sub, v.k); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.useProgram(PB); gl.uniform1i(U.b.a, 0); for (const [f, t, x, y] of [[b1f, b0, 1, 0], [b0f, b1, 0, 1]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform2f(U.b.d, x, y); gl.drawArrays(gl.TRIANGLES, 0, 3); } }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(P2); const z = U.z; [ft, pt, mt, b0].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); gl.uniform1i(z.a, 0); gl.uniform1i(z.pal, 1); gl.uniform1i(z.m, 2); gl.uniform1i(z.bl, 3); gl.uniform2f(z.cam, ox, oy); gl.uniform2f(z.mo, mx, my); gl.uniform2f(z.bs, tw * v.k, th * v.k); gl.uniform2f(z.ss, cv.width, cv.height); gl.uniform1f(z.fade, v.fade); gl.uniform1f(z.sun, v.sun); gl.uniform1f(z.cell, c); gl.uniform1f(z.scale, v.s); gl.uniform1f(z.sub, v.k); gl.uniform1f(z.flash, v.flash); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
// 把地面縮小畫到一般的畫布上（地圖用）
export function floorTo(g, x0, y0, w, h, k, row) { const d = g.createImageData(w, h), R = rgb[row]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, X = (x0 + x * k) * D | 0, Y = (y0 + y * k) * D | 0; for (let c = 0; c < 3; c++) d.data[o + c] = (R[floor[Y * GWt + X] * 4 + c] + R[floor[(Y + 1) * GWt + X + 1] * 4 + c]) / 2; d.data[o + 3] = 255; } g.putImageData(d, 0, 0); }
// 介面用的小圖：把圖集裡的一張畫成一般的畫布
export function icon(k, z = 3, row = 2) { const q = F[k], c = document.createElement('canvas'); c.width = q[2]; c.height = q[3]; const g = c.getContext('2d'), d = g.createImageData(q[2], q[3]); for (let y = 0; y < q[3]; y++) for (let x = 0; x < q[2]; x++) { const i = atlas[(q[1] + y) * AW + q[0] + x], o = (y * q[2] + x) * 4; if (i) { d.data.set(rgb[row].subarray(i * 4, i * 4 + 3), o); d.data[o + 3] = 255; } } g.putImageData(d, 0, 0); c.style.width = q[2] * z + 'px'; c.style.height = q[3] * z + 'px'; return c; }
export const cols = (r, t) => { const i = I(r, t) * 4; return `rgb(${rgb[2][i]},${rgb[2][i + 1]},${rgb[2][i + 2]})`; };
export const screen = (x, y) => [(x - cx) * D * view.s / cv.width * cv.clientWidth, (y - cy) * D * view.s / cv.height * cv.clientHeight];
