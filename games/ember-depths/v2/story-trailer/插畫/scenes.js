// 《第四十七個》預告片的剪紙插畫。draw(幕, 秒) 畫出那一刻；D 是每一幕的長度。動作只看時間，可以倒帶、逐格輸出
// 幕：village choose down room empty deep wall gate book title。畫布 id 必須是 k，1920x1080
const W=1920,H=1080,K=document.getElementById('k'),X=K.getContext('2d'),TAU=6.2832;
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
let sd=7;const rnd=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};const seed=n=>{sd=n*7919+13;for(let i=0;i<5;i++)rnd()};
const cl=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ss=(a,b,x)=>{x=cl((x-a)/(b-a));return x*x*(3-2*x)},mix=(a,b,k)=>a+(b-a)*k;
const F='"Noto Serif TC"';
// 紙紋
const GR=cv(512,512);{const g=GR.getContext('2d'),d=g.createImageData(512,512);seed(3);for(let i=0;i<d.data.length;i+=4){const v=rnd()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=26}g.putImageData(d,0,0);g.globalAlpha=.05;for(let i=0;i<500;i++){g.strokeStyle=rnd()<.5?'#fff':'#000';g.beginPath();const x=rnd()*512,y=rnd()*512,a=rnd()*7;g.moveTo(x,y);g.lineTo(x+Math.cos(a)*22,y+Math.sin(a)*22);g.stroke()}}
const poly=(c,p)=>{c.beginPath();p.forEach((q,i)=>i?c.lineTo(q[0],q[1]):c.moveTo(q[0],q[1]));c.closePath()};
// 一張紙：投影＋紙紋＋亮邊
function paper(c,path,fill,{sh=26,sy=-8,edge=.1,grain=.5,sa=.5}={}){c.save();c.shadowColor=`rgba(3,6,20,${sa})`;c.shadowBlur=sh;c.shadowOffsetY=sy;path(c);c.fillStyle=fill;c.fill('evenodd');c.restore();c.save();path(c);c.clip('evenodd');c.globalAlpha=grain;c.globalCompositeOperation='overlay';c.fillStyle=c.createPattern(GR,'repeat');c.fillRect(-400,-3000,4000,8000);c.globalCompositeOperation='source-over';c.globalAlpha=1;if(edge){path(c);c.strokeStyle=`rgba(255,255,255,${edge})`;c.lineWidth=4;c.stroke()}c.restore()}
const lin=(c,y0,y1,...s)=>{const g=c.createLinearGradient(0,y0,0,y1);s.forEach((q,i)=>g.addColorStop(i/(s.length-1),q));return g};
function glow(c,x,y,r,col,a=1,mode='screen'){c.save();c.globalCompositeOperation=mode;c.globalAlpha=cl(a);const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${col},1)`);g.addColorStop(.25,`rgba(${col},.55)`);g.addColorStop(.6,`rgba(${col},.14)`);g.addColorStop(1,`rgba(${col},0)`);c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()}
const FI='255,138,48',GO='255,206,120',BL='120,170,255';
const flick=t=>1+.07*Math.sin(t*11)+.05*Math.sin(t*17.3+1)+.04*Math.sin(t*27);
const layer=(w,h,f)=>{const c=cv(w,h),x=c.getContext('2d');f(x);return c};
const memo={};const L=(n,w,h,f)=>memo[n]??=layer(w,h,f);
// 山、樹、屋
const ridge=(s,y,amp,w,step=70)=>{seed(s);const p=[[0,3000]];for(let x=-0;x<=w+step;x+=step)p.push([x,y+Math.sin(x*.0021+s)*amp+(rnd()-.5)*amp*.5]);p.push([w+step,3000]);return c=>{c.beginPath();c.moveTo(p[0][0],p[0][1]);c.lineTo(p[1][0],p[1][1]);for(let i=1;i<p.length-2;i++){const a=p[i],b=p[i+1];c.quadraticCurveTo(a[0],a[1],(a[0]+b[0])/2,(a[1]+b[1])/2)}c.lineTo(w+step,p[p.length-2][1]);c.lineTo(w+step,3000);c.closePath()}};
const pine=(x,y,h)=>c=>{c.beginPath();c.moveTo(x,y-h);for(let i=1;i<=4;i++){const yy=y-h+h*.23*i,w=h*.085*i;c.lineTo(x+w,yy);c.lineTo(x+w*.5,yy-h*.012)}c.lineTo(x+h*.03,y-h*.08);c.lineTo(x+h*.03,y+20);c.lineTo(x-h*.03,y+20);c.lineTo(x-h*.03,y-h*.08);for(let i=4;i>=1;i--){const yy=y-h+h*.23*i,w=h*.085*i;c.lineTo(x-w*.5,yy-h*.012);c.lineTo(x-w,yy)}c.closePath()};
function house(c,x,y,s,{wall='#1a2850',roof='#dfe9f7',win=1,ch=1,o}={}){c.save();c.translate(x,y);c.scale(s,s);if(ch)paper(c,c=>poly(c,[[34,-190],[62,-190],[62,-110],[34,-110]]),wall);paper(c,c=>poly(c,[[-80,-92],[0,-168],[80,-92],[80,20],[-80,20]]),wall,{sh:18});
 paper(c,c=>{c.beginPath();c.moveTo(-108,-78);c.quadraticCurveTo(-50,-122,0,-186);c.quadraticCurveTo(50,-122,108,-78);c.quadraticCurveTo(100,-62,84,-74);c.quadraticCurveTo(44,-104,0,-150);c.quadraticCurveTo(-44,-104,-84,-74);c.quadraticCurveTo(-100,-62,-108,-78);c.closePath()},roof,{sh:10,sy:6});if(ch)paper(c,c=>{c.beginPath();c.ellipse(48,-192,20,9,0,0,TAU);},roof,{sh:4,sy:2});
 if(win){for(const [a,b,w,h] of o||[[-50,-62,34,40],[16,-62,34,40]]){c.fillStyle=lin(c,b,b+h,'#ffe2a0','#ff9d3f');c.fillRect(a,b,w,h);c.fillStyle=wall;c.fillRect(a+w/2-2,b,4,h);c.fillRect(a,b+h/2-2,w,4);glow(c,a+w/2,b+h/2,90,FI,.55)}}c.restore()}
// 人：高 100、腳在 0,0、面向右。col=剪影色；ex=1 畫有顏色的配件
const cloak=(c,w,hem,sh=-70)=>{c.beginPath();c.moveTo(-w*.55,sh);c.quadraticCurveTo(0,sh-9,w*.55,sh);c.quadraticCurveTo(w*.8,sh+26,hem,0);c.quadraticCurveTo(0,5,-hem,0);c.quadraticCurveTo(-w*.8,sh+26,-w*.55,sh);c.closePath();c.fill()};
const disc=(c,x,y,r,q=r,a=0)=>{c.beginPath();c.ellipse(x,y,r,q,a,0,TAU);c.fill()},bar=(c,x,y,x2,y2,w)=>{c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke()};
const P={
 hood(c){cloak(c,20,21);c.beginPath();c.moveTo(-13,-68);c.quadraticCurveTo(-18,-94,-4,-101);c.quadraticCurveTo(13,-99,13,-82);c.lineTo(9,-66);c.closePath();c.fill()},
 hat(c){cloak(c,24,20);disc(c,1,-83,10,11);disc(c,1,-90,18,3.5);c.fillRect(-9,-103,20,13)},
 old(c){c.save();c.rotate(.1);cloak(c,22,22,-62);disc(c,4,-75,10,11);disc(c,-5,-83,6);c.restore();bar(c,24,-40,26,0,2.6);bar(c,8,-48,24,-40,5)},
 kid(c){c.save();c.scale(.62,.62);cloak(c,20,20);disc(c,1,-85,14);c.beginPath();c.moveTo(-14,-86);c.quadraticCurveTo(0,-112,15,-86);c.fill();disc(c,0,-106,4);c.restore()},
 mira(c,e){cloak(c,18,20,-64);disc(c,0,-79,13,13.5);c.beginPath();c.moveTo(-14,-80);c.quadraticCurveTo(-15,-97,1,-96);c.quadraticCurveTo(15,-95,14,-82);c.lineTo(6,-86);c.quadraticCurveTo(-4,-82,-6,-66);c.lineTo(-15,-62);c.closePath();c.fill();bar(c,-13,-72,-18,-56,5);disc(c,-18.5,-53,3.4);bar(c,6,-56,20,-46,5);
  if(e){c.fillStyle=e.red||'#d8432e';c.beginPath();c.moveTo(-12,-69);c.quadraticCurveTo(0,-61,12,-68);c.lineTo(11,-61);c.quadraticCurveTo(0,-54,-12,-61);c.closePath();c.fill();const w=e.w||0;c.beginPath();c.moveTo(-10,-66);c.quadraticCurveTo(-24,-66+w*3,-36,-60+w*6);c.lineTo(-35,-52+w*6);c.quadraticCurveTo(-22,-58+w*3,-9,-59);c.closePath();c.fill()}},
 glen(c,e,arm=0){c.beginPath();c.moveTo(-23,-74);c.quadraticCurveTo(0,-88,22,-74);c.quadraticCurveTo(26,-50,18,-34);c.lineTo(20,-12);c.lineTo(17,0);c.lineTo(4,0);c.lineTo(1,-22);c.lineTo(-4,0);c.lineTo(-18,0);c.lineTo(-19,-34);c.quadraticCurveTo(-28,-56,-23,-74);c.fill();disc(c,3,-89,11,12);c.beginPath();c.moveTo(-4,-88);c.lineTo(16,-88);c.quadraticCurveTo(18,-72,8,-66);c.quadraticCurveTo(-4,-70,-4,-88);c.fill();bar(c,-15,-68,14,-46,9);bar(c,14,-46,26,-44,7);
  c.save();c.translate(16,-70);c.rotate(mix(-2.2,.42,arm));bar(c,0,0,19,3,10);c.translate(19,3);c.rotate(mix(-.35,.12,arm));bar(c,0,0,20,0,7.5);c.save();c.translate(20,0);c.rotate(-.12);bar(c,-4,0,24,0,3.4);c.fillRect(19,-9,11,18);c.restore();c.restore()},
 anvil(c){poly(c,[[-24,-34],[22,-34],[40,-30],[22,-22],[10,-18],[9,-9],[16,0],[-16,0],[-9,-9],[-10,-18],[-24,-22]]);c.fill()},
 mona(c){cloak(c,24,20);disc(c,0,-84,11,12);disc(c,-9,-91,7);c.beginPath();c.moveTo(-12,-94);c.quadraticCurveTo(-27,-88,-21,-66);c.quadraticCurveTo(-15,-74,-8,-82);c.fill();disc(c,16,-42,17,19)},
 fia(c){cloak(c,18,18);c.beginPath();c.moveTo(-12,-68);c.quadraticCurveTo(-16,-92,0,-98);c.quadraticCurveTo(15,-92,11,-68);c.fill();c.lineWidth=3;c.beginPath();c.arc(14,-52,42,Math.PI-1.05,Math.PI+1.05);c.stroke();c.lineWidth=1;bar(c,-9,-84,-9,-20,1)},
 al(c){c.save();c.scale(.82,.82);cloak(c,20,24);disc(c,0,-80,11);disc(c,0,-88,27,5.5);c.beginPath();c.moveTo(-15,-88);c.quadraticCurveTo(-6,-110,-14,-130);c.quadraticCurveTo(12,-118,15,-88);c.fill();bar(c,20,-88,22,0,3);c.restore()},
 rock(c){cloak(c,26,21);disc(c,2,-84,11,12);disc(c,-7,-95,4.5);disc(c,11,-95,4.5);c.beginPath();c.moveTo(-10,-78);c.quadraticCurveTo(-36,-80,-34,-48);c.quadraticCurveTo(-32,-28,-12,-34);c.fill();bar(c,-27,-74,-38,-98,8);bar(c,-17,-74,-26,-104,8)}
};
// 有輪廓光的人：lx,ly＝光從哪邊來（像素偏移）
function man(c,k,x,y,h,{f=1,col='#0b1230',rim=GO,ra=1,lx=0,ly=0,ex,arm,lean=0}={}){const s=h/100;const go=(cc,dx,dy)=>{c.save();c.translate(x+dx,y+dy);c.rotate(lean);c.scale(s*f,s);c.fillStyle=c.strokeStyle=cc;P[k](c,null,arm);c.restore()};if(lx||ly)go(`rgba(${rim},${ra})`,lx,ly);go(col,0,0);if(ex){c.save();c.translate(x,y);c.rotate(lean);c.scale(s*f,s);c.fillStyle=c.strokeStyle=col;P[k](c,ex,arm);c.restore()}}
function lamp(c,x,y,s,a=1,t=0){c.save();c.translate(x,y);c.rotate(Math.sin(t*2.4)*.12);c.scale(s,s);c.strokeStyle='#140d14';c.lineWidth=2;c.beginPath();c.arc(0,4,6,Math.PI,0);c.stroke();c.fillStyle='#140d14';c.fillRect(-8,4,16,4);c.fillRect(-8,26,16,4);c.fillStyle=a>.05?`rgba(255,${190+a*40|0},120,${a})`:'#0a0d1c';c.fillRect(-6,8,12,18);c.fillStyle='#140d14';c.fillRect(-1,8,2,18);c.restore();if(a>.02){glow(c,x,y+17*s,170*s,FI,.55*a*flick(t));glow(c,x,y+17*s,46*s,GO,.95*a)}}
// 雪、火星
function snow(c,t,n,s,{v=70,r=3,a=.8,wind=26}={}){seed(s);c.fillStyle='#eef4ff';for(let i=0;i<n;i++){const z=.4+rnd()*.9,x=rnd()*2200,y=rnd()*1300,p=rnd()*6;const yy=(y+t*v*z)%1160-40,xx=((x-t*wind*z+Math.sin(t*.8+p)*22)%2000+2000)%2000-40;c.globalAlpha=a*(.35+.6*z);c.beginPath();c.arc(xx,yy,r*z,0,TAU);c.fill()}c.globalAlpha=1}
function sparks(c,t,n,s,x,y,w,h,{v=130,r=3}={}){seed(s);c.save();c.globalCompositeOperation='lighter';for(let i=0;i<n;i++){const z=.4+rnd(),x0=rnd(),p=rnd(),q=rnd()*6,k=(p+t*v*z/h)%1;c.globalAlpha=Math.sin(k*3.14)*.85;c.fillStyle=k<.4?'#ffd890':'#ff8a3a';c.beginPath();c.arc(x+(x0-.5)*w*(1-.3*k)+Math.sin(t*1.7+q)*18*k,y-k*h,r*z*(1-.5*k),0,TAU);c.fill()}c.restore()}
// 敲下去的火花
function hit(c,x,y,dt,s=1){if(dt<0||dt>.75)return;glow(c,x,y,230*s,GO,.95*Math.exp(-dt*9));seed(41);c.save();c.globalCompositeOperation='lighter';c.lineCap='round';for(let i=0;i<34;i++){const a=-Math.PI*(.04+.92*rnd()),v=(180+rnd()*520)*s,k=dt,px=x+Math.cos(a)*v*k,py=y+Math.sin(a)*v*k+620*s*k*k,qx=x+Math.cos(a)*v*Math.max(0,k-.035),qy=y+Math.sin(a)*v*Math.max(0,k-.035)+620*s*Math.max(0,k-.035)**2;c.globalAlpha=cl(1-dt/.72);c.strokeStyle=i%3?'#ffb04a':'#fff0c0';c.lineWidth=(1.5+rnd()*2.6)*s;c.beginPath();c.moveTo(qx,qy);c.lineTo(px,py);c.stroke()}c.restore()}
// 揮鎚：hits 陣列，回傳 0(舉起)～1(落下)
const swing=(t,h)=>{let n=h.find(q=>q>=t-.001),p=[...h].reverse().find(q=>q<t);const d=n===undefined?9:n-t,u=p===undefined?9:t-p;if(d<.13)return 1-(d/.13)**2;if(u<.1)return 1;if(u<.55)return 1-ss(.1,.5,u);return 0};
const last=(t,h)=>t-([...h].reverse().find(q=>q<=t)??-9);
// 字
function txt(s,x,y,z,a,{al='center',col='#f3e8d2',w=700,sp=.08,bl=18,c=X}={}){if(a<=0)return;c.save();c.globalAlpha=cl(a);c.font=`${w} ${z}px ${F}`;c.letterSpacing=z*sp+'px';c.textAlign=al;c.textBaseline='middle';c.shadowColor='rgba(2,4,14,.9)';c.shadowBlur=bl;c.fillStyle=col;const ox=al=='center'?z*sp/2:0;c.fillText(s,x+ox,y);c.shadowBlur=bl*2;c.fillText(s,x+ox,y);c.restore()}
const fio=(t,a,b,i=.7,o=.4)=>ss(a,a+i,t)*(1-ss(b-o,b,t));
function vig(c,a=.75){const g=L('vig',W,H,x=>{const q=x.createRadialGradient(W/2,H/2,H*.42,W/2,H/2,H*1.08);q.addColorStop(0,'rgba(3,5,16,0)');q.addColorStop(1,'rgba(3,5,16,1)');x.fillStyle=q;x.fillRect(0,0,W,H)});c.globalAlpha=a;c.drawImage(g,0,0);c.globalAlpha=1}
const put=(l,z,px,py,dx=0,dy=0)=>{X.save();X.translate(px+dx,py+dy);X.scale(z,z);X.translate(-px,-py);X.drawImage(l,-140,-80);X.restore()}; // 圖層都是 2200x1240，左上留 140,80
const BIG=[2200,1240];const O=(n,f)=>L(n,...BIG,c=>{c.translate(140,80);f(c)});
const sky=(c,...s)=>{c.fillStyle=lin(c,-80,1000,...s);c.fillRect(-140,-80,2200,1240)};
// 石井（側面）
function well(c,x,y,s){c.save();c.translate(x,y);c.scale(s,s);for(const q of[-1,1])paper(c,c=>poly(c,[[q*92-8,-250],[q*92+8,-250],[q*92+8,-60],[q*92-8,-60]]),'#2a1c22',{sh:8});paper(c,c=>{c.beginPath();c.moveTo(-140,-226);c.quadraticCurveTo(-60,-262,0,-318);c.quadraticCurveTo(60,-262,140,-226);c.quadraticCurveTo(132,-208,112,-222);c.quadraticCurveTo(50,-252,0,-284);c.quadraticCurveTo(-50,-252,-112,-222);c.quadraticCurveTo(-132,-208,-140,-226);c.closePath()},'#dfe9f7',{sh:12,sy:6});
 paper(c,c=>{c.beginPath();c.moveTo(-118,-76);c.lineTo(118,-76);c.lineTo(108,14);c.quadraticCurveTo(0,30,-108,14);c.closePath()},'#1d2442');c.save();poly(c,[[-117,-76],[117,-76],[107,16],[-107,16]]);c.clip();seed(5);c.strokeStyle='rgba(8,10,28,.75)';c.lineWidth=3;for(let r=0;r<3;r++)for(let i=0;i<6;i++){c.strokeRect(-114+i*40+(r%2)*-18,-74+r*30,40,30)}c.restore();paper(c,c=>{c.beginPath();c.ellipse(0,-78,126,15,0,0,TAU)},'#e4edf9',{sh:8,sy:4});c.fillStyle='#ffb45a';c.beginPath();c.ellipse(0,-79,98,9,0,0,TAU);c.fill();c.restore()}
const beam=(c,x,y,w0,w1,h,a)=>{c.save();c.globalCompositeOperation='screen';for(let i=0;i<4;i++){const k=1-i*.2;const g=c.createLinearGradient(0,y,0,y-h);g.addColorStop(0,`rgba(${GO},${a*.3})`);g.addColorStop(.35,`rgba(${FI},${a*.14})`);g.addColorStop(1,`rgba(${FI},0)`);c.fillStyle=g;poly(c,[[x-w0*k,y],[x+w0*k,y],[x+w1*k,y-h],[x-w1*k,y-h]]);c.fill()}c.restore()};
const S={};
// 1 雪村
const farSky=()=>O('sky',c=>{sky(c,'#0a1033','#1c2f66','#4a6a9e','#a9bfd6');seed(9);c.fillStyle='#fff';for(let i=0;i<170;i++){c.globalAlpha=.2+rnd()*.6;disc(c,rnd()*2200-140,rnd()*560-80,.8+rnd()*1.7)}c.globalAlpha=1;glow(c,1490,230,420,'190,215,255',.6);paper(c,c=>{c.beginPath();c.arc(1490,230,92,0,TAU)},'#f2f1e2',{sh:60,sa:0,grain:.7})});
S.village=t=>{const D=5.4,k=ss(0,D,t),wx=960,wy=880;put(farSky(),1+.03*k,wx,wy);
 put(O('m1',c=>{c.translate(-140,0);paper(c,ridge(4,560,90,2400,150),lin(c,460,900,'#7f9cc4','#5b7aac'));paper(c,ridge(8,650,80,2400,120),lin(c,560,950,'#577ab0','#3b5890'))}),1+.05*k,wx,wy);
 put(O('m2',c=>{seed(21);for(let i=0;i<46;i++){const x=rnd()*2300-160,y=772+Math.sin(x*.003)*22;paper(c,pine(x,y,120+rnd()*130),i%2?'#2c4880':'#345290',{sh:12,edge:.12})}c.translate(-140,0);paper(c,ridge(12,760,30,2400),lin(c,730,1000,'#9db8da','#5d7cb0'))}),1+.09*k,wx,wy);
 put(O('m3',c=>{house(c,300,850,.95);house(c,520,820,.72,{wall:'#22346a'});house(c,1330,822,.76,{wall:'#22346a'});house(c,1560,852,1);house(c,1790,836,.84);house(c,80,836,.8,{wall:'#22346a'});c.save();c.translate(-140,0);paper(c,ridge(17,848,16,2400),lin(c,840,1100,'#c3d5ec','#7694c2'));c.restore()}),1+.14*k,wx,wy);
 // 煙
 X.save();for(const [x,y] of[[349,690],[1612,680],[1830,692]])for(let i=0;i<9;i++){const u=((i/9)+t*.09)%1;X.globalAlpha=.2*Math.sin(u*3.14);X.fillStyle='#dfe8f6';disc(X,x+u*90+Math.sin(u*7+x)*14,y-u*230,12+u*36)}X.restore();
 const z=1+.24*k;put(O('m4',c=>{well(c,960,930,1);seed(33);for(const [x,h] of[[-40,430],[90,300],[1880,460],[1740,290]])paper(c,pine(x,1040,h),'#131f48',{sh:22});c.translate(-140,0);paper(c,ridge(23,950,14,2400),lin(c,930,1160,'#dfe9f6','#8ba7cf'))}),z,wx,wy);
 beam(X,wx,wy-10*z,96*z,200*z,620*z,.9*flick(t));glow(X,wx,wy-20,420*z,FI,.6*flick(t));sparks(X,t+3,26,71,wx,wy,170,560);
 snow(X,t,150,51,{r:2.4,v:60});snow(X,t,46,52,{r:6,v:130,a:.55,wind:50});vig(X,.55);
 txt('燈芯村。冬天很長。',780,196,82,fio(t,.35,2.7));txt('村子靠井底下的火活著。',780,196,82,fio(t,2.75,9))};
// 2 選人
S.choose=t=>{const D=5.8,k=ss(0,D,t),wx=960,wy=790;put(farSky(),1.25+.03*k,wx,300,0,-60);
 put(O('c1',c=>{c.translate(-140,0);paper(c,ridge(8,600,60,2400,150),'#3b5890');c.translate(140,0);for(const [x,y,s] of[[150,800,1.5],[470,760,1.1],[1450,760,1.1],[1790,800,1.5]])house(c,x,y,s,{wall:'#1d2d5e'});c.translate(-140,0);paper(c,ridge(17,800,12,2400),lin(c,780,1100,'#a9c0df','#5f7db0'))}),1+.05*k,wx,wy);
 const fl=flick(t);glow(X,wx,wy-40,900,FI,.55*fl);
 // 後排
 const kinds=['hood','hat','old','kid','hood','hat'];
 const row=(y,h,xs,s,col)=>{xs.forEach((x,i)=>{seed(s+i);const q=kinds[(rnd()*6)|0],dir=x<wx?1:-1,b=Math.sin(t*1.1+i*2)*1.5;man(X,q,x,y+b,h*(.9+rnd()*.2),{f:dir,col,rim:FI,ra:.95,lx:dir*4,ly:-2,lean:dir*.03})})};
 row(828,205,[250,360,470,580,690,1235,1345,1450,1560,1670],100,'#1a2754');
 put(O('c2',c=>well(c,960,880,1.35)),1+.07*k,wx,wy);beam(X,wx,wy-20,140,330,760,1.05*fl);sparks(X,t+2,40,77,wx,wy,230,640);
 // 米拉走上前
 const mt=ss(2.6,5.2,t),mx=mix(540,745,mt),st=Math.abs(Math.sin(t*6))*5*(mt>0&&mt<1);man(X,'mira',mx,952-st,250,{col:'#131b40',rim:FI,lx:6,ly:-3,ex:{w:Math.sin(t*3)}});lamp(X,mx+50,952-st-116,1.35,ss(2.4,3.2,t),t);
 row(1070,330,[60,235,400,1320,1500,1690,1860],200,'#090f2a');row(1190,430,[-20,170,1650,1900],310,'#050920');
 snow(X,t,120,53,{r:3,v:70});snow(X,t,30,54,{r:8,v:150,a:.5});vig(X,.7);
 txt('每年冬至，選一個人，下去點火。',880,130,78,fio(t,.3,2.7));txt('今年選的是米拉。',960,130,88,fio(t,2.9,9))};
// 井的剖面（下去／井底／片名共用）
const shaft=(name,col)=>L(name,2200,3400,c=>{c.fillStyle='#02030a';c.fillRect(0,0,2200,3400);seed(61);
 for(let i=0;i<6;i++){const g=150+i*66,cc=['#0b1027','#111a3c','#182450','#213164','#2b3f79','#36508f'][i];const q=[...Array(30)].map(()=>(rnd()-.5)*70);for(const s of[-1,1])paper(c,c=>{c.beginPath();c.moveTo(1100+s*1300,-50);c.lineTo(1100+s*g,-50);for(let y=0;y<30;y++)c.quadraticCurveTo(1100+s*(g+q[y]+(y%2)*26),y*122,1100+s*(g+q[(y+1)%30]*.6),y*122+70);c.lineTo(1100+s*1300,3500);c.closePath()},lin(c,0,3400,cc,col[i]),{sh:44,sy:0,sa:.8,edge:.1})}
 // 石頭裡埋著的東西
 for(let i=0;i<70;i++){const s=rnd()<.5?-1:1,x=1100+s*(380+rnd()*640),y=200+rnd()*3000;c.globalAlpha=.22;c.fillStyle=rnd()<.5?'#000':'#8fa8d8';disc(c,x,y,6+rnd()*24,4+rnd()*12,rnd())}c.globalAlpha=1});
const COOL=['#070a1c','#0b1029','#0f1534','#141c42','#1a2350','#222d60'],HOT=['#1c0a12','#33101a','#4e181c','#6e2620','#93391f','#b8531f'];
// 3 下去
S.down=t=>{const sh=shaft('sh1',HOT),y=mix(40,1500,(t/4)**1.25);X.drawImage(sh,-140,-y);const ly=mix(250,560,ss(0,3,t)),out=1-ss(1.55,2.0,t),sc=mix(1,.62,ss(0,3.4,t));
 X.fillStyle='rgba(2,3,12,.35)';X.fillRect(0,0,W,H);glow(X,960,-60-y*.6,900,BL,.7*(1-ss(0,1.8,t)));
 X.strokeStyle='#05060f';X.lineWidth=5;const sw=Math.sin(t*1.8)*14;X.beginPath();X.moveTo(960,-20);X.lineTo(960+sw,ly);X.stroke();
 glow(X,960+sw+46*sc,ly+130*sc,760*sc,FI,.9*out*flick(t));const pc='#04050f';X.fillStyle=pc;
 X.save();X.translate(960+sw,ly);X.scale(sc,sc);X.strokeStyle=pc;bar(X,0,0,-70,190,4);bar(X,0,0,70,190,4);X.restore();man(X,'mira',960+sw,ly+215*sc,175*sc,{col:pc,rim:GO,ra:out,lx:3,ly:0,ex:{w:-1.6+Math.sin(t*4),red:out>.1?`rgba(216,67,46,${.25+.75*out})`:'#1c0b14'}});paperBucket(960+sw,ly+205*sc,sc,pc);
 lamp(X,960+sw+36*sc,ly+130*sc,1.1*sc,out,t);snow(X,t,40,55,{r:3,v:-420,a:.35*(1-ss(.6,2,t)),wind:0});
 X.fillStyle=`rgba(2,3,10,${.93*ss(1.6,2.3,t)})`;X.fillRect(0,0,W,H);txt('她沒有回來。',960,540,112,fio(t,2.0,9,.6))};
const paperBucket=(x,y,s,col)=>{X.save();X.translate(x,y);X.scale(s,s);X.fillStyle=col;poly(X,[[-78,-22],[78,-22],[62,60],[-62,60]]);X.fill();X.fillStyle='rgba(255,170,90,.14)';X.fillRect(-72,-22,144,5);X.restore()};
// 4、5 房間。warm：門口有人打鐵；cold：空床
const HIT4=[.7,1.9,3.1,4.3,5.5];
function room(t,warm,D){const k=ss(0,D,t),n=warm?'rw':'rc',A=warm?['#2b1c34','#3a2438','#5a3436','#7a4532']:['#0b1330','#101b40','#182852','#22366a'];
 put(O(n+'0',c=>{sky(c,...(warm?['#3a1420','#7c2f1c','#d0641f','#ff9a3c']:['#0d1a44','#24407c','#6d8cba','#c5d5e8']));if(!warm){c.translate(-140,0);paper(c,ridge(8,640,40,2400,150),'#8aa5cc')}}),1+.02*k,1290,560);
 const fl=warm?flick(t):1,h=HIT4,dt=last(t,h);
 if(warm){glow(X,1330,740,520,GO,.6*fl);man(X,'glen',1160,834,350,{col:'#2a0f12',rim:GO,lx:6,ly:-3,arm:swing(t,h)});X.fillStyle='#1c0a0e';X.save();X.translate(1396,832);X.scale(2.1,2.1);X.fillStyle='#1c0a0e';X.fillRect(-15,-26,30,26);X.translate(0,-24);P.anvil(X);X.restore();X.save();X.beginPath();X.rect(1040,200,520,640);X.clip();hit(X,1402,706,dt,.95);X.restore()}
 else{snow(X,t,170,57,{r:3.5,v:95,wind:70});X.save();X.translate(1396,832);X.scale(2.1,2.1);X.fillStyle='#0a1130';X.fillRect(-15,-26,30,26);X.translate(0,-24);P.anvil(X);X.fillStyle='#e8f0fb';X.beginPath();X.moveTo(-24,-34);X.quadraticCurveTo(0,-43,24,-34);X.closePath();X.fill();X.restore()}
 put(O(n+'1',c=>{ // 牆：挖一個門
  paper(c,c=>{c.beginPath();c.rect(-140,-80,2200,1240);c.moveTo(1070,840);c.lineTo(1070,330);c.quadraticCurveTo(1290,190,1510,330);c.lineTo(1510,840);c.closePath()},lin(c,0,1000,A[0],A[1]),{edge:0,sh:60,sy:0,sa:.9});
  c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=4;for(let y=60;y<840;y+=112){c.beginPath();c.moveTo(-140,y);c.lineTo(1050,y);c.moveTo(1530,y);c.lineTo(2060,y);c.stroke()}
  c.save();c.beginPath();c.moveTo(1070,840);c.lineTo(1070,330);c.quadraticCurveTo(1290,190,1510,330);c.lineTo(1510,840);c.strokeStyle=warm?'#1f0f16':'#070c22';c.lineWidth=34;c.stroke();c.strokeStyle=warm?'rgba(255,190,110,.65)':'rgba(170,200,255,.4)';c.lineWidth=5;c.stroke();c.restore();
  // 地板
  paper(c,c=>poly(c,[[-140,838],[2060,838],[2060,1200],[-140,1200]]),lin(c,838,1100,A[1],A[0]),{edge:0});c.strokeStyle='rgba(0,0,0,.3)';for(let i=0;i<16;i++){c.beginPath();c.moveTo(1290+(i-8)*110,838);c.lineTo(1290+(i-8)*260,1200);c.stroke()}
  // 窗
  c.save();c.translate(330,400);paper(c,c=>{c.beginPath();c.rect(-120,-130,240,250)},warm?'#22306a':'#6f8dbe',{sh:0});c.fillStyle=warm?'#f2f1e2':'#dfe8f6';disc(c,48,-50,26);c.strokeStyle=warm?'#1f0f16':'#070c22';c.lineWidth=16;c.strokeRect(-120,-130,240,250);c.lineWidth=9;c.beginPath();c.moveTo(0,-130);c.lineTo(0,120);c.moveTo(-120,0);c.lineTo(120,0);c.stroke();c.fillStyle='#e8f0fb';c.fillRect(-132,112,264,14);c.restore();
  // 牆上的畫、掛鉤
  for(const [x,y,r] of[[640,400,-.06],[800,450,.05]]){c.save();c.translate(x,y);c.rotate(r);paper(c,c=>{c.beginPath();c.rect(-56,-44,112,88)},warm?'#e8c998':'#7f93b8',{sh:10,sy:5});c.strokeStyle=warm?'#5a2c20':'#26366a';c.lineWidth=5;c.beginPath();if(x<700){c.moveTo(-30,24);c.lineTo(-30,-6);c.lineTo(0,-28);c.lineTo(30,-6);c.lineTo(30,24);c.closePath()}else{c.arc(-16,-12,9,0,7);c.moveTo(-16,-2);c.lineTo(-16,26);c.moveTo(24,4);c.arc(18,4,6,0,7);c.moveTo(18,10);c.lineTo(18,26);c.moveTo(-16,8);c.lineTo(18,16)}c.stroke();c.restore()}
 }),1+.05*k,1290,840);
 // 門口的光鋪進來
 X.save();X.globalCompositeOperation='screen';const g=X.createLinearGradient(1100,840,300,1060);g.addColorStop(0,warm?`rgba(255,150,60,${.62*fl})`:'rgba(130,165,225,.34)');g.addColorStop(1,'rgba(0,0,0,0)');X.fillStyle=g;poly(X,[[1070,840],[1510,840],[1180,1180],[-160,1180],[-160,960]]);X.fill();X.restore();if(warm&&dt<.4)glow(X,1290,620,1300,FI,.3*Math.exp(-dt*7));
 put(O(n+'2',c=>{const w1=warm?'#4a2526':'#16234c',q=warm?'#b5482f':'#3a4f82';
  paper(c,c=>{c.beginPath();c.moveTo(70,960);c.lineTo(70,560);c.quadraticCurveTo(110,520,150,560);c.lineTo(150,960);c.closePath()},w1);
  paper(c,c=>{c.beginPath();c.moveTo(150,760);c.quadraticCurveTo(230,690,330,745);c.quadraticCurveTo(350,800,320,830);c.lineTo(150,830);c.closePath()},warm?'#f1dcb8':'#aebfdc'); // 枕頭
  if(warm){c.fillStyle='#331519';disc(c,268,716,50,46);c.beginPath();c.moveTo(222,712);c.quadraticCurveTo(236,650,300,672);c.quadraticCurveTo(330,700,312,740);c.lineTo(300,712);c.closePath();c.fill();c.fillStyle='#f0b98a';c.beginPath();c.ellipse(286,724,33,32,.2,0,TAU);c.fill();c.fillStyle='#331519';c.beginPath();c.moveTo(250,714);c.quadraticCurveTo(262,676,318,700);c.quadraticCurveTo(290,698,276,716);c.closePath();c.fill();c.strokeStyle='#5a2a20';c.lineWidth=3.5;c.lineCap='round';c.beginPath();c.arc(296,722,7,.3,2.8);c.stroke();c.beginPath();c.arc(300,742,6,.4,2.4);c.stroke();c.fillStyle='rgba(230,90,60,.35)';disc(c,284,738,8,5)}
  paper(c,c=>{c.beginPath();c.moveTo(150,warm?800:842);if(warm){c.quadraticCurveTo(300,740,420,750);c.quadraticCurveTo(620,740,800,800)}else{c.quadraticCurveTo(300,826,440,846);c.quadraticCurveTo(560,800,640,838);c.quadraticCurveTo(720,846,800,838)}c.quadraticCurveTo(842,880,826,1000);c.lineTo(140,1000);c.closePath()},q);
  c.save();c.beginPath();c.moveTo(150,860);c.lineTo(826,860);c.lineTo(826,1000);c.lineTo(140,1000);c.clip();c.globalAlpha=.8;for(let i=0;i<9;i++)for(let j=0;j<2;j++){c.fillStyle=(i+j)%2?(warm?'#e8a54f':'#5872a8'):(warm?'#7d2c28':'#2b3d6e');c.fillRect(146+i*76,866+j*66,70,60)}c.restore();
  paper(c,c=>{c.beginPath();c.moveTo(800,1010);c.lineTo(800,740);c.quadraticCurveTo(835,705,870,740);c.lineTo(870,1010);c.closePath()},w1);paper(c,c=>{c.beginPath();c.rect(90,985,770,44)},w1);
  // 床邊的提燈掛鉤：她的紅圍巾
  if(warm){c.fillStyle='#d8432e';c.beginPath();c.moveTo(806,738);c.quadraticCurveTo(836,712,866,738);c.lineTo(864,860);c.lineTo(844,850);c.lineTo(842,748);c.lineTo(828,748);c.lineTo(826,830);c.lineTo(806,836);c.closePath();c.fill()}
 }),1+.08*k,1290,840);
 if(warm){glow(X,900,760,360,FI,.25*fl);sparks(X,t,14,81,1290,820,360,420,{v:60,r:2.4})}else snow(X,t,26,58,{r:6,v:110,wind:-90,a:.5});vig(X,.75)}
S.room=t=>{room(t,1,6.2);txt('米拉怕黑。',560,120,84,fio(t,.4,2.3));txt('爸爸每天晚上在門口打鐵，',560,96,64,fio(t,2.5,9));txt('她聽著才睡得著。',560,186,64,fio(t,3.4,9))};
S.empty=t=>{room(t+1,0,5);txt('她下去的第二天，',560,96,64,fio(t,.3,9));txt('爸爸也跟著下去了。',560,186,64,fio(t,1.0,9))};
// 6 井底：鏡頭從爸爸往上，一路到井口的孩子
const HIT6=[.6,1.7,2.8,3.9,5.0];
function rings(x,y,t,h,s=1,up=1){X.save();X.globalCompositeOperation='screen';for(const q of h){const d=t-q;if(d<0||d>3.2)continue;for(let i=0;i<3;i++){const r=(d*620-i*70)*s;if(r<10)continue;X.globalAlpha=.85*Math.exp(-d*.65)*(1-i*.28);X.strokeStyle='#ffc078';X.lineWidth=(7-i*2)*s;X.beginPath();X.arc(x,y,r,-Math.PI*.82,-Math.PI*.18);X.stroke()}}X.restore()}
function smith(x,y,h,t,H_,big=1){const dt=last(t,H_),s=h/100;glow(X,x+s*20,y-s*30,s*520,FI,.55*flick(t));man(X,'glen',x-s*18,y,h,{col:'#0a0610',rim:GO,lx:3*big,ly:-2*big,arm:swing(t,H_)});X.save();X.translate(x+s*47,y);X.scale(s*.6,s*.6);X.fillStyle='#0a0610';X.fillRect(-15,-26,30,26);X.translate(0,-24);P.anvil(X);X.restore();hit(X,x+s*50,y-s*36,dt,s*.27)}
S.deep=t=>{const sh=shaft('sh1',HOT),u=ss(1.5,5.0,t),y=mix(2280,-560,u);X.fillStyle='#0a1033';X.fillRect(0,0,W,H);if(y<500){X.save();X.translate(0,-y*.9-500);X.drawImage(farSky(),-200,-160,2750,1550);X.restore()}X.drawImage(sh,-140,-y);X.save();X.globalCompositeOperation='multiply';X.fillStyle='#8890b0';X.fillRect(0,-y,W,3400);X.restore();
 const fy=2280+880-y; // 井底地面
 if(fy<1500){glow(X,960,fy,900,FI,.8*flick(t));X.save();paper(X,c=>{c.beginPath();c.moveTo(-20,fy+60);c.quadraticCurveTo(500,fy-20,960,fy);c.quadraticCurveTo(1400,fy-20,1940,fy+60);c.lineTo(1940,fy+900);c.lineTo(-20,fy+900);c.closePath()},'#1a0a10');X.restore();smith(960,fy,250,t,HIT6);sparks(X,t,40,91,960,fy,700,800)}
 rings(985,fy-90,t,HIT6,1);
 // 井口
 const gy=-y;if(gy>-300){X.save();const gp=c=>{c.beginPath();c.moveTo(-60,gy+30);c.quadraticCurveTo(400,gy-36,800,gy-8);c.lineTo(800,gy+150);c.lineTo(-60,gy+230);c.closePath()};paper(X,gp,'#dfe9f6',{sh:20});X.translate(1920,0);X.scale(-1,1);paper(X,gp,'#dfe9f6',{sh:20});X.restore();
  for(const s of[-1,1])paper(X,c=>{c.beginPath();c.rect(960+s*176-34,gy-110,68,180)},'#1d2442');glow(X,960,gy+40,620,FI,.55*flick(t));
  man(X,'mona',610,gy-12,280,{col:'#0a1130',rim:FI,lx:6,ly:3});man(X,'fia',745,gy-10,235,{col:'#0a1130',rim:FI,lx:6,ly:3,lean:.1});man(X,'al',1175,gy-10,235,{f:-1,col:'#0a1130',rim:FI,lx:-6,ly:3,lean:-.1});man(X,'rock',1320,gy-12,275,{f:-1,col:'#0a1130',rim:FI,lx:-6,ly:3});snow(X,t,130*u|0,56,{r:3,v:70})}
 vig(X,.7);txt('可是每天晚上，',960,170,78,fio(t,.4,4.4));txt('井底下都有敲鐵的聲音。',960,270,78,fio(t,1.2,4.6))};
// 7 牆上的字
S.wall=t=>{const wl=O('wl',c=>{sky(c,'#20305a','#2a3c6c','#1a2650');seed(15);for(let r=0;r<9;r++)for(let i=-1;i<10;i++){const x=i*236+(r%2)*118-140,y=r*140-80;paper(c,c=>{c.beginPath();c.roundRect(x+6,y+6,224,128,14)},['#51699f','#475d92','#5b74ab','#42578a'][(rnd()*4)|0],{sh:12,sy:6,edge:.12})}});
 const k=ss(0,4,t);put(wl,1+.05*k,960,480);
 const ch=(s,x,y,z,a,sp)=>{X.save();X.globalAlpha=.95*a;X.translate(x,y);X.rotate(-.02);X.font=`900 ${z}px "LXGW WenKai TC"`;X.letterSpacing=(sp||10)+'px';X.textAlign='center';X.textBaseline='middle';X.fillStyle='#06070f';X.strokeStyle='#06070f';X.lineWidth=z*.045;for(const [dx,dy] of[[0,0],[2,3]]){X.fillText(s,dx,dy);X.strokeText(s,dx,dy)}X.restore()};
 ch('不要再點火了',980,400,230,1,16);ch('我數到四十六',1230,640,84,1,8);
 // 記號
 X.save();X.strokeStyle='#080a14';X.lineWidth=7;X.lineCap='round';seed(6);for(let i=0;i<46;i++){const g=i/5|0,j=i%5,x=250+(g%5)*110,y=610+(g/5|0)*105;X.beginPath();if(j<4){X.moveTo(x+j*18+rnd()*4,y);X.lineTo(x+j*18+rnd()*6,y+66)}else{X.moveTo(x-10,y+56);X.lineTo(x+66,y+8)}X.stroke()}X.restore();
 // 黑暗：燈照到才看得見
 const lx=mix(140,1290,ss(.1,2.7,t)),ly=720+Math.sin(t*5)*6;const m=L('mask',W/4,H/4,()=>{}),q=m.getContext('2d');q.globalCompositeOperation='source-over';q.clearRect(0,0,W,H);q.fillStyle='rgba(2,4,14,.975)';q.fillRect(0,0,W,H);q.globalCompositeOperation='destination-out';const R=(760+1100*ss(1.6,2.9,t))*flick(t),g=q.createRadialGradient(lx/4,ly/4-40,0,lx/4,ly/4-40,R/4);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(.45,'rgba(0,0,0,.8)');g.addColorStop(1,'rgba(0,0,0,0)');q.fillStyle=g;q.fillRect(0,0,W,H);X.imageSmoothingEnabled=true;X.drawImage(m,0,0,W,H);
 X.save();X.globalCompositeOperation='overlay';glow(X,lx,ly-120,900,FI,.55,'overlay');X.restore();
 const st=Math.abs(Math.sin(t*5))*6;for(const [q,d,h] of[['fia',-190,360],['al',0,380]])man(X,q,lx-90+d,1110-(t<3?st:0),h,{col:'#05060f',rim:FI,lx:5,ly:-3});lamp(X,lx+22,ly+20,2,1,t);X.strokeStyle='#05060f';bar(X,lx-50,ly+120,lx+18,ly+24,14);vig(X,.5)};
// 8 名冊
const NM='托馬 艾拉 布洛 妮雅 老山 凱 瑪瑟 提姆 洛珊 戈德 小麥 伊凡 茱恩 巴特 希拉 歐文 蘿絲 昆 米莉 雷格 安娜 狄克 葉 梅 哈克 維克 蓋文 朵拉 老歐 洛恩 布雷 波 珊 奈爾 希 小雀 賽斯 阿蘭 露 貝絲 湯姆 杜恩 瑞 伊妲 莉娜 安'.split(' ');
const NP=i=>{const l=i<28,j=l?i:i-28,n=7;return[(l?250:1035)+(j%n)*92,300+(j/n|0)*132]};
S.book=t=>{const D=5,z=1+.05*ss(0,3,t)+.55*ss(3.0,4.3,t),px=mix(960,1318,ss(3,4.3,t)),py=mix(560,740,ss(3,4.3,t));
 X.fillStyle=lin(X,0,H,'#0a0f28','#1a1230');X.fillRect(0,0,W,H);X.save();X.translate(960,540);X.scale(z,z);X.translate(-px,-py);
 X.drawImage(L('bk',W,H,c=>{seed(4);for(let i=0;i<13;i++){c.fillStyle=['#141d44','#1b2552','#10183a'][i%3];c.fillRect(i*150,0,146,H);for(let j=0;j<4;j++){for(let x=6;x<134;){const w=12+rnd()*18;c.fillStyle=['#26336a','#3a2a4c','#1d4058','#4a2c3c'][(rnd()*4)|0];c.fillRect(i*150+x,j*280+40+rnd()*50,w-2,300);x+=w}c.fillStyle='#0b1130';c.fillRect(i*150,j*280+256,150,26)}}c.fillStyle='rgba(6,9,26,.62)';c.fillRect(0,0,W,H);
  paper(c,c=>{c.beginPath();c.roundRect(120,190,1680,800,22)},'#3a1c1c',{sh:60});for(const s of[0,1]){c.save();if(s){c.translate(1920,0);c.scale(-1,1)}for(let i=4;i>=0;i--)paper(c,c=>{c.beginPath();c.moveTo(960,218+i*3);c.quadraticCurveTo(700,165+i*6,160-i*6,214+i*4);c.lineTo(160-i*6,950+i*5);c.quadraticCurveTo(700,905+i*6,960,962+i*3);c.closePath()},i?'#cbb283':'#ead7ab',{sh:8,sy:3,edge:.2});const g=c.createLinearGradient(700,0,960,0);g.addColorStop(0,'rgba(70,35,15,0)');g.addColorStop(1,'rgba(70,35,15,.55)');c.fillStyle=g;c.fillRect(700,200,260,750);c.restore()}
  c.fillStyle='#6b3f28';c.font=`700 34px ${F}`;c.textAlign='center';c.letterSpacing='8px';c.fillText('下去點火的人',560,262);c.fillText('一年一個',1360,262);c.strokeStyle='rgba(107,63,40,.4)';for(const x of[230,1010])for(let r=0;r<4;r++){c.beginPath();c.moveTo(x,425+r*132-12);c.lineTo(x+690,425+r*132-12);c.stroke()}}),0,0);
 const m=L('mul',8,8,()=>{});X.save();X.globalCompositeOperation='multiply';const q=X.createRadialGradient(960,560,120,960,560,1100);q.addColorStop(0,'#c98f63');q.addColorStop(1,'#2a1c38');X.fillStyle=q;X.fillRect(0,0,W,H);X.restore();
 NM.forEach((s,i)=>{const [x,y]=NP(i),t0=.45+i*.052,a=ss(t0,t0+.25,t);X.save();X.font=`700 42px "LXGW WenKai TC"`;X.textAlign='center';X.textBaseline='top';X.fillStyle='#2a1410';[...s].forEach((h,j)=>X.fillText(h,x+24,y+j*44-(s.length>1?10:-12)));if(a>0){const b=.35+.65*Math.exp(-Math.max(0,t-t0-.2)*1.6);glow(X,x+24,y+34,74,FI,.8*a*b);X.globalCompositeOperation='lighter';X.globalAlpha=a*(.45+.55*b);X.fillStyle='#ffb050';X.shadowColor='#ff7a20';X.shadowBlur=16;[...s].forEach((h,j)=>X.fillText(h,x+24,y+j*44-(s.length>1?10:-12)));
  const u=t-t0;if(u<1.8&&u>0){X.globalAlpha=Math.sin(u/1.8*3.14);X.fillStyle='#ffd890';disc(X,x+24+Math.sin(u*4+i)*14,y-u*110,4)}}X.restore()});
 // 空白的一格
 const [bx,by]=NP(46);const w=ss(2.9,3.4,t);X.save();X.globalAlpha=w;X.strokeStyle='#ff9a4a';X.lineWidth=3;X.setLineDash([10,8]);X.strokeRect(bx-8,by-18,64,112);X.setLineDash([]);X.font='900 92px "LXGW WenKai TC"';X.fillStyle='#120a0a';X.textAlign='left';X.textBaseline='middle';const s='下一個是誰？',n=Math.floor(ss(3.2,4.1,t)*6.01);X.translate(1075,by+190);X.rotate(-.03);X.letterSpacing='2px';X.globalAlpha=1;X.fillText(s.slice(0,n),0,0);X.lineWidth=2.4;X.strokeStyle='#120a0a';X.strokeText(s.slice(0,n),0,0);X.restore();
 X.restore();vig(X,.85)};
// 9 門
S.gate=t=>{const D=4.4,op=ss(.6,4,t),fl=flick(t),k=1+.08*ss(0,D,t);X.save();X.translate(960,760);X.scale(k,k);X.translate(-960,-760);
 X.fillStyle=lin(X,0,H,'#ff9a3c','#ffd27a','#ff7a24');X.fillRect(0,0,W,H);glow(X,960,560,560,'255,250,220',.9);const g=10+op*62;
 for(const s of[-1,1]){X.save();X.translate(960+s*g,0);X.scale(s,1);X.drawImage(L('dr',800,1080,c=>{paper(c,c=>{c.beginPath();c.rect(0,40,560,900)},lin(c,40,940,'#241528','#3c1c22'),{sh:0,edge:0});for(let i=0;i<4;i++)for(let j=0;j<6;j++)paper(c,c=>{c.beginPath();c.roundRect(24+i*132,70+j*142,116,126,8)},(i+j)%2?'#33192a':'#2a1626',{sh:10,sy:4,edge:.1});for(let j=0;j<4;j++){paper(c,c=>{c.beginPath();c.rect(0,130+j*220,560,34)},'#160c18',{sh:10,sy:5});for(let i=0;i<9;i++){c.fillStyle='#5a3238';disc(c,30+i*62,147+j*220,8)}}c.strokeStyle='#120a14';c.lineWidth=18;c.beginPath();c.arc(70,560,52,0,TAU);c.stroke();c.strokeStyle='rgba(255,170,90,.5)';c.lineWidth=3;c.beginPath();c.arc(66,558,60,1.8,4.5);c.stroke()}),0,0);X.fillStyle=`rgba(255,180,90,${.85})`;X.fillRect(0,40,5,900);X.restore()}
 X.drawImage(O('gw',c=>{paper(c,c=>{c.beginPath();c.rect(-140,-80,2200,1240);c.moveTo(480,940);c.lineTo(480,330);c.quadraticCurveTo(480,60,960,40);c.quadraticCurveTo(1440,60,1440,330);c.lineTo(1440,940);c.closePath()},lin(c,0,1080,'#0c0a1c','#1c0f1e'),{sh:80,sy:0,sa:1,edge:.12});for(let i=-7;i<=7;i++){c.save();c.translate(960,470);c.rotate(i*.205);paper(c,c=>poly(c,[[-46,-520],[46,-520],[40,-420],[-40,-420]]),i%2?'#1d1428':'#251a30',{sh:10});c.restore()}for(const x of[150,1770]){paper(c,c=>{c.beginPath();c.rect(x-70,-80,140,1040)},'#18101f');paper(c,c=>{c.beginPath();c.rect(x-96,880,192,70)},'#221528')}
  paper(c,c=>poly(c,[[-140,938],[2060,938],[2060,1200],[-140,1200]]),'#1a0e1a')}),-140,-80);
 X.save();X.globalCompositeOperation='screen';const a=(.35+.65*op)*fl;const q=X.createLinearGradient(0,938,0,1100);q.addColorStop(0,`rgba(255,170,80,${.95*a})`);q.addColorStop(1,'rgba(255,90,30,.12)');X.fillStyle=q;poly(X,[[960-g,938],[960+g,938],[960+g*6+90,1200],[960-g*6-90,1200]]);X.fill();
 for(let i=0;i<9;i++){const an=(i-4)*.2+Math.sin(t*.5+i)*.03;X.fillStyle=`rgba(255,160,70,${.055*a*(1+Math.sin(t*2+i*2)*.3)})`;poly(X,[[960,520],[960+Math.sin(an-.06)*1500,520+Math.cos(an-.06)*1500*(i%2?1:-1)],[960+Math.sin(an+.06)*1500,520+Math.cos(an+.06)*1500*(i%2?1:-1)]]);X.fill()}X.restore();
 glow(X,960,560,900,FI,.65*a);glow(X,960,600,260+g*3,GO,.75*a);
 [['mona',800,210],['fia',896,180],['al',1010,188],['rock',1120,206]].forEach(([q,x,h],i)=>{X.save();X.globalAlpha=.75;X.fillStyle='#060309';const dx=(x-960)*1.5;poly(X,[[x-26,1000],[x+26,1000],[x+dx+60,1200],[x+dx-60,1200]]);X.fill();X.restore();const s=x<960?1:-1;man(X,q,x,1004+Math.sin(t*1.3+i)*1.2,h,{col:'#07040c',rim:GO,lx:s*5,ly:-2})});X.restore();
 sparks(X,t+2,110,95,960,1080,1500,1000,{v:190,r:3.4});vig(X,.55);X.fillStyle=lin(X,0,330,'rgba(5,3,12,.8)','rgba(5,3,12,0)');X.fillRect(0,0,W,330);txt('如果火燒的，不是柴呢？',960,140,96,fio(t,1.0,9,.8),{col:'#ffeccb'})};
// 10 片名
const HIT10=[.35,1.85,3.35];
S.title=t=>{X.drawImage(shaft('sh2',COOL),-140,-2300);X.fillStyle='rgba(3,4,16,.35)';X.fillRect(0,0,W,H);glow(X,960,1060,1000,FI,.8*flick(t));paper(X,c=>{c.beginPath();c.moveTo(-20,1010);c.quadraticCurveTo(960,950,1940,1010);c.lineTo(1940,1100);c.lineTo(-20,1100);c.closePath()},'#140a12');smith(960,985,215,t,HIT10);rings(970,905,t,HIT10,1);sparks(X,t+1,60,99,960,1000,1100,800);
 glow(X,960,430,900,'60,90,170',.35);txt('餘燼地城・看故事版',960,205,48,fio(t,.25,9),{w:600,sp:.42,col:'#d8cfe0'});
 const a=fio(t,.4,9,.5);X.save();X.shadowColor='#ff8a30';X.shadowBlur=70;txt('第四十七個',960,410,268,a,{w:900,sp:.06,bl:60,col:'#ffefcf'});X.restore();txt('他們自己打。你記得他們的名字。',960,622,56,fio(t,1.2,9),{w:600,sp:.12});
 // 四十六盞亮的，第四十七盞是空的
 for(let i=0;i<47;i++){const x=960+(i-23)*25,a=ss(.7+i*.028,.95+i*.028,t);if(i<46){glow(X,x,700,26,FI,.8*a*(1+.15*Math.sin(t*5+i*2)));X.globalAlpha=a;X.fillStyle='#ffd890';disc(X,x,700,4.5);X.globalAlpha=1}else{X.globalAlpha=ss(2.1,2.6,t);X.strokeStyle='#ffd890';X.lineWidth=2.5;X.beginPath();X.arc(x+8,700,9,0,TAU);X.stroke();X.globalAlpha=1}}
 if(t<.5)glow(X,960,540,1500,GO,.5*(1-t/.5))};
const D={village:5.4,choose:5.8,down:3.8,room:6.2,empty:3.2,deep:5.6,wall:4,book:5,gate:4.4,title:4.2};
window.draw=(s,t)=>{X.setTransform(1,0,0,1,0,0);X.globalAlpha=1;X.globalCompositeOperation='source-over';X.clearRect(0,0,W,H);S[s](t)};window.D=D;
