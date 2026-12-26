// Taps and drags at random through the real interface, at 8x speed, looking for crashes and dead ends.
// node tools/monkey.js wild 60 [width height]. Needs Playwright.
const {chromium,devices}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const R = path.join(__dirname, '..'), S = require('os').tmpdir() + '/';
const open=async(o={})=>{
 const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json'};
 const srv=http.createServer((q,s)=>{const f=path.join(R,decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html'));fs.readFile(f,(e,d)=>{s.writeHead(e?404:200,{'content-type':T[path.extname(f)]||'text/plain'});s.end(d||'')})});
 await new Promise(r=>srv.listen(0,r));
 const b=await chromium.launch(),ctx=await b.newContext({viewport:o.vp||{width:390,height:664},deviceScaleFactor:o.dsf||1,isMobile:true,hasTouch:true});
 const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.stack));p.on('console',m=>m.type()==='error'&&!/404/.test(m.text())&&errs.push(m.text()));
 await p.goto('http://localhost:'+srv.address().port+'/');
 const slot=(z,i)=>p.evaluate(([z,i])=>{const s=LAB.ui.stage,q=s.slotPos(z,i),r=s.cv.getBoundingClientRect();return[q.x+r.left,q.y+r.top]},[z,i]);
 const tap=async(z,i)=>{const[x,y]=await slot(z,i);await p.touchscreen.tap(x,y)};
 const drag=async(z,i,z2,i2)=>{const[a,b]=await slot(z,i),[c,d]=await slot(z2,i2),cell=await p.evaluate(()=>LAB.ui.stage.cell);await p.mouse.move(a,b);await p.mouse.down();await p.mouse.move((a+c)/2,(b+d)/2,{steps:3});await p.mouse.move(c,d+cell*.3,{steps:3});await p.mouse.up()};
 return{b,p,ctx,errs,tap,drag,slot,S,shot:n=>p.screenshot({path:S+n+'.png'}),close:async()=>{await b.close();srv.close()}};
};
(async()=>{const[,,id,secs,w,hh]=process.argv;const h=await open({vp:{width:+w||390,height:+hh||664}});const{p}=h;
await p.waitForTimeout(200);await p.tap('#play-'+id);await p.evaluate(()=>{LAB.ui.stage.speed=8;LAB.ui.speed=8});
const t0=Date.now();let ends=0,last=[],stuck=0,far=[];
while(Date.now()-t0<secs*1000){
 const st=await p.evaluate(()=>{const s=document.getElementById('sheet'),g=document.getElementById('go');const S=LAB.ui.stage;return{sheet:!s.hidden,end:!!s.querySelector('.end'),h2:s.querySelector('.end')?.innerText,n:s.querySelectorAll('button').length,go:!g.disabled,lab:g.textContent,vs:[...S.v.values()].filter(v=>v.zone).map(v=>[v.zone,v.slot]),bn:S.benchN}});
 if(st.sheet){await p.waitForTimeout(360);if(st.end){ends++;far.push(st.h2.replace(/\n+/g,' | '));}
  await p.evaluate(e=>{const b=[...document.querySelectorAll('#sheet button')];if(!b.length)document.getElementById('sheet').click();else b[e?b.length-1:Math.floor(Math.random()*b.length)].click()},st.end);stuck=0;await p.waitForTimeout(60);continue}
 if(st.go){stuck=0;for(let k=0;k<3;k++){const v=st.vs[Math.floor(Math.random()*st.vs.length)];if(!v)break;const r=Math.random();try{
   if(r<.35)await h.tap(v[0],v[1]);else{const z=Math.random()<.7||!st.bn?'mine':'bench';await h.drag(v[0],v[1],z,Math.floor(Math.random()*(z=='mine'?15:st.bn)))}}catch(e){}
   await p.waitForTimeout(40);if(await p.evaluate(()=>!document.getElementById('sheet').hidden))break}
  await p.evaluate(()=>{const s=document.getElementById('sheet');if(s.hidden)document.getElementById('go').click()});await p.waitForTimeout(60);continue}
 await p.waitForTimeout(150);if(++stuck>200){console.log('STUCK',JSON.stringify(st).slice(0,300));await h.shot('stuck-'+id);break}
}
console.log(id,'ends',ends,'errors',h.errs.length,[...new Set(h.errs)].slice(0,3));console.log(far.slice(0,12).join('\n'));await h.close()})()
