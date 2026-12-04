const conf=window.FIREBASE_CONFIG||{};
export const online=!!(conf.apiKey&&conf.databaseURL&&conf.projectId);
const role=document.body.dataset.role;
export let uid,clock=()=>Date.now(),stamp=()=>Date.now();
let sdk,db,auth;
const id=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
const key='color-light-v2:';
function at(obj,path){return path.split('/').filter(Boolean).reduce((o,k)=>o?.[k],obj)??null}
function assign(obj,path,value){let a=path.split('/').filter(Boolean),o=obj;for(const k of a.slice(0,-1))o=o[k]??={};if(value===null)delete o[a.at(-1)];else o[a.at(-1)]=value;}
let observers=[];
function localData(){return JSON.parse(localStorage.getItem(key+'db')||'{}')}
function refresh(){let data=localData();for(const f of observers)f.cb(at(data,f.path));}
window.addEventListener('storage',e=>{if(e.key===key+'db')refresh()});
export async function init(){if(!online){let k=key+'uid-'+role;uid=sessionStorage.getItem(k)||id();sessionStorage.setItem(k,uid);return;}const base='https://www.gstatic.com/firebasejs/10.14.1/';const [a,b,c]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-database.js')]);sdk=c;const app=a.initializeApp(conf);auth=b.initializeAuth(app,{persistence:[b.browserSessionPersistence,b.inMemoryPersistence]});await auth.authStateReady();if(!auth.currentUser)await b.signInAnonymously(auth);uid=auth.currentUser.uid;if(new URLSearchParams(location.search).get('transport')==='poll')c.forceLongPolling();db=c.getDatabase(app);c.onValue(c.ref(db,'.info/serverTimeOffset'),s=>{let offset=s.val()||0;clock=()=>Date.now()+offset});stamp=()=>c.serverTimestamp();}
export async function transact(path,fn){if(online)return sdk.runTransaction(sdk.ref(db,path),fn,{applyLocally:false});let d=localData();let v=fn(at(d,path));if(v===undefined)return;assign(d,path,v);localStorage.setItem(key+'db',JSON.stringify(d));refresh();}
export function watch(path,cb,err=console.error){if(online)return sdk.onValue(sdk.ref(db,path),s=>cb(s.val()),err);const f={path,cb};observers.push(f);cb(at(localData(),path));return ()=>{observers=observers.filter(x=>x!==f)}}
export async function read(path){return online?(await sdk.get(sdk.ref(db,path))).val():at(localData(),path)}
export async function write(path,value){if(online)return sdk.set(sdk.ref(db,path),value);let d=localData();assign(d,path,value);localStorage.setItem(key+'db',JSON.stringify(d));refresh();}
export async function patch(path,values){if(online)return sdk.update(sdk.ref(db,path),values);let d=localData();for(const [k,v] of Object.entries(values))assign(d,path+'/'+k,v);localStorage.setItem(key+'db',JSON.stringify(d));refresh();}
