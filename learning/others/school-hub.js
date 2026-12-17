import {firebaseConfig} from './firebase-config.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,collection,doc,setDoc,addDoc,getDocs,getDoc,query,where,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const EXPECTED_DOMAIN='@lsjh.tp.edu.tw';
const configured=Object.values(firebaseConfig).every(v=>typeof v==='string'&&!v.includes('請填入')&&v.trim());
let auth=null,db=null,currentUser=null,authResolved;
const authReady=new Promise(r=>authResolved=r);let listeners=[];
const subject=location.pathname.endsWith('voc_7th_1.html')?'english':location.pathname.endsWith('int_calc.html')?'math':null;
const names={english:'英文單字',math:'正負整數'};
// 新增其他練習科目時，在它的網頁呼叫 schoolHub.registerSubject('subjectId','顯示名稱')。
// Firestore 必須同步允許該科目的 sessions 集合。
function registerSubject(id,label){if(!/^[a-z][a-z0-9_-]{1,30}$/.test(id))throw new Error('科目代碼格式錯誤');if(!label||typeof label!=='string')throw new Error('缺少科目名稱');names[id]=label}
const badgeDefs=[{key:'daily',symbol:'📆',name:'每天練習',desc:'每天完成至少一份符合條件的練習'},{key:'perfect',symbol:'🏆',name:'完美作答',desc:'練習首次作答全部正確'},{key:'fifty',symbol:'⭐',name:'練習多多',desc:'每累積完成 50 次有效練習'}];
const style=document.createElement('style');style.textContent=`
.sh-nav{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:7px;align-items:center;margin:0 0 15px;font:600 14px system-ui,sans-serif}
.sh-nav button,.sh-nav a{background:#fff;border:1px solid #cbdaf0;border-radius:11px;padding:9px 12px;color:#2056b4;text-decoration:none;font:inherit;cursor:pointer}
.sh-nav .sh-state{color:#52657f;font-size:12px;overflow-wrap:anywhere}
.sh-overlay{position:fixed;inset:0;background:#0d2247a6;display:flex;align-items:center;justify-content:center;z-index:9999;padding:14px}
.sh-modal{background:white;color:#14233c;border-radius:19px;width:min(100%,850px);max-height:92dvh;display:flex;flex-direction:column;box-shadow:0 22px 90px #0d234955;font:15px/1.6 system-ui,-apple-system,'Microsoft JhengHei',sans-serif;overflow:hidden}
.sh-modal-head{padding:15px 19px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-bottom:1px solid #e4e9f2}
.sh-modal-head button{background:#edf3ff;border:0;border-radius:9px;padding:7px 12px;cursor:pointer;color:#214b9a}
.sh-modal-body{overflow:auto;padding:18px}.sh-badges{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:12px 0 20px}
.sh-badge{background:#f7faff;border:1px solid #d8e5f5;border-radius:14px;padding:13px 8px;text-align:center;cursor:pointer;min-width:0;color:#233957}
.sh-badge .sh-symbol{font-size:38px}.sh-badge strong{display:block}.sh-badge small{font-size:14px;color:#536b89}
/* 可供未來新增科目共用的獲獎慶祝視窗 */
.sh-award-overlay{z-index:11000;background:#081b3f9e}
.sh-award-modal{position:relative;width:min(100%,460px);max-height:88dvh;overflow:auto;border-radius:25px;background:linear-gradient(155deg,#fff9df,#ffffff 45%,#eff5ff);box-shadow:0 24px 80px #051b4273;padding:27px 22px;text-align:center;isolation:isolate}
.sh-award-heading{font-size:25px;font-weight:800;color:#173c7c;margin:4px 0 4px}
.sh-award-sub{color:#506487;font-size:14px;margin:0 0 14px}
.sh-award-items{display:grid;gap:10px;margin:16px 0}
.sh-award-item{display:flex;align-items:center;gap:13px;padding:12px 15px;background:#fff;border:1px solid #e4dfc8;border-radius:17px;text-align:left;box-shadow:0 3px 15px #1631570c}
.sh-award-symbol{font-size:37px;line-height:1.2;min-width:44px}
.sh-award-item strong{font-size:17px;color:#1d386d;display:block}
.sh-award-item small{color:#67758d;font-size:12px;display:block}
.sh-award-done{font:700 16px system-ui,sans-serif;background:#2467df;color:white;border:0;border-radius:13px;padding:12px 22px;min-width:130px;cursor:pointer}
.sh-confetti{position:absolute;top:-15px;left:var(--x);width:var(--w);height:var(--h);background:var(--c);border-radius:2px;pointer-events:none;opacity:0;animation:sh-confetti-fall var(--dur) var(--delay) linear forwards;z-index:1}
.sh-award-content{position:relative;z-index:2}
@keyframes sh-confetti-fall{0%{transform:translate3d(0,-18px,0) rotate(0deg);opacity:1}95%{opacity:1}100%{transform:translate3d(var(--drift),530px,0) rotate(650deg);opacity:0}}
@media(prefers-reduced-motion:reduce){.sh-confetti{animation:none;display:none}}
.sh-row{background:#f7f9fe;border:1px solid #e1e8f4;border-radius:12px;margin:8px 0;padding:11px 13px}
.sh-row button{font:inherit;color:#245fcb;background:#fff;border:1px solid #ccdaf1;border-radius:8px;padding:5px 10px;cursor:pointer}
.sh-muted{color:#667892;font-size:13px}.sh-alert{padding:10px;color:#a43d36;background:#fff1ed;border-radius:10px;margin:10px 0}
.sh-tabs{display:flex;flex-wrap:wrap;gap:7px;margin:9px 0 13px}.sh-tabs button{padding:8px 12px;border:1px solid #cedaeb;border-radius:8px;background:#fff;color:#2456ad;cursor:pointer}
.sh-tabs .active{background:#2764df;color:white}.sh-question{border-top:1px solid #e4eaf2;padding:8px 0}.sh-question em{color:#ab3434;font-style:normal}
`;document.head.append(style);
function eligible(u){return !!u?.emailVerified&&u.providerData?.some(p=>p.providerId==='google.com')&&u.email?.toLowerCase().endsWith(EXPECTED_DOMAIN)}
function notify(){listeners.forEach(fn=>fn(currentUser));document.dispatchEvent(new CustomEvent('schoolhub:auth',{detail:{user:currentUser?.email||null}}))}
if(configured){try{const app=initializeApp(firebaseConfig);auth=getAuth(app);db=getFirestore(app);onAuthStateChanged(auth,async u=>{if(u&&!eligible(u)){await signOut(auth);currentUser=null}else currentUser=u;if(currentUser){setDoc(doc(db,'users',currentUser.uid),{email:currentUser.email.toLowerCase(),updatedAt:serverTimestamp()}).catch(e=>console.warn('無法更新學生名冊',e))}authResolved();notify();},e=>{console.warn(e);authResolved();notify()})}catch(e){console.error(e);authResolved()}}else authResolved();
function onChange(fn){listeners.push(fn);fn(currentUser);return()=>listeners=listeners.filter(f=>f!==fn)}
function isEmbeddedBrowser(){return /(?:\bLINE[\/\s]|Line\/|FBAN|FBAV|Instagram|MicroMessenger|KAKAOTALK|Snapchat)/i.test(navigator.userAgent)}
function openBrowserNotice(){const overlay=document.createElement('div');overlay.className='sh-overlay';const box=document.createElement('div');box.className='sh-modal';box.style.padding='24px';box.innerHTML='<h3>請改用手機瀏覽器登入</h3><p>LINE 等應用程式的內建瀏覽器可能受到 Google 登入限制。請在右上角選單選擇「在 Safari 開啟」或「在瀏覽器開啟」；也可以複製網址，貼到 Safari 或 Chrome。</p>';const copy=document.createElement('button');copy.textContent='複製目前網址';copy.onclick=async()=>{try{await navigator.clipboard.writeText(location.href);copy.textContent='已複製網址'}catch{prompt('請複製網址',location.href)}};const close=document.createElement('button');close.textContent='關閉';close.onclick=()=>overlay.remove();const row=document.createElement('div');row.style.cssText='display:flex;gap:10px;flex-wrap:wrap;padding-top:12px';row.append(copy,close);box.append(row);overlay.append(box);document.body.append(overlay)}
async function login(){if(isEmbeddedBrowser()){openBrowserNotice();return null}if(!configured)throw new Error('尚未設定 firebase-config.js，請先依照部署說明完成 Firebase 設定。');const provider=new GoogleAuthProvider();provider.setCustomParameters({hd:'lsjh.tp.edu.tw',prompt:'select_account'});try{const result=await signInWithPopup(auth,provider);if(!eligible(result.user)){await signOut(auth);throw new Error('僅允許已驗證的龍山國中 Google 帳號登入。')}return result.user}catch(e){if(['auth/popup-blocked','auth/operation-not-supported-in-this-environment','auth/popup-closed-by-user','auth/cancelled-popup-request'].includes(e.code)){throw new Error('目前瀏覽器無法完成 Google 登入。請複製本站網址，離開 LINE／其他 App 後，在 Safari 或 Chrome 的網址列貼上並開啟，再重新登入。')}if(/missing initial state|sessionStorage|storage-partitioned/i.test(String(e.message||''))){openBrowserNotice();return null}throw e}}
async function logout(){if(auth)await signOut(auth)}
async function saveSession(record){await Promise.race([authReady,new Promise((_,reject)=>setTimeout(()=>reject(new Error('登入狀態讀取逾時，請重新整理後再試')),6000))]);if(!currentUser){if(record.subject==='english')guestEnglish.push({...record,date:new Date()});return false}const kind=record.subject;if(!Object.prototype.hasOwnProperty.call(names,kind))throw new Error('未知科目');const userId=currentUser.uid;const total=Number(record.total);if(record.questions.length>total)throw new Error('紀錄題數不符');if(record.completed && record.questions.length!==total)throw new Error('完成的練習題數不符');const questions=record.questions.map(q=>({prompt:String(q.prompt||'').slice(0,500),type:String(q.type||''),answer:String(q.answer??''),submitted:String(q.submitted??''),correct:!!q.correct,attempts:(q.attempts||[]).map(v=>String(v)).slice(0,50),choices:(q.choices||[]).map(v=>String(v)).slice(0,5),...(q.unit?{unit:q.unit}:{}),...(q.wordId?{wordId:String(q.wordId)}:{})}));const saved=await addDoc(collection(db,'users',userId,kind+'Sessions'),{subject:kind,total,correctCount:questions.filter(q=>q.correct).length,completed:!!record.completed,durationSeconds:Math.max(0,Math.floor(record.durationSeconds||0)),questions,...(kind==='english'&&record.assignmentId?{assignmentId:String(record.assignmentId),assignmentDate:String(record.assignmentDate||''),assignmentTitle:String(record.assignmentTitle||'').slice(0,100)}:{}),...(kind==='english'&&record.mode?{mode:record.mode,...(record.mode==='timed'?{timeLimitSeconds:Math.floor(Number(record.timeLimitSeconds)||0)}:{}),endReason:record.endReason||'completed'}:{}),createdAt:serverTimestamp(),finishedAt:serverTimestamp(),version:1});
 // 已寫入後再判定本次新獎牌。查詢失敗不會將已成功的儲存誤判為失敗。
 if(record.completed&&total>=1){
  const fallbackPerfect=questions.length===total&&questions.every(q=>q.correct)?[{type:'perfect',subject:kind,sourceSessionId:saved.id,date:new Date()}]:[];
  try{
    const dashboard=await Promise.race([getDashboard(),new Promise((_,reject)=>setTimeout(()=>reject(new Error('獎勵查詢逾時')),3500))]);
    if(currentUser?.uid===userId){const earned=dashboard.badges.filter(b=>b.sourceSessionId===saved.id);if(earned.length)showAwardCelebration(earned,kind)}
  }catch(e){console.warn('練習已儲存；獎勵明細讀取暫時失敗',e);if(currentUser?.uid===userId&&fallbackPerfect.length)showAwardCelebration(fallbackPerfect,kind)}
 }return true}
function formatTime(d){if(!d)return '—';return new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(d)}
function taiwanDay(d){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}
async function getDashboard(kind=null){await authReady;if(!currentUser)throw new Error('請先登入');const u=currentUser.uid;const kinds=kind?[kind]:Object.keys(names);const list=[];for(const k of kinds){const snap=await getDocs(collection(db,'users',u,k+'Sessions'));snap.forEach(d=>{const x=d.data();list.push({...x,id:d.id,subject:k,date:x.finishedAt?.toDate?.()||null})})}list.sort((a,b)=>(a.date?.getTime()||0)-(b.date?.getTime()||0));const visits=[];const badges=[];let count=0;const days=new Set();for(const s of list){if(!s.completed||s.total<1||s.total!==s.questions?.length)continue;if(s.correctCount===s.total)badges.push({type:'perfect',subject:s.subject,date:s.date,sourceSessionId:s.id});if(s.total<10&&!s.assignmentId)continue;count++;const key=taiwanDay(s.date||new Date(0));if(!days.has(key)){days.add(key);badges.push({type:'daily',subject:s.subject,date:s.date,sourceSessionId:s.id})}if(count%50===0)badges.push({type:'fifty',subject:s.subject,date:s.date,sourceSessionId:s.id})}badges.sort((a,b)=>(b.date?.getTime()||0)-(a.date?.getTime()||0));return {sessions:list.sort((a,b)=>(b.date?.getTime()||0)-(a.date?.getTime()||0)),badges,visits}}
const guestEnglish=[];
function localDay(d){return taiwanDay(d instanceof Date?d:new Date(d))}
function computeMastery(list,unitData){
 const states={};for(const [unit,words] of Object.entries(unitData)){words.forEach((w,i)=>{states[`${unit}-${i}`]={streak:0,spell:0,days:[],last:null,level:0}})}
 const lookup=new Map();for(const [unit,words] of Object.entries(unitData)){words.forEach((w,i)=>lookup.set(`${unit}|${w.en}`,`${unit}-${i}`))}
 const ordered=[...list].sort((a,b)=>(a.date?.getTime?.()||0)-(b.date?.getTime?.()||0));
 for(const session of ordered){const day=localDay(session.date||new Date());for(const q of session.questions||[]){
  if(!['spell','zh-en','en-zh','match'].includes(q.type))continue;
  const english=q.type==='en-zh'?q.prompt:q.answer;
  const key=states[q.wordId]?q.wordId:lookup.get(`${q.unit}|${english}`);
  const st=states[key];if(!st)continue;
  if(!q.correct){st.streak=0;st.spell=0;st.days=[];st.level=0;st.last=day;continue}
  st.streak++;if(q.type==='spell')st.spell++;if(!st.days.includes(day))st.days.push(day);
  st.level=st.streak>=5&&st.spell>=2&&st.days.length>=2?2:st.streak>=3&&st.spell>=1?1:0;st.last=day;
 }}return states
}
async function getEnglishMastery(unitData){await authReady;let sessions=[];if(currentUser){const snap=await getDocs(collection(db,'users',currentUser.uid,'englishSessions'));snap.forEach(d=>{const x=d.data();sessions.push({...x,date:x.finishedAt?.toDate?.()||new Date(0)})})}else{sessions=guestEnglish}return computeMastery(sessions,unitData)}
function makeEl(tag,txt,cls){const el=document.createElement(tag);if(txt!==undefined)el.textContent=txt;if(cls)el.className=cls;return el}
function openModal(title){const overlay=makeEl('div',undefined,'sh-overlay'),modal=makeEl('div',undefined,'sh-modal'),head=makeEl('div',undefined,'sh-modal-head'),body=makeEl('div',undefined,'sh-modal-body');head.append(makeEl('strong',title));const close=makeEl('button','關閉');close.onclick=()=>overlay.remove();head.append(close);modal.append(head,body);overlay.append(modal);overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove()});document.body.append(overlay);return body}
// 可重用：其他新練習網站可呼叫 schoolHub.showAwardCelebration([{type:'daily',subject:'new-subject'}])。
// 只顯示傳入的獎勵，不自行授予；授予條件仍由後端紀錄計算。
function showAwardCelebration(awardEvents=[],fallbackSubject=null){
 if(!Array.isArray(awardEvents)||awardEvents.length===0)return;
 const awardList=awardEvents.map(a=>({event:a,definition:badgeDefs.find(b=>b.key===a.type)})).filter(x=>x.definition);
 if(awardList.length===0)return;
 // 使用 Shadow DOM 隔離學習頁面與恭喜視窗的 CSS，避免字型、按鈕、動畫和排版互相干擾。
 document.getElementById('school-award-celebration')?.remove();
 const host=document.createElement('div');host.id='school-award-celebration';
 host.style.cssText='position:fixed;inset:0;z-index:2147483000;display:block;margin:0;padding:0;';
 const shadow=host.attachShadow({mode:'open'});
 const css=document.createElement('style');css.textContent=`
 :host{all:initial;position:fixed;inset:0;z-index:2147483000;display:block;font-family:system-ui,-apple-system,'Microsoft JhengHei',sans-serif;color:#21395b}
 *{box-sizing:border-box}
 .overlay{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:max(16px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));background:rgba(8,24,54,.68);overflow-y:auto;overscroll-behavior:contain}
 .dialog{position:relative;isolation:isolate;width:100%;max-width:440px;max-height:min(88dvh,650px);margin:auto;overflow:hidden;background:linear-gradient(160deg,#fff6d9 0%,#fff 48%,#eef4ff 100%);border:1px solid #f4dfb6;border-radius:24px;box-shadow:0 22px 70px rgba(3,24,59,.37);text-align:center;padding:24px clamp(16px,5vw,26px);}
 .content{position:relative;z-index:2;max-height:calc(88dvh - 48px);overflow-y:auto;scrollbar-width:thin}
 .emoji{font-size:42px;line-height:1.3;margin:0 0 4px}
 h2{font-family:inherit;font-weight:850;color:#193d78;font-size:clamp(22px,5vw,27px);line-height:1.3;margin:4px 0 6px}
 .sub{font-size:15px;color:#566985;margin:0 0 16px}
 .items{display:grid;gap:10px;margin:14px 0 19px}
 .item{display:flex;gap:12px;align-items:center;background:#fff;border:1px solid #e7e8eb;border-radius:15px;padding:12px 14px;box-shadow:0 3px 9px rgba(35,62,105,.06);text-align:left}
 .icon{display:block;flex:0 0 46px;font-size:33px;line-height:1.2;text-align:center}
 .desc{min-width:0;flex:1;overflow-wrap:anywhere}
 .desc strong{display:block;font-family:inherit;font-size:17px;line-height:1.4;color:#1d386d;font-weight:750}
 .desc small{display:block;font-family:inherit;font-size:13px;color:#687894;margin-top:2px}
 .ok{appearance:none;-webkit-appearance:none;display:block;width:100%;max-width:250px;margin:4px auto 0;padding:13px 20px;border:none;border-radius:13px;background:#2568de;color:#fff;font:750 17px/1.4 system-ui,-apple-system,sans-serif;cursor:pointer;touch-action:manipulation}
 .ok:focus-visible{outline:3px solid #ffbb2d;outline-offset:3px}
 .confetti{position:absolute;z-index:1;pointer-events:none;top:-16px;left:var(--x);width:var(--w);height:var(--h);border-radius:2px;background:var(--color);opacity:0;animation:fall var(--duration) var(--delay) linear forwards}
 @keyframes fall{0%{transform:translate3d(0,-20px,0) rotate(0deg);opacity:1}90%{opacity:1}100%{transform:translate3d(var(--drift),650px,0) rotate(580deg);opacity:0}}
 @media(max-width:360px){.dialog{padding:18px 12px;border-radius:18px}.item{padding:10px}.icon{flex-basis:39px}.emoji{font-size:35px}}
 @media(prefers-reduced-motion:reduce){.confetti{animation:none;display:none}}
 `;
 const overlay=document.createElement('div');overlay.className='overlay';
 const dialog=document.createElement('section');dialog.className='dialog';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','school-award-title');
 const content=document.createElement('div');content.className='content';
 const emoji=document.createElement('div');emoji.className='emoji';emoji.textContent='🎉 🏅 🎊';content.append(emoji);
 const heading=document.createElement('h2');heading.id='school-award-title';heading.textContent='恭喜獲得獎牌！';content.append(heading);
 const subtitle=document.createElement('p');subtitle.className='sub';subtitle.textContent=`本次獲得 ${awardList.length} 枚獎牌`;content.append(subtitle);
 const items=document.createElement('div');items.className='items';
 for(const {event,definition} of awardList){
  const item=document.createElement('div');item.className='item';
  const icon=document.createElement('span');icon.className='icon';icon.textContent=definition.symbol;
  const desc=document.createElement('div');desc.className='desc';
  const strong=document.createElement('strong');strong.textContent=definition.name;
  const small=document.createElement('small');small.textContent=names[event.subject||fallbackSubject]||event.subject||'學習練習';
  desc.append(strong,small);item.append(icon,desc);items.append(item);
 }
 content.append(items);
 const close=document.createElement('button');close.className='ok';close.type='button';close.textContent='太棒了！';content.append(close);
 dialog.append(content);
 const colors=['#f0b83a','#397eef','#e6788a','#52bda0','#9071d9'];
 for(let i=0;i<32;i++){
  const piece=document.createElement('i');piece.className='confetti';
  piece.style.setProperty('--x',`${(i*37.27)%100}%`);
  piece.style.setProperty('--color',colors[i%colors.length]);
  piece.style.setProperty('--w',`${5+i%4}px`);piece.style.setProperty('--h',`${8+i%5}px`);
  piece.style.setProperty('--duration',`${1.7+(i%6)*.17}s`);
  piece.style.setProperty('--delay',`${(i%8)*.08}s`);
  piece.style.setProperty('--drift',`${(i%2?1:-1)*(20+i%45)}px`);
  dialog.append(piece);
 }
 overlay.append(dialog);shadow.append(css,overlay);document.body.append(host);
 const previouslyFocused=document.activeElement;
 function dismiss(){host.remove();document.removeEventListener('keydown',onKey);try{previouslyFocused?.focus?.({preventScroll:true})}catch(e){}}
 function onKey(e){if(e.key==='Escape'){e.preventDefault();dismiss()}}
 close.addEventListener('click',dismiss);overlay.addEventListener('click',e=>{if(e.target===overlay)dismiss()});document.addEventListener('keydown',onKey);close.focus({preventScroll:true});
}
function showSaveError(msg){const p=makeEl('div','雲端紀錄儲存失敗：'+msg,'sh-alert');document.querySelector('#results')?.prepend(p)}
function renderBadges(container,ds){container.append(makeEl('h3','🏅 獎勵牆'));const row=makeEl('div',undefined,'sh-badges');for(const b of badgeDefs){const hits=ds.badges.filter(x=>x.type===b.key);const tile=makeEl('button',undefined,'sh-badge');tile.type='button';tile.append(makeEl('div',b.symbol,'sh-symbol'),makeEl('strong',b.name),makeEl('div',`× ${hits.length}`));tile.title=b.desc;tile.onclick=()=>{const body=openModal(b.name+'｜獲獎紀錄');body.append(makeEl('p',b.desc,'sh-muted'));if(!hits.length)body.append(makeEl('p','尚未獲得此獎勵。'));for(const e of hits)body.append(makeEl('div',`${formatTime(e.date)}｜${names[e.subject]}`,'sh-row'))};row.append(tile)}container.append(row)}
function renderSessions(container,ds){container.append(makeEl('h3','📚 練習紀錄'));if(!ds.sessions.length){container.append(makeEl('p','目前沒有已登入完成的練習紀錄。','sh-muted'));return}for(const s of ds.sessions){const item=makeEl('div',undefined,'sh-row'),header=makeEl('div',`${names[s.subject]}｜${formatTime(s.date)}｜${s.correctCount} / ${s.total} 題（${Math.round(100*s.correctCount/Math.max(1,s.questions?.length||0))}%）${s.completed?'':'｜已終止'}`),details=makeEl('details');const summary=makeEl('summary','查看全部題目與作答過程');details.append(summary);const d=makeEl('p',`練習時間：${s.durationSeconds} 秒；題型及訂正詳情如下。`,'sh-muted');details.append(d);for(const [i,q] of (s.questions||[]).entries()){const qbox=makeEl('div',undefined,'sh-question');qbox.append(makeEl('div',`${i+1}. ${q.prompt}`));qbox.append(makeEl('div',`題型：${q.type}｜第一次作答：${q.submitted||'（空白）'}｜${q.correct?'答對':'答錯'}`));qbox.append(makeEl('div',`正確答案：${q.answer}`));if(q.choices?.length)qbox.append(makeEl('div',`選項：${q.choices.join('／')}`,'sh-muted'));if(q.attempts?.length>1)qbox.append(makeEl('div',`訂正順序：${q.attempts.join(' → ')}`,'sh-muted'));details.append(qbox)}item.append(header,details);container.append(item)}}
async function showDashboard(kind=null,view='all'){const heading=view==='badges'?'獎勵牆':view==='records'?'練習紀錄':'獎勵與練習紀錄';const body=openModal((kind?names[kind]+'｜':'')+heading);body.append(makeEl('p','讀取中…'));try{const data=await getDashboard(kind);body.replaceChildren();if(view!=='records')renderBadges(body,data);if(view!=='badges')renderSessions(body,data)}catch(e){body.replaceChildren(makeEl('p',e.message,'sh-alert'))}}
function mountNav(){if(!subject)return;
 const nav=document.getElementById('schoolMemberBar');
 if(!nav){console.error('找不到會員導覽列');return}
 const link=nav.querySelector('.school-member-link');if(link)link.href='./index.html';
 const status=document.getElementById('schoolMemberState');
 const loginButton=document.getElementById('schoolMemberLogin');
 const badgeButton=document.getElementById('schoolMemberBadges');
 const recordsButton=document.getElementById('schoolMemberRecords');
 loginButton.onclick=async()=>{try{if(currentUser)await logout();else await login()}catch(e){alert(e.message)}};
 badgeButton.onclick=()=>showDashboard(subject,'badges');
 recordsButton.onclick=()=>showDashboard(subject,'records');
 onChange(user=>{
  loginButton.textContent=user?'登出':'登入';
  status.textContent=user?user.email:(configured?'訪客模式':'尚未設定 Firebase');
  badgeButton.hidden=!user;recordsButton.hidden=!user;
 });
}
mountNav();
async function listAssignments(){
 await authReady;
 if(!configured||!db)throw new Error('Firebase 尚未設定完成，無法讀取指定作業');
 // 公開的作業清單僅查已發布文件，以通過 Firestore 訪客讀取規則。
 const snap=await getDocs(query(collection(db,'englishAssignments'),where('published','==',true)));
 return snap.docs.map(d=>({...d.data(),id:d.id})).filter(x=>x.published===true).sort((x,y)=>(y.assignmentDate||'').localeCompare(x.assignmentDate||''));
}
async function getAssignment(assignmentId){
 await authReady;
 if(!configured||!db)throw new Error('Firebase 尚未設定完成，無法讀取指定作業');
 if(typeof assignmentId!=='string'||!assignmentId)throw new Error('指定作業編號無效');
 const snap=await getDoc(doc(db,'englishAssignments',assignmentId));
 return snap.exists()&&snap.data().published===true?{...snap.data(),id:snap.id}:null;
}
window.schoolHub={listAssignments,getAssignment,registerSubject,saveSession,showAwardCelebration,showSaveError,showDashboard,login,logout,getDashboard,getEnglishMastery,onChange,get user(){return currentUser},configured,formatTime,badgeDefs,names};window.schoolHubReady=authReady;
export {registerSubject,login,logout,getDashboard,onChange,showAwardCelebration,showDashboard,formatTime,badgeDefs,names,configured,authReady};
