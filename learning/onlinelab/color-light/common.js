export const colors=[['黑','#000000'],['紅','#ff0000'],['綠','#00ff00'],['黃','#ffff00'],['藍','#0000ff'],['洋紅','#ff00ff'],['青','#00ffff'],['白','#ffffff']];
export const lights=[7,1,2,4,3,6,5];
export const $=s=>document.querySelector(s), app=$('#app');
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const roomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('');
export const validRoom=s=>/^[a-f0-9]{24}$/.test(s||'');
export const blank=q=>Array.from({length:q.boards},()=>Array(q.n*q.n).fill(-1));
export const remaining=(q,b)=>{let s=q.stock.slice();b.flat().forEach(c=>{if(c>=0)s[c]--});return s};
export function stockOK(q,b){return Array.isArray(b)&&b.length===q.boards&&b.every(a=>Array.isArray(a)&&a.length===q.n*q.n&&a.every(c=>Number.isInteger(c)&&c>=-1&&c<=7))&&remaining(q,b).every(n=>n>=0)}
export const fmt=ms=>{const s=Math.max(0,Math.ceil(ms/1000));return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`};
export const groupLabel=g=>g?.name || (g?.seats?.length?g.seats.join('、')+' 號':'未命名');
export const sortEntries=(a,b)=>Number(!!a[1].forced)-Number(!!b[1].forced)||a[1].submittedAt-b[1].submittedAt||a[0].localeCompare(b[0]);
export function toast(s){const t=$('#toast');t.textContent=s;t.hidden=false;clearTimeout(toast.id);toast.id=setTimeout(()=>t.hidden=true,2600)}
export function question(q){return q.conditions.map(c=>`<div>打 <span style="color:${c.light===1?'#ff8585':c.light===2?'#80f0a0':c.light===4?'#94b5ff':colors[c.light][1]}">${colors[c.light][0]}光</span>，呈現 <span>${esc(c.text)}</span></div>`).join('')}
export function lightButtons(l,act){return `<div class="lightbar">${lights.map(c=>`<button class="${c===l?'active':''}" data-${act}="${c}"><i class="dot" style="background:${colors[c][1]}"></i>${colors[c][0]}光</button>`).join('')}</div>`}
export function boardHTML(q,b,light,editable=false){return `<div class="boards ${q.boards>1?'multi':''} ${editable?'editable':''}">${b.map((board,bi)=>`<div class="board" style="--n:${q.n}">${board.map((c,i)=>`<${editable?'button':'div'} ${editable?'type="button" data-cell="'+bi+','+i+'" aria-label="第 '+(bi+1)+' 板第 '+(i+1)+' 格"':''} class="cell ${c<0?'empty':''}" style="background:${c<0?'#303a4a':colors[c&light][1]}"></${editable?'button':'div'}>`).join('')}</div>`).join('')}</div>`}
export function targets(q){return `<div class="targets">${q.conditions.map(c=>`<div class="target"><span class="muted">${colors[c.light][0]}光</span>${c.masks.map(m=>`<div class="target-grid" style="--n:${q.n}">${m.map(v=>`<i class="${v?'on':''}"></i>`).join('')}</div>`).join('')}</div>`).join('')}</div>`}
export function normalizeBoards(q,b){if(!Array.isArray(b)||b.length!==q.boards||b.some(x=>!Array.isArray(x)||x.length!==q.n*q.n||x.some(c=>!Number.isInteger(c)||c< -1||c>7)))return blank(q);return b.map(x=>x.slice())}
export function tick(state,clock){const q=state?.round;const t=state?.phase==='play'&&q?.duration?Math.max(0,q.endAt-clock()):state?.phase==='review'?0:q?.duration*1000||0;document.querySelectorAll('[data-clock]').forEach(el=>{el.textContent=state?.phase==='review'?'結算':q?.mystery?'不限時':fmt(t);el.classList.toggle('over',!q?.mystery&&t===0)});return t}

// Close atomically from the latest room snapshot; never replace voluntary submissions.
export function settleRound(s,rid,at){if(!s||s.meta?.phase!=='play'||s.meta.round?.rid!==rid)return undefined;const m=s.meta,q=m.round,closed=q.mystery?at:Math.min(at,q.endAt);s.entries=s.entries||{};const es=s.entries[rid]||(s.entries[rid]={});for(const id of Object.keys(m.roster||{})){if(Number.isFinite(es[id]?.submittedAt))continue;es[id]={boards:normalizeBoards(q,es[id]?.boards),submittedAt:Math.max(q.startedAt,closed),elapsed:Math.max(0,closed-q.startedAt),forced:true}}m.phase='review';m.closedAt=at;return s}
