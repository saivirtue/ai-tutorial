// 城牆和繞路的規則測試：node walls.test.mjs
import assert from 'node:assert';
const R=await import('./rules.js'),W=await import('./walls.js');
const mk=(fac=['keep','orc'],k='shield',own=1)=>{const S=R.newGame(3,1,{fac});S.squads=[];S.side[0].wood=S.side[0].iron=400;const s=R.site(S,'a');Object.assign(s,{own:0,type:'lumber',fire:100,linked:true});return S;};
const put=(S,k,x,z,own=1)=>{const hp=R.UNIT[k].hp;const q={id:S.nid++,own,fac:S.fac[own],k,name:'t',trait:'kind',x,z,hp,max:hp,to:{x,z},slot:0,sp:3,mode:'hold',cd:0,obey:0,rest:false,foe:0,carry:null,face:0,act:'idle',kills:0,chat:-99};S.squads.push(q);return q;};
const run=(S,t,f)=>{for(let i=0;i<t*20;i++){S.side[1].back=S.side[0].back=0;S.squads=S.squads.filter(q=>!q.hero);R.step(S,.05);if(f&&f())return S.t;}return null;};
const log=S=>S.ev.map(e=>e.t);
// 蓋：扣錢、不能重複、蓋好才擋
let S=mk();S.fac=['keep','orc'];assert(W.buildWall(S,0,'a'));assert(!W.buildWall(S,0,'a'));assert.equal(S.side[0].wood,370);assert(!W.buildWall(S,0,'c'));
const A=R.site(S,'a'),T={x:A.x,z:A.z};let q=put(S,'shield',A.x,A.z-18);assert(!W.parted(S,q,T));run(S,8);assert(W.parted(S,q,T));assert(log(S).includes('walled'));
// 單獨的盾兵會繞；路上一次都沒穿牆
const go=(k,fac)=>{const S=mk(fac);W.buildWall(S,0,'a');run(S,8);const q=put(S,k,A.x,A.z-18);R.order(S,1,[q.id],{site:'a'});let px=q.x,pz=q.z,bad=0,ram=0;const t0=S.t;const t=run(S,60,()=>{q.hp=q.max;A.fire;R.site(S,'a').fire=100;if(S.walls[0]&&W.parted(S,{...q,x:px,z:pz},q))bad++;px=q.x;pz=q.z;if(q.ram)ram=1;return R.dist(q,A)<5.6;});return{k,fac:fac[1],秒:t&&+(t-t0).toFixed(1),bad,ram,wall:S.walls.length};};
for(const [k,f] of [['shield','orc'],['axe','orc'],['bow','orc'],['snuff','orc'],['horc','orc'],['shield','bone']]){const r=go(k,['keep',f]);console.log(r);assert(r.秒,k);assert.equal(r.bad,0);}
// 黑幕時骷髏直接穿過
S=mk(['keep','bone']);W.buildWall(S,0,'a');run(S,8);q=put(S,'shield',A.x,A.z-10);assert(W.parted(S,q,T));S.side[1].powT=9;assert(!W.parted(S,q,T));
// 據點熄了牆就倒
S=mk();W.buildWall(S,0,'a');run(S,8);R.site(S,'a').fire=-9;run(S,.2);assert.equal(S.walls.length,0);
// 自己人能穿過；專程拆牆
S=mk();W.buildWall(S,0,'a');run(S,8);q=put(S,'shield',A.x,A.z,0);assert(!W.parted(S,q,{x:A.x,z:A.z-15}));S.squads=[];q=put(S,'axe',A.x,A.z-14);R.order(S,1,[q.id],{wall:S.walls[0].id});const bt=run(S,40,()=>{q.hp=q.max;return !S.walls.length});console.log('一隊巨斧拆牆含走路',bt&&(bt-8).toFixed(1));assert(bt);run(S,1);
// 存檔：JSON 往返、沒有牆的舊存檔
S=mk();W.buildWall(S,0,'a');run(S,3);let Z=R.restore(JSON.parse(JSON.stringify(S)));assert.equal(Z.walls.length,1);R.step(Z,.05);delete Z.walls;delete Z.wrev;Z=R.restore(Z);R.step(Z,.05);
// 同樣的輸入結果一樣
const det=()=>{const S=mk();W.buildWall(S,0,'a');for(const k of ['axe','shield','bow','snuff']){const q=put(S,k,A.x+S.nid%5,A.z-18);R.order(S,1,[q.id],{site:'a'});}run(S,40);return JSON.stringify(S);};assert.equal(det(),det());console.log('全部通過');
