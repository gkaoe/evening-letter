function binary64(bytes) {
  const chunks = [];
  for (let i=0; i<bytes.length; i+=16384) chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));
  return btoa(chunks.join(''));
}
function bytes64(b64) {
  const raw = atob(b64), bytes = new Uint8Array(raw.length);
  for (let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
  return bytes;
}
async function letterKey(pass, salt) {
  if (!globalThis.crypto?.subtle) throw Error('请用新版浏览器在本机或 HTTPS 页面打开。');
  const src = await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},src,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function seal(data, pass) {
  const salt=crypto.getRandomValues(new Uint8Array(16)), iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await letterKey(pass,salt);
  const result=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(data)));
  return {locked:true,v:1,salt:binary64(salt),iv:binary64(iv),payload:binary64(new Uint8Array(result))};
}
async function unseal(data, pass) {
  if (data.v!==1 || !data.locked) throw Error('不支持的信件格式');
  const key=await letterKey(pass,bytes64(data.salt));
  const out=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes64(data.iv)},key,bytes64(data.payload));
  return JSON.parse(new TextDecoder().decode(out));
}
