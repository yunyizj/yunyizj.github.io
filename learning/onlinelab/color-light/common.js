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
// Render the exact target under its incident light (not a generic white glyph).
export function question(q){if(q.kind==='choice')return choiceQuestion(q);return `<div class="question-patterns">${q.conditions.map(c=>`<div class="question-pattern ${q.boards>1?'pattern-multi':''}"><span class="question-label">打 <span class="question-light" style="--lamp:${colors[c.light][1]}">${colors[c.light][0]}光</span> 時，出現</span><div class="question-boards" role="img" aria-label="${esc(colors[c.light][0]+'光目標：'+c.text)}">${c.masks.map(m=>`<div class="question-board" style="--n:${q.n}">${m.map(v=>`<i style="background:${v?colors[c.light][1]:'#000000'}"></i>`).join('')}</div>`).join('')}</div></div>`).join('')}</div>`}
export function lightButtons(l,act){return `<div class="lightbar">${lights.map(c=>`<button class="${c===l?'active':''}" data-${act}="${c}"><i class="dot" style="background:${colors[c][1]}"></i>${colors[c][0]}光</button>`).join('')}</div>`}
export function boardHTML(q,b,light,editable=false){return `<div class="boards ${q.boards>1?'multi':''} ${editable?'editable':''}">${b.map((board,bi)=>`<div class="board" style="--n:${q.n}">${board.map((c,i)=>`<${editable?'button':'div'} ${editable?'type="button" data-cell="'+bi+','+i+'" aria-label="第 '+(bi+1)+' 板第 '+(i+1)+' 格"':''} class="cell ${c<0?'empty':''}" style="background:${c<0?'#303a4a':colors[c&light][1]}"></${editable?'button':'div'}>`).join('')}</div>`).join('')}</div>`}
export function normalizeBoards(q,b){if(!Array.isArray(b)||b.length!==q.boards||b.some(x=>!Array.isArray(x)||x.length!==q.n*q.n||x.some(c=>!Number.isInteger(c)||c< -1||c>7)))return blank(q);return b.map(x=>x.slice())}
export function tick(state,clock){const q=state?.round;const t=state?.phase==='play'&&q?.duration?Math.max(0,q.endAt-clock()):state?.phase==='review'?0:q?.duration*1000||0;document.querySelectorAll('[data-clock]').forEach(el=>{el.textContent=state?.phase==='review'?'結算':q?.mystery?'不限時':fmt(t);el.classList.toggle('over',!q?.mystery&&t===0)});return t}

// Full board, legal inventory, and exact reflected colour in every target cell.
export function correctAnswer(q,b,key=q.answer){if(q.kind==='choice')return stockOK(q,b)&&Number.isInteger(key)&&b[0][0]===key;return stockOK(q,b)&&b.every(a=>a.every(c=>c>=0))&&q.conditions.every(k=>k.masks.every((mask,bi)=>mask.every((v,i)=>(b[bi][i]&k.light)===(v?k.light:0))))}
// Base 10; first five correct voluntary submissions get +5/+4/+3/+2/+1.
// Equal server timestamps share the same rank; forced submissions never get a speed bonus.
export function gradeRound(q,es,key=q.answer){const result={};let seen=0,rank=0,last=null;for(const [id,e] of Object.entries(es).sort(sortEntries)){const correct=correctAnswer(q,e.boards,key);let bonus=0,correctRank=0;if(correct&&!e.forced){seen++;if(e.submittedAt!==last){rank=seen;last=e.submittedAt}correctRank=rank;bonus=Math.max(0,(q.bonus??5)+1-rank)}e.grade=correct?'correct':'wrong';e.elapsed=Math.max(0,e.submittedAt-q.startedAt);result[id]={score:correct?(q.points??10)+bonus:0,bonus,rank:correctRank}}return result}
// Close atomically from the latest room snapshot; never replace voluntary submissions.
export function settleRound(s,rid,at){if(!s||s.meta?.phase!=='play'||s.meta.round?.rid!==rid)return undefined;const m=s.meta,q=m.round,closed=q.mystery?at:Math.min(at,q.endAt);s.entries=s.entries||{};const es=s.entries[rid]||(s.entries[rid]={});for(const id of Object.keys(m.roster||{})){if(Number.isFinite(es[id]?.submittedAt))continue;es[id]={boards:normalizeBoards(q,es[id]?.boards),submittedAt:Math.max(q.startedAt,closed),elapsed:Math.max(0,closed-q.startedAt),forced:true}}m.scoreResults=m.scoreResults||{};m.scoreResults[rid]=gradeRound(q,es,s.answerKeys?.[rid]??q.answer);if(q.kind==='choice')q.correctChoice=s.answerKeys?.[rid]??q.answer;m.phase='review';m.closedAt=at;return s}

export const letters=['A','B','C','D'];
export function miniImage(pic){return `<div class="question-board mini-image" style="--n:${pic.n}">${pic.cells.map(c=>`<i style="background:${colors[c][1]}"></i>`).join('')}</div>`}
export function optionContent(o){return o.cells?miniImage(o):o.light?`<span class="option-lamp"><i class="dot" style="background:${colors[o.light][1]}"></i>${colors[o.light][0]}光</span>`:esc(o.text)}
export function choiceOptions(q,selected=-1,editable=false,key=-1){return `<div class="choice-options">${q.options.map((o,i)=>`<${editable?'button':'div'} class="choice-option ${selected===i?'active':''} ${key===i?'key':''}" ${editable?'type="button" data-choice="'+i+'"':''}><b>${letters[i]}</b>${optionContent(o)}</${editable?'button':'div'}>`).join('')}</div>`}
export function choiceQuestion(q,selected=-1,editable=false,key=-1){return `<div class="choice-question"><div class="choice-prompt">${esc(q.prompt)}</div><div class="choice-context">${q.source?`<div><span>白光下</span>${miniImage(q.source)}</div>`:''}${q.lamp?`<span class="option-lamp"><i class="dot" style="background:${colors[q.lamp][1]}"></i>${colors[q.lamp][0]}光</span>`:''}${q.target?`<div><span>照射後</span>${miniImage(q.target)}</div>`:''}</div>${choiceOptions(q,selected,editable,key)}</div>`}
