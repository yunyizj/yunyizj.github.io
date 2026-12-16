import {makeSummary,summaryHTML} from './summary.js?v=31';
import {specialQuestion,types,generate,initialQuestions,mysteryQuestion,defaultQuestions,insertSpecial,specialSizes,allowedSpecialSizes,defaultSpecialPairs,specialEligible} from './quiz.js?v=35';
import {$,app,esc,roomCode,validRoom,blank,fmt,groupLabel,sortEntries,toast,question,lightButtons,boardHTML,normalizeBoards,tick,settleRound,colors,letters,optionContent,choiceOptions,trialAllowed} from './common.js?v=23';
import {init,online,uid,clock,stamp,watch,read,write,patch,transact} from './transport.js?v=4';
let room,root,state,unsubscribe,settings={questions:defaultQuestions(),specialPairs:defaultSpecialPairs(),specialConfigured:true},light=7,busy=false,qrUrl='',qrElement=null,showScore=false,focusMode=false,settingsPending=0,settingsQueue=Promise.resolve();
let specialOpen=false,activePlan=null;
let mysteryOpen=false,customOpen=false,school='LSJH',className='801',zoomGroup=null,zoomLight=7;
let author={type:'puzzle',size:3,count:1,points:10,duration:90,studentLight:false,trialAt:0,practice:false,lightCount:0,advanced:false,lamp:0,prompt:'',options:['','','',''],answer:0};
const meta=()=>state?.meta,groups=()=>state?.groups||{},entries=()=>state?.entries?.[meta()?.round?.rid]||{};
const getPlan=()=>settings.questions||[];
const totalQuestions=()=>getPlan().length;
const specialCount=()=> (settings.specialPairs||[]).length;
const availableSpecial=()=>getPlan().filter(specialEligible).length;
const canStart=()=>Object.keys(groups()).length>0&&totalQuestions()>0&&specialCount()<=availableSpecial();
const unique=q=>({...q,uid:roomCode().slice(0,16)});

const p=(x='')=>`rooms/${room}${x?'/'+x:''}`;
function ordered(){return Object.entries(entries()).filter(([,e])=>Number.isFinite(e.submittedAt)).sort(sortEntries)}
function enrolled(){return Object.keys(meta()?.roster||{})}
function allDone(){return enrolled().length>0&&enrolled().every(id=>Number.isFinite(entries()[id]?.submittedAt))}
async function run(fn){if(busy)return;busy=true;try{await fn()}catch(e){console.error(e);toast('操作失敗：'+(e.code||e.message||'請檢查連線'))}finally{busy=false}}
async function closeRound(){if(meta()?.phase!=='play')return;const rid=meta().round.rid,at=clock();await transact(p(),s=>settleRound(s,rid,at));light=meta()?.round?.conditions?.[0]?.light??7;render()}
function auto(){if(!busy&&meta()?.phase==='play'&&(allDone()||(!meta().round.mystery&&clock()>=meta().round.endAt)))run(closeRound)}
function snapshot(s){const oldPhase=meta()?.phase,oldRound=meta()?.round?.rid;state=s;if(!s){app.innerHTML='<div class="panel">找不到房間</div>';return}if(!settingsPending){if(s.authorSettings?.version>=7||s.authorSettings?.questions)settings={specialConfigured:true,preview:s.authorSettings.preview||null,specialPairs:s.authorSettings.specialPairs||(s.authorSettings.specialConfigured?[]:defaultSpecialPairs()),questions:(s.authorSettings.questions||[]).map(q=>({...q,studentLight:q.studentLight!==false}))};else if(meta()?.settings&&!settings.questions?.every(q=>q.uid))settings={questions:initialQuestions(meta().settings).map(unique),specialPairs:defaultSpecialPairs(),specialConfigured:true};if(!$('#author-form')){const mq=settings.questions.find(q=>q.mystery);school=mq?.school||'LSJH';className=mq?.className||'801'}}if(meta()?.phase==='lobby'&&oldPhase==='lobby'&&!waiting&&$('#author-form')){const count=$('#group-count'),chips=$('#group-chips'),start=$('[data-act="start"]');if(count)count.textContent='已加入 · '+Object.keys(groups()).length+' 組';if(chips)chips.innerHTML=groupChips();if(start){start.disabled=!canStart();start.textContent='開始遊戲'}}else if(!(oldPhase==='play'&&meta()?.phase==='play'&&oldRound===meta()?.round?.rid&&refreshLive()))render();auto()}
function create(){
 unsubscribe?.();unsubscribe=null;waiting=false;room=null;activePlan=null;chosen='';
 sessionStorage.removeItem('cl-room');history.replaceState(null,'',location.pathname);
 $('#roomtag').textContent='';settings={questions:defaultQuestions().map(unique),specialPairs:defaultSpecialPairs(),specialConfigured:true};
 state={meta:{phase:'lobby'}};render()
}
async function enter(){
 if(!totalQuestions()||specialCount()>availableSpecial())return;$('#toast').hidden=true;
 if(room){await settingsQueue;waiting=true;render();return}
 room=roomCode();root=p();try{await write(root,{owner:uid,authorSettings:{...settings,version:8},meta:{phase:'lobby',createdAt:stamp()}});sessionStorage.setItem('cl-room',room);waiting=true;connect()}catch(e){room=null;throw e}}
function connect(){unsubscribe?.();$('#roomtag').textContent='房間 '+room.slice(0,6).toUpperCase();history.replaceState(null,'','?room='+room);unsubscribe=watch(p(),snapshot,e=>{console.error(e);app.innerHTML='<div class="panel">無法讀取房間 <button data-act="new">新房間</button></div>'})}
function saveSettings(rerender=true){projectedPlan();if(!room){if(rerender)render();return Promise.resolve()}const dest=p('authorSettings'),copy=JSON.parse(JSON.stringify(settings));settingsPending++;settingsQueue=settingsQueue.catch(()=>{}).then(()=>write(dest,{...copy,version:8})).catch(e=>{toast('設定儲存失敗：'+(e.code||e.message));throw e}).finally(()=>settingsPending--);if(rerender)render();return settingsQueue}
function qr(){const link=new URL('student.html',location.href);link.search='?room='+room+'&v=35';return link.href}
function drawQR(){const el=$('#qrbox');if(!el)return;const url=qr();if(qrUrl===url&&qrElement){el.append(qrElement);return}qrElement=document.createElement('div');el.append(qrElement);qrUrl=url;if(window.QRCode&&location.protocol!=='file:'){new QRCode(qrElement,{text:url,width:220,height:220,correctLevel:QRCode.CorrectLevel.M})}else{qrElement.textContent='QR Code 未載入'} }
function groupChips(){return Object.entries(groups()).map(([id,x])=>`<span class="chip">${esc(groupLabel(x))} <button data-remove="${esc(id)}" aria-label="移除">×</button></span>`).join('')}
function openQR(){if(document.querySelector('.qr-overlay'))return;const cover=document.createElement('div');cover.className='qr-overlay';cover.setAttribute('role','dialog');cover.setAttribute('aria-label','掃碼加入');cover.innerHTML='<button class="qr-close" aria-label="關閉">×</button><div class="qr-large"></div>';document.body.append(cover);const sz=Math.max(180,Math.min(650,window.innerWidth-65,window.innerHeight-65));new QRCode(cover.querySelector('.qr-large'),{text:qr(),width:sz,height:sz,correctLevel:QRCode.CorrectLevel.M});cover.addEventListener('click',()=>cover.remove());const escape=e=>{if(e.key==='Escape'){cover.remove();document.removeEventListener('keydown',escape)}};document.addEventListener('keydown',escape);}
function sel(name,opts,value){return `<select data-author="${name}">${opts.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(t)}</option>`).join('')}</select>`}
function numberField(name,title,v,min,max){return `<label>${title}<input data-author="${name}" type="number" min="${min}" max="${max}" value="${esc(v)}"></label>`}
function trialField(q,index=null){
 const scope=index===null?'author':String(index),mode=q.studentLight!==false?'always':Number(q.trialAt)>0&&!q.mystery?'late':'never';
 const attr=index===null?'data-author="trialAt"':`data-round="${index},trialAt"`;
 return `<div class="trial-setting"><label class="field-caption" for="trial-${scope}">試打光</label><select id="trial-${scope}" data-trial-mode="${scope}"><option value="always" ${mode==='always'?'selected':''}>全程開放</option><option value="never" ${mode==='never'?'selected':''}>不開放</option>${q.mystery?'':`<option value="late" ${mode==='late'?'selected':''}>倒數開放</option>`}</select>${mode==='late'?`<label class="trial-seconds">剩餘 <input type="number" ${attr} min="1" max="3600" value="${esc(q.trialAt||15)}" aria-label="剩餘幾秒開放試打光"> 秒開放</label>`:''}</div>`;
}
function authorForm(){const a=author,custom=a.type==='custom',puzzle=a.type==='puzzle';return `<div id="author-form"><div class="row between" style="margin-bottom:12px"><h2>出題</h2><button data-act="paint">＋ 自訂色塊</button></div><div class="author-fields"><label class="field-type">題型${sel('type',Object.entries(types),a.type)}</label>${custom?'':`<label>格數${sel('size',[[3,'3 × 3'],[4,'4 × 4'],[5,'5 × 5']],a.size)}</label>${puzzle?`<label>色光數量${sel('lightCount',[[0,'自動'],[1,'單色光'],[2,'雙色光']],a.lightCount)}</label>`:a.type==='lamp'?'':`<label>色光${sel('lamp',[[0,'自動'],...allLamps.map(c=>[c,colors[c][0]+'光'])],a.lamp)}</label>`}${numberField('count','題數',a.count,1,18)}`}${numberField('duration','時間（秒）',a.duration,1,3600)}${numberField('points','配分',a.points,0,999)}</div><div class="author-options">${puzzle?trialField(a):''}${puzzle?`<label class="practice-check advanced-check"><input type="checkbox" data-author="advanced" ${a.advanced?'checked':''}>進階題</label>`:''}<label class="practice-check"><input type="checkbox" data-author="practice" ${a.practice?'checked':''}>練習題（不計分）</label></div>${custom?`<div class="row" style="margin-top:12px"><button data-act="custom-toggle">${customOpen?'隱藏自訂題目':'編輯自訂題目'}</button></div>`:''}${custom&&customOpen?`<div class="custom-author stack"><label>題目<input data-author="prompt" maxlength="250" value="${esc(a.prompt)}"></label><div class="settings">${a.options.map((v,i)=>`<label>選項 ${letters[i]}<input data-option-text="${i}" maxlength="120" value="${esc(v)}"></label>`).join('')}</div><label>正確選項 ${sel('answer',letters.map((x,i)=>[i,x]),a.answer)}</label></div>`:''}<div class="author-actions"><button class="primary" data-act="add" ${custom&&!customOpen?'disabled':''}>新增題目</button></div><details class="mystery-settings" id="mystery-details" ${mysteryOpen?'open':''}><summary>神秘關卡</summary><div class="mystery-fields"><label>學校縮寫<input id="school" maxlength="6" value="${esc(school)}"></label><label>班級<input id="class-name" maxlength="6" value="${esc(className)}"></label><button data-act="mystery">${getPlan().some(q=>q.mystery)?'更新神秘關卡':'新增神秘關卡'}</button></div></details>${specialForm()}</div>`}
function specialForm(){return `<details id="special-details" class="mystery-settings" ${specialOpen?'open':''}><summary>特定字詞 · ${(settings.specialPairs||[]).length} 組</summary><div class="special-pairs">${(settings.specialPairs||[]).map((p,i)=>`<div class="special-pair"><span>${i+1}</span><label>紅光<input maxlength="1" data-special="${i},red" value="${esc(p.red)}"></label><label>藍光<input maxlength="1" data-special="${i},blue" value="${esc(p.blue)}"></label><button data-special-delete="${i}">刪除</button><div class="special-sizes">${specialSizes(p.red,p.blue).map(n=>`<label><input type="checkbox" data-special-size="${i},${n}" ${allowedSpecialSizes(p).includes(n)?'checked':''}>${n} × ${n}</label>`).join('')}</div></div>`).join('')}<button data-act="special-add">新增組</button></div></details>`}
const expandedPatterns=new Set();
function projectedPlan(){
 const qs=getPlan(),pairs=settings.specialPairs||[];
 if(!pairs.length||pairs.length>availableSpecial())return qs;
 const key=JSON.stringify([pairs,qs.filter(specialEligible).map(q=>[q.uid,q.n]).sort()]);
 if(settings.preview?.key!==key){
  const targets={};
  insertSpecial(qs,pairs).forEach((q,i)=>{
   if(q.specialOrder!=null)targets[qs[i].uid]=[q.specialOrder,q.n]
  });
  settings.preview={key,targets}
 }
 return qs.map(q=>{
  const slot=settings.preview.targets?.[q.uid];
  if(!slot)return q;
  const [i,n]=slot,p=pairs[i];
  return {...specialQuestion(p.red,p.blue,i,n),uid:q.uid,duration:q.duration,points:q.points,bonus:q.bonus??5,studentLight:q.studentLight,trialAt:q.trialAt||0}
 })
}
function patternPreview(q){
 if(q.kind==='choice')return question(q);
 return `<div class="target-strip ${q.boards>1?'many':''}">${q.conditions.map(c=>`<div class="target-item">
 <span><i style="background:${colors[c.light][1]}"></i>${colors[c.light][0]}光</span>
 <div class="mask-set" style="--count:${q.boards}">${c.masks.map(m=>`<div class="target-grid" style="--size:${q.n}" role="img" aria-label="${colors[c.light][0]}光圖案">${m.map(v=>`<i style="background:${colors[q.advanced?v:v?c.light:0][1]}"></i>`).join('')}</div>`).join('')}</div>
 </div>`).join('')}</div>`
}
app.addEventListener('click',event=>{
 const button=event.target.closest('[data-pattern-toggle]');
 if(!button)return;
 const id=button.dataset.patternToggle,open=!expandedPatterns.has(id);
 if(open)expandedPatterns.add(id);else expandedPatterns.delete(id);
 button.setAttribute('aria-expanded',String(open));
 document.getElementById(button.getAttribute('aria-controls')).hidden=!open;
});
function roundList(){
 const projected=projectedPlan();
 return `<div class="row between plan-heading"><h2>題目 · ${getPlan().length} 題</h2>${specialCount()>availableSpecial()?`<span class="muted special-count">特定字詞還需 ${specialCount()-availableSpecial()} 題一般拼色塊</span>`:''}<div class="row"><button data-act="default-questions">恢復預設</button><button data-act="clear-questions" ${getPlan().length?'':'disabled'}>清空</button></div></div><div class="round-list">${getPlan().map((q,i)=>{
 const preview=projected[i],open=expandedPatterns.has(q.uid),size=preview.gridSize??preview.n;
 const name=q.mystery?'神秘關卡':q.type==='drawn'?'自訂色塊':preview.specialOrder!=null?'特定字詞':types[q.type]||'拼色塊';
 return `<article class="round-config question-config fold" data-sort-index="${i}">
 <div class="round-heading">
 <button type="button" class="drag-handle" data-sort-handle="${i}" aria-label="拖曳調整第 ${i+1} 題順序" title="拖曳調整順序；鍵盤可用 Alt 加上下方向鍵">⠿</button>
 <button type="button" class="target-toggle" data-pattern-toggle="${esc(q.uid)}" aria-controls="target-${i}" aria-expanded="${open}">
 <span class="round-index">${String(i+1).padStart(2,'0')}</span>
 <strong>${q.practice?'練習 · ':''}${q.advanced&&q.type!=='drawn'?'進階 · ':''}${name}${q.type==='custom'?'':` <small>${size} × ${size}</small>`}</strong>
 <span class="quick">${q.mystery?'不限時':q.duration+' 秒'} · ${q.practice?'不計分':q.points+' 分'}</span>
 <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 7L9 12L14 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
 <div class="row round-actions"><button data-edit-question="${i}">編輯</button><button data-delete-question="${i}">刪除</button></div></div>
 <div id="target-${i}" class="target-details" ${open?'':'hidden'}>${patternPreview(preview)}
<div class="round-fields">${q.mystery?'<div class="round-time"><span class="field-caption">時間</span><span>不限時</span></div>':`<label>時間（秒）<input type="number" min="1" max="3600" data-round="${i},duration" value="${q.duration}"></label>`}<label>配分<input type="number" min="0" max="999" data-round="${i},points" value="${q.points??10}"></label>${q.kind!=='choice'?trialField(q,i):''}<label class="practice-check"><input type="checkbox" data-round="${i},practice" ${q.practice?'checked':''}>不計分</label></div></div></article>`
 }).join('')||'<span class="muted">尚未出題</span>'}</div>`
}
function editQuestion(index){
 if(meta()?.phase!=='lobby')return;
 const original=getPlan()[index];if(!original)return;
 const q=JSON.parse(JSON.stringify(original));
 const d=document.createElement('dialog');d.className='panel edit-dialog';d.style.cssText='width:min(540px,94vw);max-height:88dvh;overflow:auto;color:inherit;background:var(--panel,#1b2435);border:1px solid #627086;border-radius:14px;padding:20px;';
 const type=q.mystery?'mystery':q.type||'puzzle',size=q.gridSize??q.n,mode=q.studentLight!==false?'always':q.trialAt>0?'late':'never';
 const select=(name,opts,value)=>`<select name="${name}">${opts.map(([v,t])=>`<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
 const number=(name,title,value,min,max)=>`<label>${title}<input name="${name}" type="number" min="${min}" max="${max}" value="${esc(value)}" required></label>`;
 d.innerHTML=`<form class="stack"><div class="row between edit-heading"><h2>編輯第 ${index+1} 題</h2><button type="button" data-cancel aria-label="關閉">×</button></div><div class="author-fields"><label>題型${select('type',q.mystery?[['mystery','神秘關卡']]:type==='custom'?[['custom',types.custom]]:Object.entries(types).filter(([k])=>k!=='custom'),type)}</label><div data-edit-size><label>格數${select('size',[[3,'3 × 3'],[4,'4 × 4'],[5,'5 × 5']],size)}</label></div><div data-edit-count><label>色光數量${select('lightCount',[[1,'單色光'],[2,'雙色光']],q.conditions?.length||1)}</label></div><div data-edit-lamp><label>色光${select('lamp',[[0,'自動'],...allLamps.map(c=>[c,colors[c][0]+'光'])],q.lamp??0)}</label></div>${q.mystery?`<label>學校縮寫<input name="school" maxlength="6" value="${esc(q.school||'LSJH')}"></label><label>班級<input name="className" maxlength="6" value="${esc(q.className||'801')}"></label>`:number('duration','時間（秒）',q.duration||90,1,3600)}${number('points','配分',q.points??10,0,999)}</div><div data-edit-trial class="trial-setting"><label>試打光${select('trialMode',[['never','不開放'],['always','全程開放'],...(!q.mystery?[['late','倒數開放']]:[])],mode)}</label><div data-edit-seconds>${number('trialAt','剩餘幾秒開放',q.trialAt||15,1,3600)}</div></div><div class="row edit-checks"><label data-edit-advanced class="practice-check"><input name="advanced" type="checkbox" ${q.advanced?'checked':''}>進階題</label><label class="practice-check"><input name="practice" type="checkbox" ${q.practice?'checked':''}>練習題（不計分）</label></div><div class="row edit-footer"><button type="button" data-cancel>取消</button><button type="submit" class="primary">儲存</button></div></form>`;
 const f=d.querySelector('form'),field=n=>f.elements.namedItem(n),val=n=>field(n)?.value;
 function refresh(){const t=val('type'),puzzle=t==='puzzle',trial=puzzle||t==='mystery';for(const [name,visible] of [['size',!['custom','mystery'].includes(t)],['count',puzzle],['lamp',['predict','reflector'].includes(t)],['trial',trial],['seconds',trial&&val('trialMode')==='late'],['advanced',puzzle]]){const el=d.querySelector('[data-edit-'+name+']');el.hidden=!visible;el.style.display=visible?'':'none';if(name!=='trial')el.querySelectorAll('input,select').forEach(x=>x.disabled=!visible)}field('points').disabled=field('practice').checked;}
 f.addEventListener('change',refresh);d.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>d.close());d.addEventListener('close',()=>d.remove());
 f.addEventListener('submit',e=>{e.preventDefault();try{if(meta()?.phase!=='lobby')throw Error('遊戲已開始');const i=getPlan().findIndex(v=>v.uid===q.uid);if(i<0)throw Error('題目已移除');const t=val('type'),n=Number(val('size')),count=Number(val('lightCount')),advanced=field('advanced').checked,lamp=Number(val('lamp')),practice=field('practice').checked;let next=q;
 if(q.mystery){if(val('school').trim().toUpperCase()!==q.school||val('className').trim().toUpperCase()!==q.className)next=mysteryQuestion(val('school'),val('className'));}
 else if(t!==type||(t!=='custom'&&n!==size)||(t==='puzzle'&&(count!==q.conditions?.length||advanced!==!!q.advanced))||(['predict','reflector'].includes(t)&&lamp!==Number(q.lamp??0))){next=generate({type:t,size:n,count:1,lightCount:count,advanced,lamp,offset:i})[0];}
 const trial=t==='puzzle'||t==='mystery',m=trial?val('trialMode'):'never';settings.questions[i]={...next,uid:q.uid,points:Number(val('points')),practice,duration:q.mystery?0:Number(val('duration')),studentLight:m==='always',trialAt:m==='late'?Number(val('trialAt')):0};if(q.mystery){school=settings.questions[i].school;className=settings.questions[i].className;}d.close();saveSettings().catch(()=>{});}catch(err){toast(err.message)}});
 document.body.append(d);refresh();d.showModal();
}

let waiting=false, libraryUser=null, cloud, chosen='', lists={},loading=false;
const localKey='cl-plans-v32';
const localPlans=()=>JSON.parse(localStorage.getItem(localKey)||'{}');
async function initCloud(){
 if(!online)return;
 const base='https://www.gstatic.com/firebasejs/10.14.1/';
 const [a,b,c]=await Promise.all(['app','auth','database'].map(n=>import(base+'firebase-'+n+'.js')));
 const app2=a.initializeApp(window.FIREBASE_CONFIG,'teacher-plans');
 const auth=b.initializeAuth(app2,{popupRedirectResolver:b.browserPopupRedirectResolver,persistence:[b.browserSessionPersistence,b.inMemoryPersistence]});
 await auth.authStateReady();
 cloud={auth,b,c,db:c.getDatabase(app2)};
 libraryUser=auth.currentUser;
}
function shelf(){
 return `<div class="row between" id="shelf"><div class="row"><select id="saved" aria-label="已存關卡" ${loading?'disabled':''}><option value="">${loading?'載入中…':libraryUser?'雲端關卡':'本機關卡'}</option>${Object.entries(lists).sort((a,b)=>b[1].time-a[1].time).map(([k,v])=>`<option value="${esc(k)}" ${chosen===k?'selected':''}>${esc(v.name)}（${v.plan.questions.length} 題）</option>`).join('')}</select><button data-act="loadPlan" ${chosen?'':'disabled'}>載入</button><button data-act="savePlan" ${loading?'disabled':''}>儲存</button>${chosen?'<button data-act="deletePlan">刪除</button>':''}</div><div class="row">${libraryUser?esc(libraryUser.displayName||libraryUser.email):''}${online?`<button data-act="auth" ${cloud?'':'disabled'}>${libraryUser?'登出':'Google 登入'}</button>`:''}</div></div>`
}
function redrawShelf(){if($('#shelf'))$('#shelf').outerHTML=shelf()}
const cloudRef=(id='')=>cloud.c.ref(cloud.db,'teacherPlans/'+libraryUser.uid+(id?'/'+id:''));
async function fetchPlans(){
 loading=true;chosen='';lists={};redrawShelf();
 try{
 if(libraryUser){
 const raw=(await cloud.c.get(cloudRef())).val()||{};
 for(const [k,v] of Object.entries(raw))lists[k]=JSON.parse(v)
 }else lists=localPlans()
 }catch(e){toast('無法讀取雲端關卡，請確認資料庫規則');console.error(e)}
 finally{loading=false;redrawShelf()}
}
async function shelfAction(a){
 if(a==='auth'){
 if(libraryUser)await cloud.b.signOut(cloud.auth);
 else await cloud.b.signInWithPopup(cloud.auth,new cloud.b.GoogleAuthProvider());
 libraryUser=cloud.auth.currentUser;await fetchPlans();return
 }
 const item=lists[chosen];
 if(a==='loadPlan'){
 if(!item||!confirm('載入「'+item.name+'」並取代目前編輯的關卡？'))return;
 expandedPatterns.clear();settings=structuredClone(item.plan);school=getPlan().find(q=>q.mystery)?.school||'LSJH';className=getPlan().find(q=>q.mystery)?.className||'801';
 await saveSettings();return
 }
 let id=chosen,value=null;
 if(a==='savePlan'){
 if(!totalQuestions())return toast('請先新增題目');
 const name=prompt('關卡列表名稱',item?.name||'')?.trim();if(!name)return;
 if(name.length>60)return toast('名稱限 60 字');
 id=Object.keys(lists).find(k=>lists[k].name===name)||roomCode();
 if(lists[id]&&!confirm('覆蓋「'+name+'」？'))return;
 value={name,time:Date.now(),plan:structuredClone(settings)}
 }else if(!item||!confirm('刪除「'+item.name+'」？'))return;
 if(libraryUser)await cloud.c.set(cloudRef(id),value?JSON.stringify(value):null);
 const updated={...lists};if(value)updated[id]=value;else delete updated[id];
 if(!libraryUser)localStorage.setItem(localKey,JSON.stringify(updated));
 lists=updated;chosen=value?id:'';redrawShelf();toast(value?(libraryUser?'已儲存至雲端':'已儲存至本機'):'已刪除')
}
const allLamps=[1,2,4,3,5,6,7];
function drawnStock(n,conditions){
 const stock=Array(8).fill(0);
 for(let i=0;i<n*n;i++){
  const choices=[0,1,2,3,4,5,6,7].filter(c=>conditions.every(k=>(c&k.light)===k.masks[0][i]));
  if(!choices.length)throw Error('兩種色光的圖案無法同時呈現');
  choices.sort((a,b)=>stock[a]-stock[b]||a-b);stock[choices[0]]++;
 }
 if(stock[7]===n*n)throw Error('請保留至少一格非白色的圖案');
 const spare=[1,2,4,3,5,6,0].filter(c=>stock[c]).sort((a,b)=>stock[a]-stock[b]).slice(0,2);
 for(const c of spare)stock[c]++;
 return stock
}
function paint(index=-1){
 const old=getPlan()[index];if(!old&&totalQuestions()>=100)return toast('最多 100 題');
 let n=old?.n||5,lamps=old?old.conditions.map(c=>c.light):[1,4];
 if(!lamps[1])lamps[1]=0;
 let inks=lamps.slice(),brush=null;
 let cells=Array.from({length:n*n},(_,i)=>old?old.conditions.reduce((v,c)=>v|(old.advanced?c.masks[0][i]:c.masks[0][i]?c.light:0),0):0);
 const d=document.createElement('dialog');d.className='paint';document.body.append(d);
 d.onclose=()=>d.remove();
 function draw(){
 d.innerHTML=`<div class="row between"><h2>自訂色塊</h2><select id="size" aria-label="格數">${[3,4,5].map(i=>`<option value="${i}" ${n===i?'selected':''}>${i} × ${i}</option>`).join('')}</select></div>
 <div class="patterns">${lamps.map((l,j)=>`<div><select aria-label="第 ${j+1} 種色光" data-lamp="${j}">${(j?[0,...allLamps]:allLamps).map(x=>`<option value="${x}" ${l===x?'selected':''}>${x?colors[x][0]+'光':'不使用'}</option>`).join('')}</select>
 ${l?`<div class="pixels" style="--n:${n}">${cells.map((v,i)=>`<button data-pixel="${j},${i}" aria-label="第 ${Math.floor(i/n)+1} 列第 ${i%n+1} 格" style="background:${colors[v&l][1]}" aria-pressed="${!!(v&l)}"></button>`).join('')}</div>
 ${(l&(l-1))?`<div class="inks" aria-label="筆刷顏色">${[l,...allLamps.filter(x=>x!==l&&(x&l)===x),0].map(x=>`<button data-ink="${j},${x}" title="${colors[x][0]}" aria-label="${colors[x][0]}色筆刷" aria-pressed="${x===inks[j]}"><i style="background:${colors[x][1]}"></i></button>`).join('')}</div>`:''}`:''}</div>`).join('')}</div>
 ${lamps[0]&lamps[1]?'<p class="muted sync-info">兩種光共有的顏色會同步更新。</p>':''}
 <p id="draw-error" role="alert" hidden></p><div class="row"><button id="erase">清空圖案</button><button style="margin-left:auto" id="cancel">取消</button><button class="primary" id="apply">${old?'套用':'加入關卡'}</button></div>`;
 d.querySelector('#size').onchange=e=>{
 const next=+e.target.value;
 cells=Array.from({length:next*next},(_,i)=>i%next<n?cells[Math.floor(i/next)*n+i%next]||0:0);n=next;draw()
 };
 d.querySelectorAll('[data-lamp]').forEach(el=>el.onchange=()=>{
 const j=+el.dataset.lamp,l=+el.value,prev=lamps[j],other=lamps[1-j];
 if(l&&l===other){
  lamps[1-j]=prev||allLamps.find(x=>x!==l);
  inks[1-j]=lamps[1-j]
 }else{
  cells=cells.map(v=>(v&other)|((v&prev)?(l&~other):0))
 }
 lamps[j]=l;inks[j]=l;draw()
 });
 d.querySelectorAll('[data-ink]').forEach(el=>el.onclick=()=>{
 const [j,x]=el.dataset.ink.split(',').map(Number);inks[j]=x;
 for(const b of el.parentNode.children)b.setAttribute('aria-pressed',String(b===el))
 });
 d.querySelector('#erase').onclick=()=>{cells.fill(0);draw()};
 d.querySelector('#cancel').onclick=()=>d.close();
 d.querySelector('#apply').onclick=()=>{
 const conditions=lamps.filter(Boolean).map(light=>({light,text:'自訂圖案',masks:[cells.map(c=>c&light)]}));
 const q={...(old||unique({points:10,bonus:5,duration:90,practice:false,studentLight:false,trialAt:0})),type:'drawn',kind:'puzzle',advanced:true,n,boards:1,conditions};
 q.id=q.uid;
 try{q.stock=drawnStock(n,conditions)}catch(e){const m=d.querySelector('#draw-error');m.hidden=false;m.textContent=e.message;return}
 if(old)settings.questions[index]=q;else settings.questions=[...getPlan(),q];
 d.close();saveSettings();toast(old?'已更新圖案':'已加入關卡')
 }
 }
 function mark(el,start){
 if(!el?.dataset.pixel)return;
 const [j,i]=el.dataset.pixel.split(',').map(Number);
 if(start)brush={j,v:(cells[i]&lamps[j])===inks[j]?0:inks[j]};
 if(brush?.j!==j)return;
 cells[i]=(cells[i]&~lamps[j])|brush.v;
 d.querySelector('#draw-error').hidden=true;
 lamps.forEach((l,k)=>{
 if(!l)return;
 const b=d.querySelector('[data-pixel="'+k+','+i+'"]'),v=cells[i]&l;
 b.style.background=colors[v][1];b.setAttribute('aria-pressed',String(!!v))
 })
 }
 d.onpointerdown=e=>{if(e.target.dataset.pixel){e.preventDefault();d.setPointerCapture(e.pointerId);mark(e.target,true)}};
 d.onpointermove=e=>{if(brush)mark(document.elementFromPoint(e.clientX,e.clientY),false)};
 d.onpointerup=d.onpointercancel=()=>brush=null;
 d.onclick=e=>{if(!e.detail&&e.target.dataset.pixel){mark(e.target,true);brush=null}};
 draw();d.showModal()
}
function prepare(){
 const valid=totalQuestions()&&specialCount()<=availableSpecial();
 return `<div class="setup"><section class="panel">${shelf()}</section><div class="row between setupbar"><h2>關卡設定</h2><button class="primary" data-act="enter" ${valid?'':'disabled'}>進入等待室</button></div><div class="columns"><section class="panel">${authorForm()}</section><section class="panel">${roundList()}</section></div></div>`
}
function lobby(){
 return `<div class="lobby waiting"><section class="panel qr"><h2>掃碼加入</h2><button id="qrbox" data-act="qr" aria-label="放大 QR Code"></button><button data-act="copy">複製加入連結</button></section><section class="panel"><div class="row between"><h2 id="group-count">已加入 · ${Object.keys(groups()).length} 組</h2><button data-act="back">返回設定</button></div><div class="chips" id="group-chips">${groupChips()}</div><button class="primary" data-act="start" ${canStart()?'':'disabled'}>開始遊戲</button></section></div>`
}
async function reveal(index){await settingsQueue;const qs=index===0?(activePlan=projectedPlan()):(activePlan||state?.activePlan||getPlan()),q=qs[index];if(!q){await patch(p('meta'),{phase:'finished',summary:makeSummary({...state,meta:{...meta(),archive:state.archive}})});return}const roster=index===0?Object.fromEntries(Object.keys(groups()).map(id=>[id,true])):meta().roster;const {answer,uid:questionId,...publicQ}=q;const round={...publicQ,bonus:5,rid:'r'+roomCode().slice(0,16),index,total:qs.length};light=7;showScore=false;const updates={authorSettings:{...settings,version:8},'meta/phase':'intro','meta/round':round,'meta/roster':roster};if(index===0)updates.activePlan=qs;const {specialOrder,...visibleRound}=round;updates['meta/round']=visibleRound;updates['archive/'+round.rid]={...round,...(q.kind==='choice'?{correctChoice:answer}: {})};if(q.kind==='choice')updates['answerKeys/'+round.rid]=answer;await patch(p(),updates)}
async function stopGame(){if(!confirm('停止遊戲並返回設定？本場作答及分數將清除，保留隊伍與題目。'))return;await settingsQueue;waiting=false;await patch(p(),{'meta/phase':'lobby','meta/round':null,'meta/roster':null,'meta/scoreResults':null,'meta/closedAt':null,entries:null,answerKeys:null,archive:null,activePlan:null,'meta/summary':null});light=7;focusMode=false;showScore=false;customOpen=false;render()}
async function startClock(){const m=meta();if(m.phase!=='intro')return;const started=clock();await patch(p('meta'),{phase:'play','round/startedAt':started,'round/endAt':m.round.mystery?0:started+m.round.duration*1000})}
function result(id,rid=meta()?.round?.rid){return meta()?.scoreResults?.[rid]?.[id]}
function scoreboard(){let rounds=state?.entries||{};let rows=Object.entries(groups()).filter(([id])=>!meta().roster||meta().roster[id]).map(([id,g])=>{let correct=0,wrong=0,score=0,time=0;for(const [rid,r] of Object.entries(rounds)){let e=r[id];if(result(id,rid)?.practice)continue;if(e?.grade==='correct'){correct++;time+=e.elapsed||0;let v=result(id,rid);score+=v?.score??10}else if(e?.grade==='wrong')wrong++}return {g,correct,wrong,time,score}}).sort((a,b)=>b.score-a.score||b.correct-a.correct||a.time-b.time||groupLabel(a.g).localeCompare(groupLabel(b.g),'zh-Hant'));return `<section class="panel"><h2>${meta().phase==='finished'?'最終排名':'累積排名'}</h2><div class="podium">${[1,0,2].map(i=>rows[i]?`<div class="podium-place place-${i+1}"><div class="podium-team">${esc(groupLabel(rows[i].g))}</div><strong>${rows[i].score} 分</strong><div class="podium-step">${['🥇','🥈','🥉'][i]}<b>${i+1}</b></div></div>`:'<div></div>').join('')}</div><div class="tablewrap"><table><thead><tr><th>排名</th><th>隊名</th><th>答對</th><th>答錯</th><th>總分</th></tr></thead><tbody>${rows.slice(3).map((r,i)=>`<tr><td>${i+4}</td><td>${esc(groupLabel(r.g))}</td><td>${r.correct}</td><td>${r.wrong}</td><td><strong>${r.score}</strong></td></tr>`).join('')}</tbody></table></div></section>`}
function gameIds(){const rank=ordered();return [...rank.map(([id])=>id),...enrolled().filter(id=>!rank.some(([k])=>k===id))]}
function groupStatus(e,n,q,review){return n>=0?(e.forced?'強制送出':`第 ${n+1} 位 · ${fmt(e.elapsed??Math.max(0,e.submittedAt-q.startedAt))}`):review?'未送出':'作答中'}
function game(){
 const m=meta(),q=m.round,review=m.phase==='review',es=entries(),rank=ordered(),ids=gameIds(),pending=rank.filter(([,e])=>!e.grade).length,correctCount=rank.filter(([,e])=>e.grade==='correct').length;
 return `<section class="panel game-top"><div class="game-heading"><div class="question-area"><span class="muted round-label">${q.mystery?'神秘關卡':`第 ${q.index+1} / ${q.total} 關 · ${q.n} × ${q.n}`}</span><div class="question">${q.practice?'<span class="muted">練習題 · 不計分</span>':''}${question(q)}${review&&q.kind==='choice'?`<div class="good-text answer-key">正確答案：${letters[state.answerKeys?.[q.rid]]??'—'}</div>`:''}</div></div><div class="time-area"><div class="timer" data-clock>${q.mystery?'不限時':fmt(q.duration*1000)}</div><div class="submit-count">${rank.length} / ${ids.length} 組已送出</div></div><button class="focus-toggle" data-act="focus" aria-label="${focusMode?'展開控制欄':'縮小控制欄'}" title="${focusMode?'展開控制欄':'縮小控制欄'}">${focusMode?'▾':'▴'}<span>${focusMode?'':' 縮小控制欄'}</span></button></div><div class="row between controls">${q.kind==='choice'?'':lightButtons(light,'light',q.type==='drawn'?{advanced:true}:q)}<div class="row"><button data-act="stop">停止遊戲</button><button data-act="score">${showScore?'隱藏':'記分板'}</button><button data-act="full">${document.fullscreenElement?'離開全螢幕':'全螢幕'}</button>${!review?`${q.mystery?'':'<button data-act="plus10">+10 秒</button><button data-act="minus10">−10 秒</button>'}${q.kind==='choice'?'':'<button data-act="trial-toggle" id="trial-toggle">試打光</button>'}`:''}${review?`<button class="primary" data-act="next" ${pending?'disabled':''}>${q.index+1===q.total?'結束遊戲':'下一題'}</button>`:'<button data-act="close">提前結算</button>'}</div></div></section><section class="panel game-groups"><div class="row between group-heading"><h2>${review?'結算與判分':'即時作答'}</h2>${review?`<span class="muted">${correctCount} / ${ids.length} 組答對</span>`:''}</div><div class="group-grid" data-multi="${q.boards>1?'yes':'no'}" data-review="${review?'yes':'no'}">${ids.map(id=>{const e=es[id]||{},n=rank.findIndex(([k])=>k===id),b=normalizeBoards(q,e.boards),r=result(id);return `<article data-group="${esc(id)}" class="group-card ${e.grade==='correct'?'good':e.grade==='wrong'?'bad':''}"><div class="group-head"><strong class="group-name" title="${esc(groupLabel(groups()[id]))}">${esc(groupLabel(groups()[id]))}</strong><span class="muted group-state">${groupStatus(e,n,q,review)}</span></div>${q.kind==='choice'?`<div class="live-choice">${review?`<span>${b[0][0]>=0?letters[b[0][0]]:'—'}</span>${b[0][0]>=0?optionContent(q.options[b[0][0]]):''}`:(b[0][0]>=0?'已選擇':'未選擇')}</div>`:boardHTML(q,b,light)}${review&&n>=0?`<div class="grade auto-grade"><span class="${e.grade==='correct'?'good-text':'bad-text'}">${e.grade==='correct'?'✓ 正確':'✗ 錯誤'}</span><strong>+${r?.score??(e.grade==='correct'?(q.points??10):0)} 分</strong></div>`:''}</article>`}).join('')}</div></section>${!focusMode&&(showScore||review)?scoreboard():''}`
}
// Keep live cards mounted during normal colour-tile updates.
function refreshLive(){const grid=$('.group-grid');if(!grid)return false;const ids=gameIds(),cards=[...grid.children];if(cards.length!==ids.length||cards.some((c,i)=>c.dataset.group!==ids[i]))return false;const q=meta().round,rank=ordered();for(let i=0;i<ids.length;i++){const id=ids[i],card=cards[i],e=entries()[id]||{},b=normalizeBoards(q,e.boards).flat(),name=groupLabel(groups()[id]),label=card.querySelector('.group-name'),status=card.querySelector('.group-state');if(label.textContent!==name){label.textContent=name;label.title=name}const st=groupStatus(e,rank.findIndex(([k])=>k===id),q,false);if(status.textContent!==st)status.textContent=st;if(q.kind==='choice'){const v=card.querySelector('.live-choice');if(v)v.textContent=b[0]>=0?'已選擇':'未選擇'}card.querySelectorAll('.cell').forEach((cell,j)=>{const c=b[j];if(cell.dataset.tile===String(c))return;cell.dataset.tile=String(c);cell.classList.toggle('empty',c<0);cell.style.background=c<0?'#303a4a':colors[c&light][1]})}const count=$('.submit-count');if(count)count.textContent=`${rank.length} / ${ids.length} 組已送出`;return true}
// Choose the column count and internal board arrangement that maximize the
// smallest board side, while fitting all groups into the available viewport.
function fitGrid(){const grid=$('.group-grid');if(!grid||!grid.children.length)return;const n=grid.children.length,w=grid.clientWidth,h=Math.max(0,window.innerHeight-grid.getBoundingClientRect().top-12);if(w<40)return;const multi=grid.dataset.multi==='yes',review=grid.dataset.review==='yes',gap=8,minW=multi?152:review?138:112,overhead=review?88:56;let best=null;for(let c=1;c<=Math.min(n,Math.max(1,Math.floor((w+gap)/(minW+gap))));c++){const r=Math.ceil(n/c),cw=(w-gap*(c-1))/c,ch=(h-gap*(r-1))/r;for(const mc of multi?[2,4]:[1]){const mr=multi?Math.ceil(meta().round.boards/mc):1;const side=Math.floor(Math.min((cw-16-(mc-1)*4)/mc,(ch-overhead-(mr-1)*4)/mr));const cand={c,r,ch,mc,mr,side};if(!best||cand.side>best.side||(cand.side===best.side&&cand.r<best.r))best=cand}}if(!best)return;const floor=multi?44:64;const side=Math.max(floor,best.side),row=Math.max(Math.floor(best.ch),overhead+best.mr*side+(best.mr-1)*4);grid.style.setProperty('--fit-cols',best.c);grid.style.setProperty('--fit-row',row+'px');grid.style.setProperty('--fit-side',side+'px');grid.style.setProperty('--multi-cols',best.mc);}
let fitFrame=0;function scheduleFit(){cancelAnimationFrame(fitFrame);fitFrame=requestAnimationFrame(fitGrid)}
window.addEventListener('resize',scheduleFit);document.addEventListener('fullscreenchange',()=>{const b=$('[data-act="full"]');if(b&&$('.game-top'))b.textContent=document.fullscreenElement?'離開全螢幕':'全螢幕';scheduleFit()});
function render(){const sp=$("#special-details");if(sp)specialOpen=sp.open;const details=document.getElementById("mystery-details");if(details)mysteryOpen=details.open;const m=meta();if(!m)return;const gaming=['play','review'].includes(m.phase);document.body.classList.toggle('teacher-game',gaming);document.body.classList.toggle('teacher-focus',gaming&&focusMode);if(m.phase==='lobby'){app.innerHTML=waiting?lobby():prepare();if(waiting)drawQR()}else if(m.phase==='intro'){app.innerHTML=`<div class="overlay"><div><h2>${m.round.mystery?'神秘關卡':`第 ${m.round.index+1} 關`}</h2><div class="question">${question(m.round)}</div><button data-act="stop">停止遊戲</button><button data-act="full">全螢幕</button><button class="primary" data-act="go">開始作答</button></div></div>`}else if(m.phase==='finished'){app.innerHTML=`<section class="panel row between"><h1>遊戲結束</h1><div class="row"><button data-act="stop">返回設定</button><button data-act="new">新房間</button></div></section>${scoreboard()}${summaryHTML(m.summary,true)}`}else app.innerHTML=game();tick(m,clock);scheduleFit()}
function captureAuthor(t){if(t.id==='school')school=t.value;if(t.id==='class-name')className=t.value;if(t.dataset.author){const k=t.dataset.author;author[k]=t.type==='checkbox'?t.checked:t.value}else if(t.dataset.optionText!==undefined)author.options[Number(t.dataset.optionText)]=t.value}
app.addEventListener('input',e=>captureAuthor(e.target));
app.addEventListener('change',e=>{const t=e.target;captureAuthor(t);if(t.id==='saved'){chosen=t.value;redrawShelf();return}if(t.dataset.specialSize){const [i,n]=t.dataset.specialSize.split(',').map(Number),p=settings.specialPairs[i],sizes=allowedSpecialSizes(p);const next=t.checked?[...sizes,n]:sizes.filter(x=>x!==n);if(!next.length){t.checked=true;toast('至少選一種格數');return}p.sizes=[...new Set(next)].sort();saveSettings(false).catch(()=>{});return}if(t.dataset.special){const [i,k]=t.dataset.special.split(',');const v=t.value.toUpperCase();if(!/^[A-Z0-9]$/.test(v)){t.value=settings.specialPairs[i][k];toast('限單一英文字母或數字');return}const pair=settings.specialPairs[i];const previous=allowedSpecialSizes(pair);const all=previous.length===specialSizes(pair.red,pair.blue).length;pair[k]=v;const valid=specialSizes(pair.red,pair.blue);pair.sizes=all?valid:previous.filter(n=>valid.includes(n));if(!pair.sizes.length)pair.sizes=valid;t.value=v;saveSettings().catch(()=>{});return}if(t.dataset.trialMode!==undefined){const isAuthor=t.dataset.trialMode==='author',q=isAuthor?author:getPlan()[Number(t.dataset.trialMode)];if(!q)return;q.studentLight=t.value==='always';q.trialAt=t.value==='late'?Math.max(1,Number(q.trialAt)||15):0;if(isAuthor)render();else saveSettings().catch(()=>{});return}if(t.dataset.author==='trialAt'){author.trialAt=Math.max(1,Math.min(3600,Math.floor(Number(t.value)||1)));t.value=author.trialAt;}if(t.dataset.author==='type'){customOpen=false;render();return}if(t.dataset.round){const [i,k]=t.dataset.round.split(',');const q=getPlan()[Number(i)];if(!q)return;const limits={duration:[1,3600],points:[0,999],trialAt:[1,3600]};q[k]=['studentLight','practice'].includes(k)?t.checked:Math.max(limits[k][0],Math.min(limits[k][1],Math.floor(Number(t.value)||0)));if(t.type!=='checkbox')t.value=q[k];const quick=t.closest('article')?.querySelector('.quick');if(quick)quick.textContent=(q.mystery?'不限時':q.duration+' 秒')+' · '+(q.practice?'不計分':q.points+' 分');saveSettings(k==='practice').catch(()=>{})}});
app.addEventListener('click',e=>{const teamHeading=e.target.closest('[data-team-zoom]');if(teamHeading&&meta()?.phase==='finished'){openTeamZoom(teamHeading.dataset.teamZoom);return}const summaryCard=e.target.closest('[data-summary-zoom]');if(summaryCard&&meta()?.phase==='finished'){openSummaryZoom(summaryCard);return}const t=e.target.closest('button');if(!t){const card=e.target.closest('[data-group]');if(card&&['play','review'].includes(meta()?.phase)&&meta().round.kind!=='choice'){zoomGroup=card.dataset.group;zoomLight=light;updateZoom()}return}const a=t.dataset.act;if(t.dataset.summaryOrder!==undefined){run(()=>patch(p('meta/summary'),{specialFirst:!meta().summary.specialFirst}));return}if(t.dataset.summaryLight!==undefined){run(()=>patch(p('meta/summary'),{light:Number(t.dataset.summaryLight)}));return}if(a==='enter'){run(enter);return}
if(a==='back'){waiting=false;render();return}
if(a==='paint'){paint();return}
if(['auth','savePlan','loadPlan','deletePlan'].includes(a)){run(()=>shelfAction(a));return}
if(a==='special-add'){settings.specialPairs=[...(settings.specialPairs||[]),{red:'L',blue:'J'}];saveSettings().catch(()=>{});return}if(t.dataset.specialDelete!==undefined){settings.specialPairs.splice(Number(t.dataset.specialDelete),1);saveSettings().catch(()=>{});return}if(['plus10','minus10','trial-toggle'].includes(a)){const rid=meta()?.round?.rid;run(()=>transact(p(),s=>{if(s?.meta?.phase!=='play'||s.meta.round.rid!==rid)return;const q=s.meta.round;if(a==='trial-toggle'){if(q.kind==='choice')return;q.lightOverride=!trialAllowed(q,clock())}else{if(q.mystery)return;q.endAt=Math.max(clock(),q.endAt+(a==='plus10'?10000:-10000))}return s}));return}if(a==='custom-toggle'){customOpen=!customOpen;render();return}if(a==='add'){if(author.type==='custom'&&!customOpen)return;try{const qs=generate({...author,offset:getPlan().filter(q=>q.type===author.type&&(q.gridSize??q.n)===Number(author.size)).length}).map(unique);if(getPlan().length+qs.length>100)throw Error('最多 100 題');settings.questions=getPlan().concat(qs);if(author.type==='custom'){customOpen=false;author.prompt='';author.options=['','','',''];author.answer=0}saveSettings().catch(()=>{})}catch(e){toast(e.message)}return}if(a==='mystery'){try{{const old=getPlan().find(q=>q.mystery),fresh=unique(mysteryQuestion(school,className));if(old)settings.questions[getPlan().indexOf(old)]={...fresh,uid:old.uid,points:old.points,practice:!!old.practice,studentLight:old.studentLight};else settings.questions.push(fresh)};saveSettings().catch(()=>{})}catch(e){toast(e.message)}return}if(a==='default-questions'){if(confirm('恢復預設題目？')){settings.questions=defaultQuestions().map(unique);settings.specialPairs=defaultSpecialPairs();school='LSJH';className='801';saveSettings().catch(()=>{})}return}if(a==='clear-questions'){if(confirm('清空題目和特定字詞？')){settings.questions=[];settings.specialPairs=[];saveSettings().catch(()=>{})}return}if(t.dataset.editQuestion!==undefined){const i=Number(t.dataset.editQuestion);if(getPlan()[i].type==='drawn')paint(i);else editQuestion(i);return}if(t.dataset.deleteQuestion!==undefined){settings.questions.splice(Number(t.dataset.deleteQuestion),1);saveSettings().catch(()=>{});return}if(a==='stop'){run(stopGame);return}if(t.dataset.light){light=Number(t.dataset.light);render();return}if(t.dataset.remove){run(()=>write(p('groups/'+t.dataset.remove),null));return}if(a==='qr'){openQR();return}if(a==='copy'){if(navigator.clipboard)navigator.clipboard.writeText(qr()).then(()=>toast('已複製')).catch(()=>prompt('學生連結',qr()));else prompt('學生連結',qr());return}if(a==='focus'){focusMode=!focusMode;render();return}if(a==='full'){if(document.fullscreenElement)document.exitFullscreen?.();else document.documentElement.requestFullscreen?.().catch(()=>toast('此瀏覽器不支援全螢幕'));return}if(a==='score'){showScore=!showScore;render();return}if(a==='new'){if(confirm('建立新房間？'))run(create);return}if(a==='start'){if(canStart())run(()=>reveal(0));return}if(a==='go'){run(startClock);return}if(a==='close'){if(confirm('結束本題作答？'))run(closeRound);return}if(a==='next'){if(meta()?.phase!=='review'||ordered().some(([,v])=>!v.grade))return;run(()=>reveal(meta().round.index+1))}});
function openTeamZoom(id){
 const s=meta()?.summary;if(!s)return;const isExample=id==='';const team=Object.values(s.teams||{}).find(t=>t.id===id);if(!isExample&&!team)return;
 const rounds=Object.values(s.rounds||{}).filter(q=>!q.practice).sort((a,b)=>(a.specialOrder??9999)-(b.specialOrder??9999)||a.index-b.index);
 const d=document.createElement('dialog');d.className='panel summary-zoom team-zoom';let l=s.light||7;
 const draw=()=>{d.innerHTML=`<div class="row between"><h2>${isExample?'範例答案':`第 ${team.rank} 名 · ${esc(team.name)} · ${team.score} 分`}</h2><button data-close aria-label="關閉">×</button></div>${lightButtons(l,'team-detail-light',{advanced:true})}<div class="summary-grid">${rounds.map(q=>{const a=team?.answers?.[q.rid],b=isExample?s.examples?.[q.rid]:a?.boards;return `<article class="summary-card" ${q.kind!=='choice'&&b?`data-summary-zoom="${esc(q.rid)}" data-summary-team="${esc(id)}" tabindex="0" role="button"`:''}><div class="row between"><strong>${q.mystery?'神秘關卡':`第 ${q.index+1} 關`}</strong>${isExample?'':`<span>${a?.score||0} 分</span>`}</div>${q.kind==='choice'?(b?.[0]?.[0]>=0?optionContent(q.options[b[0][0]]):'未作答'):b?boardHTML(q,b,l):'未作答'}</article>`}).join('')}</div>`};
 d.addEventListener('click',e=>{const b=e.target.closest('button'),c=e.target.closest('[data-summary-zoom]');if(e.target===d||b?.dataset.close!==undefined)d.close();else if(b?.dataset.teamDetailLight!==undefined){l=Number(b.dataset.teamDetailLight);draw()}else if(c)openSummaryZoom(c,l)});
 d.addEventListener('keydown',e=>{const c=e.target.closest('[data-summary-zoom]');if(c&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openSummaryZoom(c,l)}});d.addEventListener('close',()=>d.remove());document.body.append(d);draw();d.showModal();
}
function openSummaryZoom(card,initialLight){
 const s=meta()?.summary;if(!s)return;const q=Object.values(s.rounds||{}).find(q=>q.rid===card.dataset.summaryZoom),team=Object.values(s.teams||{}).find(t=>t.id===card.dataset.summaryTeam);if(!q||q.kind==='choice')return;
 const b=team?team.answers?.[q.rid]?.boards:s.examples?.[q.rid];if(!b)return;
 const d=document.createElement('dialog');d.className='panel summary-zoom';let l=initialLight??s.light??7;
 const draw=()=>{d.innerHTML=`<div class="row between"><h2>${esc(team?.name||'範例答案')} · 第 ${q.index+1} 關</h2><button data-close aria-label="關閉">×</button></div>${lightButtons(l,'detail-light',{advanced:true})}${boardHTML(q,b,l)}`};
 d.addEventListener('click',e=>{const button=e.target.closest('button');if(e.target===d||button?.dataset.close!==undefined)d.close();else if(button?.dataset.detailLight!==undefined){l=Number(button.dataset.detailLight);draw()}});d.addEventListener('close',()=>d.remove());document.body.append(d);draw();d.showModal();
}
app.addEventListener('keydown',e=>{const h=e.target.closest('[data-team-zoom]');if(h&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openTeamZoom(h.dataset.teamZoom);return}const c=e.target.closest('[data-summary-zoom]');if(c&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openSummaryZoom(c)}});
function updateZoom(){let el=document.getElementById('group-zoom');const q=meta()?.round;if(!zoomGroup||!['play','review'].includes(meta()?.phase)||!q||!groups()[zoomGroup]){el?.remove();zoomGroup=null;return}if(!el){el=document.createElement('div');el.id='group-zoom';el.className='group-zoom';document.body.append(el);el.addEventListener('click',e=>{const b=e.target.closest('button');if(e.target===el||b?.dataset.zoomClose!==undefined){zoomGroup=null;updateZoom()}else if(b?.dataset.zoomLight!==undefined){zoomLight=Number(b.dataset.zoomLight);updateZoom()}})}const html=`<section class="panel"><div class="row between"><h2>${esc(groupLabel(groups()[zoomGroup]))}</h2><button data-zoom-close>×</button></div>${lightButtons(zoomLight,'zoom-light',q.type==='drawn'?{advanced:true}:q)}${boardHTML(q,normalizeBoards(q,entries()[zoomGroup]?.boards),zoomLight)}</section>`;if(el.innerHTML!==html)el.innerHTML=html;}
// data attributes containing hyphens are exposed in camelCase.
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&zoomGroup){zoomGroup=null;updateZoom()}});
setInterval(()=>{tick(meta(),clock);auto();updateZoom();const b=$('#trial-toggle');if(b){const on=trialAllowed(meta()?.round,clock());b.textContent=on?'關閉試打光':'開放試打光';b.classList.toggle('active',on)}},200);
try{await init();lists=localPlans();initCloud().then(fetchPlans).catch(e=>{console.error(e);toast('登入服務無法連線')});$('#status').textContent=online?'教師端':'教師端 · 本機';const candidate=new URLSearchParams(location.search).get('room');if(validRoom(candidate)){try{const s=await read('rooms/'+candidate);if(s?.owner===uid){waiting=true;room=candidate;if(s.meta?.phase==='lobby'&&Number(s.authorSettings?.version||0)<8){const old=s.authorSettings||{};const qs=Array.isArray(old.questions)?old.questions:(old.version>=7?[]:defaultQuestions());await write(p('authorSettings'),{...old,version:8,questions:qs.map(q=>q.uid?q:unique(q)),specialPairs:defaultSpecialPairs(),specialConfigured:true})}connect()}else await create()}catch{await create()}}else await create()}catch(e){console.error(e);app.innerHTML='<section class="panel">連線失敗。請檢查 Firebase 設定後重新整理。</section>'}

let sortDrag=null;
function sortCards(){return Array.from(app.querySelectorAll('[data-sort-index]'))}
function clearSort(){app.querySelectorAll('.sort-source,.sort-before,.sort-after').forEach(el=>el.classList.remove('sort-source','sort-before','sort-after'));sortDrag=null}
function moveQuestion(from,to){const qs=getPlan();if(meta()?.phase!=='lobby'||from===to||!qs[from]||!qs[to])return;const [q]=qs.splice(from,1);qs.splice(to,0,q);saveSettings().catch(()=>{})}
app.addEventListener('pointerdown',e=>{const h=e.target.closest('[data-sort-handle]');if(!h||e.button!==0||meta()?.phase!=='lobby')return;e.preventDefault();const from=Number(h.dataset.sortHandle);sortDrag={id:e.pointerId,from,to:from};h.setPointerCapture?.(e.pointerId);h.closest('article').classList.add('sort-source')});
app.addEventListener('pointermove',e=>{if(!sortDrag||e.pointerId!==sortDrag.id)return;e.preventDefault();const cards=sortCards();if(!cards.length)return;let best=cards[0],distance=Infinity;for(const el of cards){const r=el.getBoundingClientRect(),d=Math.abs(e.clientY-(r.top+r.height/2));if(d<distance){best=el;distance=d}}sortDrag.to=Number(best.dataset.sortIndex);for(const el of cards)el.classList.remove('sort-before','sort-after');if(sortDrag.to!==sortDrag.from)best.classList.add(sortDrag.to<sortDrag.from?'sort-before':'sort-after');const margin=70;if(e.clientY<margin)window.scrollBy(0,-16);else if(e.clientY>innerHeight-margin)window.scrollBy(0,16)});
app.addEventListener('pointerup',e=>{if(!sortDrag||e.pointerId!==sortDrag.id)return;const {from,to}=sortDrag;clearSort();moveQuestion(from,to)});
app.addEventListener('pointercancel',clearSort);app.addEventListener('lostpointercapture',clearSort);
app.addEventListener('keydown',e=>{const h=e.target.closest('[data-sort-handle]');if(!h||!e.altKey||!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const i=Number(h.dataset.sortHandle);moveQuestion(i,i+(e.key==='ArrowUp'?-1:1))});
