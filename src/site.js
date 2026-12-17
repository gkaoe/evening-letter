'use strict';
const byId = id=>document.getElementById(id);
const stored = JSON.parse(byId('letter-data').textContent);
let letter=stored.locked ? null : stored, current=0, attempt=0;
const put=(id,value)=>byId(id).textContent=value;
const hide=(id,on)=>byId(id).hidden=on;
function motion(paused){
  document.body.classList.toggle('still',paused);
  const label=paused?'播放星光':'暂停星光';
  byId('motion').setAttribute('aria-label',label);
  byId('motion').title=label;
}
motion(matchMedia('(prefers-reduced-motion: reduce)').matches);
byId('motion').onclick=()=>motion(!document.body.classList.contains('still'));
for (let i=0; i<47; i++){
  const star=document.createElement('i'), fly=i>28;
  if(fly) star.className='fly';
  Object.assign(star.style,{left:Math.random()*100+'%',top:(fly?84+Math.random()*16:Math.random()*45)+'%',
    animationDuration:2+Math.random()*5+'s',animationDelay:-Math.random()*7+'s'});
  byId('lights').append(star);
}
function dayCount(since) {
  if(!since)return '';
  const now=new Date();
  const start=Date.parse(since+'T00:00:00Z');
  const days=1+Math.round((Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())-start)/86400000);
  return days>=1?'今天，是我们在一起的第 '+days+' 天':'';
}
function resetForm(){
  attempt++;
  byId('pass').value='';
  byId('decrypt').disabled=false;
  put('decrypt','打开信封');
  put('error','');
  hide('unlock',true);hide('greeting',false);
}
function clearLetter(){
  if(!stored.locked)return;
  letter=null;
  for(const id of ['subject','meta','caption','bodyText','signature','days','last','signed'])put(id,'');
  byId('photo').removeAttribute('src');
  byId('photo').alt='';
}
function go(page, focus=true){
  if(!letter)page=0;
  const end=letter?letter.pages.length+1:4;
  page=Math.min(page,end);current=page;
  scene(!page?'cover':page===end?'end':'read');
  resetForm();
  if(!page)clearLetter();
  const reading=page>=1&&page<end;
  hide('front',page!==0);hide('close',!reading);hide('reader',!reading);hide('back',page!==end);
  let target='heading';
  if(!page) {
    put('to',stored.locked?'亲爱的你':letter.to);
  } else if(reading) {
    const part=letter.pages[page-1];
    put('meta',page===1?letter.to+'，':'第 '+page+' 页');
    put('subject',part.title);
    put('bodyText',part.body);
    put('signature',page===end-1?'—— '+letter.from:'');
    hide('photoFrame',!part.photo);
    if(part.photo){
      byId('photo').src=part.photo;
      byId('photo').alt=part.alt||'我们珍藏的回忆';
      put('caption',part.alt);
    } else byId('photo').removeAttribute('src');
    put('prev',page===1?'回到封面':'上一页');
    put('next',page===end-1?'信纸背面':'下一页');
    const dots=byId('dots');
    dots.setAttribute('role','img');
    dots.setAttribute('aria-label','第 '+page+' 页，共 '+(end-1)+' 页');
    dots.replaceChildren();if(end>6)dots.textContent=page+' / '+(end-1);
    for(let i=1;i<end&&end<=6;i++)dots.append(Object.assign(document.createElement('span'),{className:i===page?'here':''}));
    const paper=byId('paper');
    paper.classList.remove('in');void paper.offsetHeight;paper.classList.add('in');
    target='subject';
  } else {
    put('days',dayCount(letter.since)||'给 '+letter.to);
    put('last',letter.final);
    byId('last').classList.toggle('long',letter.final.length>28);
    put('signed','—— '+letter.from);
    put('chosen',selected<0?'':'下次见面，记得带上《'+splitLine(letter.dates[selected])[0]+'》');target='last';celebrate();
  }
  if(focus)byId(target).focus({preventScroll:true});
  window.scrollTo(0,0);
}
function start(){hide('cat',true);
  if(letter)return enter();
  hide('greeting',true);hide('unlock',false);
  byId('pass').focus();
};
byId('cancel').onclick=()=>go(0);
byId('unlock').onsubmit=async event=>{
  event.preventDefault();
  if(byId('decrypt').disabled)return;
  if(!globalThis.crypto?.subtle){
    put('error','请用新版浏览器打开 HTTPS 网址。');return;
  }
  const n=++attempt;
  byId('decrypt').disabled=true;
  put('decrypt','正在开信…');
  put('error','');
  try{
    const decoded=await unseal(stored,byId('pass').value);
    if(n!==attempt)return;
    letter=decoded;
    enter();
  } catch(e) {
    if(n!==attempt)return;
    byId('decrypt').disabled=false;
    put('decrypt','打开信封');
    put('error','没能打开信封，请核对口令或文件。');
    byId('pass').select();
  }
};
byId('prev').onclick=()=>go(current-1);
byId('next').onclick=()=>go(current+1);
byId('again').onclick=()=>go(1);
byId('home').onclick=byId('close').onclick=()=>go(0);
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')go(0);
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat||current<1)return;
  if(e.key==='ArrowLeft')go(current-1);
  if(e.key==='ArrowRight'&&current<=letter.pages.length)go(current+1);
});
if(stored.locked)window.addEventListener('pagehide',()=>go(0,false));
let travel=false, selected=-1, lastPick=-1, order=[], toastTimer;
const seen=new Set();
const splitLine=s=>{const [title,...body]=s.split('｜');return [title,body.join('｜')]};
function say(t){put('toast',t);hide('toast',false);clearTimeout(toastTimer);toastTimer=setTimeout(()=>hide('toast',true),4100)}
function scene(name) {
  const journey=name==='map'||name==='ticket';
  hide('journey',!journey); hide('starScene',name!=='map'); hide('fortune',name!=='ticket');
  document.body.dataset.place=name;
  hide('cat',name!=='cover');
  hide('toast',true);
  if(journey){
    for(const k of ['reader','front','back','close'])hide(k,k!=='close');
    current=-1;put('close','回到封面');window.scrollTo(0,0);
  }else put('close','收起信纸');
  if(name==='cover'){
    seen.clear();selected=-1;lastPick=-1;order=[];
    for(const id of ['starTitle','secret','pair','dateTitle','plan','chosen'])put(id,'');
    put('starTitle','我偷偷藏了六句话');put('secret','邮差小猫把信抖了一下，六句没好意思当面说的话，掉进了星星里。点一颗试试。');
    document.querySelectorAll('.sun').forEach(n=>{n.className='sun';n.setAttribute('aria-pressed',false)});
    track();
  }
}
function track(){
  put('count',seen.size===6?'♥':seen.size+' / 6');
  byId('heartLine').style.strokeDasharray=seen.size+' 6';
  byId('map').classList.toggle('full',seen.size===6);
}
function enter(){if(travel){scene('map');byId('starTitle').focus({preventScroll:true})}else go(1)}
function flash(el){if(!document.body.classList.contains('still'))el.animate([{opacity:.2,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:380})}
let taps=0;
function showCatHearts(){
 const image=byId('sky').querySelector('img');
 if(!image.naturalWidth)return;
 const portrait=image.currentSrc===byId('sky').querySelector('source').srcset;
 // Coordinates of the top of the cat's head in each original illustration.
 const [anchorX,anchorY]=portrait?[.517,.612]:[.705,.267];
 const box=image.getBoundingClientRect();
 const scale=Math.max(box.width/image.naturalWidth,box.height/image.naturalHeight);
 const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
 const [x,y]=getComputedStyle(image).objectPosition.split(' ').map(v=>parseFloat(v)/100);
 const el=document.createElement('span');
 el.className='cat-love';el.setAttribute('aria-hidden','true');el.textContent='♥';
 el.style.left=box.left+(box.width-width)*x+anchorX*width+'px';
 el.style.top=box.top+(box.height-height)*y+anchorY*height-5+'px';
 document.body.append(el);setTimeout(()=>el.remove(),1100);
}
byId('cat').onclick=()=>{
 say(['喵！信太重了，里面装了一整片晚霞。','邮费还差一点，能不能用一个抱抱抵扣？','嘘，我偷看了最后一句。他真的很喜欢你。','加急件已签收。签收人：一只假装没吃小鱼干的猫。'][taps++%4]);
 showCatHearts()
};
[[200,100],[101,50],[57,166],[200,305],[343,166],[299,50]].forEach(([x,y],i)=>{
 const star=document.createElement('button');
 star.className='sun';star.style.left=x/4+'%';star.style.top=y/3.5+'%';
 star.style.animationDelay=(-i*.55)+'s';star.setAttribute('aria-label','第 '+(i+1)+' 颗星');star.setAttribute('aria-pressed',false);
 star.innerHTML='<svg viewBox="0 0 50 50" aria-hidden="true"><path d="M25 3L31 18L47 19L35 30L39 46L25 37L11 46L15 30L3 19L19 18Z"/></svg>';
 star.onclick=()=>{
 const [title,text]=splitLine(letter.stars[i]);
 const fresh=!seen.has(i);seen.add(i);track();put('starTitle',title);put('secret',text);
 document.querySelectorAll('.sun').forEach(n=>n.classList.remove('active'));
 star.classList.add('lit','active');star.setAttribute('aria-pressed',true);
 flash(byId('secret'));
 const r=star.getBoundingClientRect();burst(r.x+r.width/2,r.y+r.height/2,true);
 if(seen.size===6&&fresh){say('六颗星刚好连成一颗心。邮差说，多出来的第七句是“我爱你”。');celebrate()}
 };
 byId('map').append(star)
});
function pick(){
 const choices=letter.dates;
 if(!order.length){
 order=choices.map((_,i)=>i);
 for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 if(order.length>1&&order.at(-1)===lastPick)order.unshift(order.pop())
 }
 lastPick=order.pop();
 const [title,plan]=splitLine(choices[lastPick]);
 put('pair',letter.to+'　&　'+letter.from);put('dateTitle',title);put('plan',plan);
 put('serial','NO. '+String(lastPick+1).padStart(3,'0'));
 hide('reroll',choices.length===1);paintStamp();flash(document.querySelector('.ticket'));
}
function paintStamp(){
 const active=selected===lastPick;
 put('keep',active?'已盖章 ♥':'盖章收下');byId('keep').classList.toggle('inked',active);
 put('valid',active?'截图留好，见面时找我兑现':'凭此券，兑换一次约会');
}
byId('keep').onclick=()=>{selected=lastPick;paintStamp();celebrate()};
byId('draw').onclick=()=>{scene('ticket');if(lastPick<0)pick();byId('dateTitle').focus({preventScroll:true})};
byId('reroll').onclick=pick;
byId('returnMap').onclick=()=>scene('map');
byId('skip').onclick=byId('mail').onclick=()=>go(1);
byId('tour').onclick=()=>{travel=true;start()};
byId('open').onclick=()=>{travel=false;start()};
byId('spark').onclick=()=>{if(document.body.classList.contains('still'))motion(false);celebrate()};
byId('repeat').onclick=()=>{travel=true;enter()};
const canvas=byId('fire'),ctx=canvas.getContext('2d');
let pieces=[],frame=0,then=0;
function resize(){
 const d=Math.min(2,devicePixelRatio||1);
 canvas.width=innerWidth*d;canvas.height=innerHeight*d;ctx.setTransform(d,0,0,d,0,0)
}
resize();window.addEventListener('resize',resize);
function burst(x,y,heart){
 if(document.body.classList.contains('still'))return;
 const color=['#ffd894','#ff91ae','#b3eeff','#ffe2f4','#ceb3ff'][Math.floor(Math.random()*5)];
 const scale=Math.min(innerWidth,innerHeight)*.013;
 for(let i=0;i<90;i++){
 const t=i*Math.PI*2/90,s=scale*(.78+Math.random()*.25);
 let vx=s*(heart?16*Math.sin(t)**3:Math.cos(t)*15*Math.random()),vy=s*(heart?-13*Math.cos(t)+5*Math.cos(2*t)+2*Math.cos(3*t)+Math.cos(4*t):Math.sin(t)*15*Math.random());
 pieces.push({x,y,vx:vx*2,vy:vy*2,life:1+Math.random()*.7,color:i%5?color:'#fff8cf'});
 }
 pieces=pieces.slice(-900);
 if(!frame){then=performance.now();frame=requestAnimationFrame(draw)}
}
function draw(now){
 const dt=Math.min(.05,(now-then)/1000);then=now;
 ctx.clearRect(0,0,innerWidth,innerHeight);
 if(document.body.classList.contains('still'))pieces=[];
 ctx.globalCompositeOperation='lighter';
 pieces=pieces.filter(q=>{
 q.life-=dt; if(q.life<0)return false;
 const x=q.x,y=q.y;q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=Math.exp(-2*dt);q.vy=q.vy*Math.exp(-2*dt)+dt*76;
 ctx.globalAlpha=Math.min(1,q.life*1.45);ctx.strokeStyle=q.color;ctx.lineWidth=1.7;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(q.x+1,q.y+1);ctx.stroke();
 ctx.globalAlpha*=.12;ctx.fillStyle=q.color;ctx.beginPath();ctx.arc(q.x,q.y,4,0,7);ctx.fill();return true
 });
 frame=pieces.length?requestAnimationFrame(draw):0;
}
function celebrate(){
 const place=document.body.dataset.place;
 [[.75,.32,true],[.21,.29,false],[.49,.18,true],[.84,.6,false],[.32,.48,true]].forEach(([x,y,h],i)=>setTimeout(()=>{if(document.body.dataset.place===place)burst(x*innerWidth,y*innerHeight,h)},i*360))
}
byId('back').addEventListener('pointerdown',e=>{if(!e.target.closest('button'))burst(e.clientX,e.clientY,true)});

go(__PAGE__,false);
