import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,signInAnonymously} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getDatabase,ref,set,get,update,onValue,push,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';
import {firebaseConfig} from './config.js';
export const $=id=>document.getElementById(id), err=e=>{$('error').textContent=e.message||String(e)};
export const app=initializeApp(firebaseConfig), db=getDatabase(app), auth=getAuth(app);
export const login=()=>signInAnonymously(auth).then(x=>x.user.uid);
export {ref,set,get,update,onValue,push,runTransaction,serverTimestamp};
export function draw(canvas,strokes){const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);for(const s of Object.values(strokes||{})){const p=s.p||[];if(!p.length)continue;c.globalCompositeOperation=s.c==='erase'?'destination-out':'source-over';c.strokeStyle=c.fillStyle=s.c==='erase'?'#000':s.c;c.lineWidth=(s.ew||s.w)*canvas.width/1600;c.lineCap='round';c.lineJoin='round';c.beginPath();c.moveTo(p[0][0]*canvas.width,p[0][1]*canvas.height);for(const a of p.slice(1))c.lineTo(a[0]*canvas.width,a[1]*canvas.height);if(p.length===1){c.arc(p[0][0]*canvas.width,p[0][1]*canvas.height,c.lineWidth/2,0,Math.PI*2);c.fill()}else c.stroke()}c.globalCompositeOperation="source-over"}
