const draftLimit=24*1024*1024;
const draftStatus=message=>{$('draftStatus').textContent=message};
function draftRecord(){
 return {format:'evening-letter-draft',version:1,savedAt:new Date().toISOString(),letter:read()};
}
function parseDraft(record){
 if(record?.format!=='evening-letter-draft'||record.version!==1)throw Error('请使用晚风邮局下载的草稿备份文件。');
 return clean(record.letter,true);
}
function restoreDraft(record){
 const data=parseDraft(record);
 if(!confirm('载入草稿会替换当前表单。继续吗？'))return;
 reset(data);
 draftStatus('草稿已载入。发布前可重新设置开信口令。');
}
function signedBackup(record){
 const body=new TextEncoder().encode(JSON.stringify(record));
 if(body.byteLength>draftLimit)throw Error('备份超过 24 MiB，请减少照片。');
 return body;
}
async function localDraft(record){
 const db=await new Promise((resolve,reject)=>{
  const request=indexedDB.open('evening-letter-editor',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('drafts');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(Error('浏览器无法打开本机草稿。'));
 });
 try{
  return await new Promise((resolve,reject)=>{
   const transaction=db.transaction('drafts',record?'readwrite':'readonly');
   const store=transaction.objectStore('drafts');
   const request=record?store.put(record,'latest'):store.get('latest');
   transaction.oncomplete=()=>resolve(request.result);
   transaction.onabort=transaction.onerror=()=>reject(Error('浏览器没有完成读写，请用文件备份。'));
  });
 }finally{db.close()}
}
function draftAction(action){
 return async()=>{
  if(waiting){draftStatus('请等待当前操作完成。');return}
  lock(1);
  try{await action()}
  catch(e){draftStatus(e.message||'草稿操作失败。')}
  finally{lock(-1)}
 };
}
$('saveLocalDraft').onclick=draftAction(async()=>{
 await localDraft(draftRecord());
 draftStatus('已保存到此浏览器。');
});
$('loadLocalDraft').onclick=draftAction(async()=>{
 const saved=await localDraft();
 if(!saved)throw Error('这个浏览器里还没有保存的草稿。');
 restoreDraft(saved);
});
$('exportDraft').onclick=draftAction(()=>{
 const bytes=signedBackup(draftRecord());
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/json'}));
 const link=document.createElement('a');
 link.href=url;
 link.download='晚风邮局草稿-'+new Date().toISOString().slice(0,10)+'.json';
 document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),60000);
 draftStatus('已请求下载草稿备份。请确认文件已保存。');
});
$('chooseDraft').onclick=()=>$('draftFile').click();
$('draftFile').onchange=async event=>{
 const file=event.target.files[0];
 event.target.value='';
 if(!file)return;
 await draftAction(async()=>{
  if(file.size>draftLimit)throw Error('备份超过 24 MiB。');
  restoreDraft(JSON.parse(await file.text()));
 })();
};
function openPublishedDraft(html){
 const match=html.match(/<script\s+type="application\/json"\s+id="letter-data"\s*>([\s\S]*?)<\/script>/);
 if(!match)throw Error('线上页面没有可读取的信件数据。');
 importPublishedData(JSON.parse(match[1]));
}
function importPublishedData(data){
 old=data.locked===true?data:clean(data);
 $('importRow').hidden=!old.locked;
 $('importError').hidden=true;
 $('openDlg').showModal();
 if(old.locked)$('importPass').focus();
}
function bindGitHubStorage({githubHeaders,githubRequest,githubAccount,githubBusy}){
 const repository='https://api.github.com/repos/gkaoe/evening-letter-backups';
 const endpoint=repository+'/contents/latest-draft.json';
 const vaultKey='evening-letter-token-vault-v1';
 const vaultStatus=message=>{$('tokenVaultStatus').textContent=message};
 async function privateDraftRepository(headers){
  const result=await githubRequest(repository,{headers});
  if(!result.ok)throw Error('无法打开私有备份仓库。请在令牌配置中选中 evening-letter-backups，授予 Contents 读写权限。');
  const repo=await result.json();
  if(repo.private!==true)throw Error('备份仓库必须保持私有。请先检查 GitHub 上的可见性。');
  return repo.default_branch;
 }
 function githubDraft(action){
  return draftAction(async()=>{
   githubBusy(true);
   try{
    const headers=githubHeaders();
    const branch=await privateDraftRepository(headers);
    await action(headers,branch);
   }finally{githubBusy(false)}
  });
 }
 $('saveGitHubDraft').onclick=githubDraft(async(headers,branch)=>{
  const record=draftRecord();
  const content=binary64(signedBackup(record));
  if(!confirm('保存本次草稿到 GitHub 私有仓库？'))return;
  const current=await githubRequest(endpoint+'?ref='+encodeURIComponent(branch),{headers:{...headers,Accept:'application/vnd.github.object+json'}});
  let sha;
  if(current.ok){
   sha=(await current.json()).sha;
   if(!/^[a-f0-9]{40}$/.test(sha))throw Error('没有取得云端草稿的当前版本，请重试。');
  }else if(current.status!==404)throw Error('无法读取云端草稿版本（HTTP '+current.status+'）。');
  const saved=await githubRequest(endpoint,{
   method:'PUT',headers:{...headers,'Content-Type':'application/json'},
   body:JSON.stringify({message:'Save private Evening Letter draft',branch,content,sha})
  });
  if(saved.status===409)throw Error('另一台设备改了草稿，请先读取那一版。');
  if(!saved.ok)throw Error('云端保存失败（HTTP '+saved.status+'）。请确认私有仓库的 Contents 权限允许写入。');
  draftStatus('已保存到 GitHub 私有仓库。可以换设备恢复。');
 });
 $('loadGitHubDraft').onclick=githubDraft(async(headers,branch)=>{
  const result=await githubRequest(endpoint+'?ref='+encodeURIComponent(branch),{headers:{...headers,Accept:'application/vnd.github.raw+json'}});
  if(result.status===404)throw Error('私有仓库还没有草稿，或令牌无法读取该文件。');
  if(!result.ok)throw Error('读取云端草稿失败（HTTP '+result.status+'）。');
  restoreDraft(await result.json());
 });
 $('loadPublished').onclick=draftAction(async()=>{
  const result=await fetch('/evening-letter/',{cache:'no-store'});
  if(!result.ok)throw Error('无法读取 GitHub 已发布的信。');
  openPublishedDraft(await result.text());
  draftStatus('请确认载入已发布版本。加密信件需要开信口令。');
 });
 $('loadOriginalLetter').onclick=githubDraft(async(headers,branch)=>{
  const url=repository+'/contents/original-site-letter.json?ref='+encodeURIComponent(branch);
  const result=await githubRequest(url,{headers:{...headers,Accept:'application/vnd.github.raw+json'}});
  if(!result.ok)throw Error('私有仓库里没有可读取的原站信件，或令牌没有读取权限。');
  importPublishedData(await result.json());
  draftStatus('请用原站的开信口令恢复。当前表单会在确认后替换。');
 });
 function vaultAction(action){
  return async()=>{
   githubBusy(true);
   try{await action()}
   catch(e){vaultStatus(e.message||'令牌保险箱操作失败。')}
   finally{githubBusy(false)}
  };
 }
 $('saveTokenVault').onclick=vaultAction(async()=>{
  const password=val('tokenVaultPassword');
  if(password.length<12||!password.trim())throw Error('请设置至少 12 位的独立保险箱密码。');
  const headers=githubHeaders();
  await githubAccount(headers);
  if(localStorage.getItem(vaultKey)&&!confirm('替换这个浏览器中已保存的令牌？'))return;
  const vault=await seal({token:headers.Authorization.slice(7)},password);
  localStorage.setItem(vaultKey,JSON.stringify(vault));
  $('tokenVaultPassword').value='';
  vaultStatus('令牌已加密保存在此浏览器。');
 });
 $('openTokenVault').onclick=vaultAction(async()=>{
  const raw=localStorage.getItem(vaultKey);
  if(!raw)throw Error('此浏览器没有已保存的令牌。');
  let saved;
  try{saved=await unseal(JSON.parse(raw),val('tokenVaultPassword'))}
  catch{throw Error('无法解锁令牌，请核对保险箱密码。');}
  $('githubToken').value=saved.token;
  $('tokenVaultPassword').value='';
  vaultStatus('令牌已解锁，可验证、备份和发布。');
 });
 $('forgetTokenVault').onclick=()=>{
  localStorage.removeItem(vaultKey);
  $('githubToken').value=$('tokenVaultPassword').value='';
  vaultStatus('已删除此浏览器保存的令牌。');
 };
}

