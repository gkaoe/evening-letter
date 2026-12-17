function reply(value,status=200,type="text/plain"){
 return new Response(value,{status,headers:{'Content-Type':type+'; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'SAMEORIGIN'}})
}
const html=page=>reply(page,200,'text/html');
function valid(d,live){
 if(!d||typeof d!=='object')return false;
 if(d.locked===true)return d.v===1&&typeof d.iv==='string'&&typeof d.salt==='string'&&typeof d.payload==='string'&&d.iv.length===16&&d.salt.length===24&&d.payload.length>20;
 const str=s=>typeof s==='string'&&(!live||s.trim().length>0);
 return str(d.to)&&str(d.from)&&str(d.final)&&typeof d.since==='string'&&
 Array.isArray(d.stars)&&d.stars.length===6&&d.stars.every(str)&&Array.isArray(d.dates)&&(!live||d.dates.length>0)&&d.dates.every(str)&&Array.isArray(d.pages)&&d.pages.length>=1&&d.pages.length<=20&&d.pages.every(p=>p&&str(p.body)&&str(p.title)&&typeof p.alt==='string'&&typeof p.photo==='string'&&(!p.photo||p.photo.startsWith('data:image/jpeg;base64,')))
}
export default {async fetch(req,env){
 const url=new URL(req.url),p=url.pathname.replace(/\/+$/,'')||'/';
 if(p==='/'){
 if(req.method!=='GET'&&req.method!=='HEAD')return reply('',405);
 const obj=await env.BUCKET.get('live');
 return html(renderSite(obj?await obj.json():sample))
 }
 if(!['/admin','/manage/live','/manage/draft'].includes(p))return reply('找不到这封信',404);
 const email=req.headers.get('oai-authenticated-user-email'),uid=req.headers.get('oai-authenticated-user-id');
 if(!uid&&p==='/admin')return Response.redirect(url.origin+'/signin-with-chatgpt?return_to=%2Fadmin',302);
 if(!uid||!email||!env.EDITOR_EMAIL||email.toLowerCase()!==env.EDITOR_EMAIL.toLowerCase())return reply('请使用创建站点的账号登录。',403);
 if(p==='/admin')return html(editor);
 const key=p.slice(8);
 if(req.method==='GET'){
 const obj=await env.BUCKET.get(key);
 return obj?reply(await obj.text(),200,'application/json'):key==='live'?reply(JSON.stringify(sample),200,'application/json'):reply('',404)
 }
 if(req.method!=='PUT')return reply('',405);
 if(req.headers.get('Origin')!==url.origin||req.headers.get('X-Post-Office')!=='write'||req.headers.get('Content-Type')!=='application/json')return reply('',403);
 const limit=24*1024*1024;
 if(Number(req.headers.get('Content-Length'))>limit)return reply('',413);
 const raw=await req.arrayBuffer();
 if(raw.byteLength>limit)return reply('',413);
 let d;
 try{d=JSON.parse(new TextDecoder().decode(raw))}catch{return reply('',400)}
 if(!valid(d,key==='live'))return reply('',422);
 await env.BUCKET.put(key,JSON.stringify(d));
 return reply('ok')
}};
