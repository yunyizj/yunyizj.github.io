import {firebaseConfig} from './firebase-config.js';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,GoogleAuthProvider,signInWithPopup,onAuthStateChanged,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getFirestore,collection,doc,setDoc,addDoc,getDocs,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';
const EXPECTED_DOMAIN='@lsjh.tp.edu.tw';
const configured=Object.values(firebaseConfig).every(v=>typeof v==='string'&&!v.includes('請填入')&&v.trim());
let auth=null,db=null,currentUser=null,authResolved;
const authReady=new Promise(r=>authResolved=r);let listeners=[];
const subject=location.pathname.endsWith('voc_7th_1.html')?'english':location.pathname.endsWith('int_calc.html')?'math':null;
const names={english:'英文單字',math:'正負整數'};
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
async function saveSession(record){await authReady;if(!currentUser){if(record.subject==='english')guestEnglish.push({...record,date:new Date()});return false}const kind=record.subject;if(!['english','math'].includes(kind))throw new Error('未知科目');const total=Number(record.total);if(record.questions.length>total)throw new Error('紀錄題數不符');if(record.completed && record.questions.length!==total)throw new Error('完成的練習題數不符');const questions=record.questions.map(q=>({prompt:String(q.prompt||'').slice(0,500),type:String(q.type||''),answer:String(q.answer??''),submitted:String(q.submitted??''),correct:!!q.correct,attempts:(q.attempts||[]).map(v=>String(v)).slice(0,50),choices:(q.choices||[]).map(v=>String(v)).slice(0,5),...(q.unit?{unit:q.unit}:{}),...(q.wordId?{wordId:String(q.wordId)}:{})}));await addDoc(collection(db,'users',currentUser.uid,kind+'Sessions'),{subject:kind,total,correctCount:questions.filter(q=>q.correct).length,completed:!!record.completed,durationSeconds:Math.max(0,Math.floor(record.durationSeconds||0)),questions,...(kind==='english'&&record.mode?{mode:record.mode,...(record.mode==='timed'?{timeLimitSeconds:Math.floor(Number(record.timeLimitSeconds)||0)}:{}),endReason:record.endReason||'completed'}:{}),createdAt:serverTimestamp(),finishedAt:serverTimestamp(),version:1});return true}
function formatTime(d){if(!d)return '—';return new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(d)}
function taiwanDay(d){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)}
async function getDashboard(kind=null){await authReady;if(!currentUser)throw new Error('請先登入');const u=currentUser.uid;const kinds=kind?[kind]:['english','math'];const list=[];for(const k of kinds){const snap=await getDocs(collection(db,'users',u,k+'Sessions'));snap.forEach(d=>{const x=d.data();list.push({...x,id:d.id,subject:k,date:x.finishedAt?.toDate?.()||null})})}list.sort((a,b)=>(a.date?.getTime()||0)-(b.date?.getTime()||0));const visits=[];const badges=[];let count=0;const days=new Set();for(const s of list){if(!s.completed||s.total<10||s.total!==s.questions?.length)continue;count++;const key=taiwanDay(s.date||new Date(0));if(!days.has(key)){days.add(key);badges.push({type:'daily',subject:s.subject,date:s.date})}if(s.correctCount===s.total)badges.push({type:'perfect',subject:s.subject,date:s.date});if(count%50===0)badges.push({type:'fifty',subject:s.subject,date:s.date})}badges.sort((a,b)=>(b.date?.getTime()||0)-(a.date?.getTime()||0));return {sessions:list.sort((a,b)=>(b.date?.getTime()||0)-(a.date?.getTime()||0)),badges,visits}}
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
window.schoolHub={saveSession,showSaveError,showDashboard,login,logout,getDashboard,getEnglishMastery,onChange,get user(){return currentUser},configured,formatTime,badgeDefs,names};window.schoolHubReady=authReady;
export {login,logout,getDashboard,onChange,showDashboard,formatTime,badgeDefs,names,configured,authReady};
