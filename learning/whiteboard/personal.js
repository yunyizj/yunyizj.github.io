import {ink,bounds,setupTools} from './board-tools.js?v=30';
const $=id=>document.getElementById(id);const data={};let listener=null;let seq=0;const snapshot=v=>({val:()=>v});function onValue(p,cb){listener={p,cb};cb(snapshot(data[p]||{}));return ()=>{listener=null}}function push(p){const key=String(++seq);return {key,p:p+'/'+key}}async function set(r,v){const p=typeof r==='string'?r:r.p;const parts=p.split('/');const base=parts.slice(0,2).join('/');if(parts.length===2){data[base]=v||{}}else{data[base]??={};if(v===null)delete data[base][parts[2]];else data[base][parts[2]]=v}if(listener?.p===base)listener.cb(snapshot({...data[base]}))}
let uid="local",room="personal",meta={mode:document.body.dataset.mode,pages:1,drawing:true,started:true,closed:false},teacher=true,page=0,strokes={},off=[],offPage,tool='pen',zoom=1,ox=0,oy=0,active=null,pointers=new Map(),pinch=null,history=[],redoHistory=[];
const tools=['pen','eraser','pan','line','arrow','triangle','square','circle'];const shapes=['line','arrow','triangle','square','circle'];
const canvas=$('canvas'),ctx=canvas.getContext('2d');const path=s=>s;const error=e=>$('error').textContent=e.message||String(e);const canDraw=()=>!!meta&&(teacher||meta.drawing===true)&&!meta.closed&&meta.started===true;const safe=fn=>async()=>{try{$('error').textContent='';await fn()}catch(e){error(e)}};
function render(){const w=canvas.clientWidth,h=canvas.clientHeight,d=devicePixelRatio||1;if(w<=0||h<=0)return;if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);ctx.fillStyle=meta?.mode==='slides'?'#e9eef5':'#fff';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(ox,oy);ctx.scale(zoom,zoom);if(meta?.mode==='slides'){ctx.beginPath();ctx.rect(0,0,1600,900);ctx.clip();paintBG(ctx,page,0,0,1600,900,zoom)}else paintBG(ctx,0,-ox/zoom,-oy/zoom,w/zoom,h/zoom,zoom);ink(ctx,[...Object.values(strokes),...(active?.stroke?[active.stroke]:[])],drawStroke);ctx.restore();$('reset').textContent=Math.round(zoom*100)+'%'}
function drawStroke(ctx,s){ctx.strokeStyle=ctx.fillStyle=s.c;ctx.lineWidth=s.w;ctx.lineCap=ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(...s.p[0]);for(const p of s.p.slice(1))ctx.lineTo(...p);if(s.p.length===1){ctx.beginPath();ctx.arc(...s.p[0],s.w/2,0,Math.PI*2);ctx.fill();return}if(s.fill&&s.shape&&!['line','arrow'].includes(s.shape)){ctx.closePath();ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,Number(s.alpha)||0));ctx.fill();ctx.restore()}ctx.stroke()}
// Snap to existing geometry, in screen pixels rather than world units.
function snapPoint(q){
 let best=q,dist=10/zoom;
 const consider=p=>{if(!p||!inside(p))return;const d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<dist){best=[...p];dist=d}};
 for(const s of Object.values(strokes)){
  const p=s.p;if(!p?.length||s.c==='erase')continue;
  if(s.shape==='circle'&&p.length>4){const a=p[0],b=p[48],cx=(a[0]+b[0])/2,cy=(a[1]+b[1])/2,r=Math.hypot(a[0]-cx,a[1]-cy),d=Math.hypot(q[0]-cx,q[1]-cy);if(d>0)consider([cx+(q[0]-cx)*r/d,cy+(q[1]-cy)*r/d]);}
  else if(s.shape==='line'||s.shape==='arrow'){consider(p[0]);consider(p[1]);}
  else if(s.shape==='triangle'||s.shape==='square'){for(const v of p)consider(v);}
  else if(p.length===1)consider(p[0]);
 }
 return best;
}
function snappedShape(t,a,b,w){
 if(t==='line'||t==='arrow')return shapePoints(t,a,snapPoint(b),w);
 const pts=shapePoints(t,a,b,w);
 // Move the entire new shape by a small amount to align its nearest vertex.
 let delta=null,best=10/zoom;
 const candidates=t==='circle'?pts:pts.slice(0,-1);
 for(const v of candidates){const s=snapPoint(v),d=Math.hypot(s[0]-v[0],s[1]-v[1]);if(d>0&&d<best){best=d;delta=[s[0]-v[0],s[1]-v[1]];}}
 if(delta){const moved=pts.map(v=>[v[0]+delta[0],v[1]+delta[1]]);if(moved.every(inside))return moved;}
 return pts;
}
function shapePoints(t,a,b,w=4){const [x,y]=a,[u,v]=b,dx=u-x,dy=v-y;if(t==='line')return [a,b];if(t==='arrow'){const len=Math.hypot(dx,dy);if(!len)return [a,b];const h=Math.min(len*.4,Math.max(14,w*4)),ux=dx/len,uy=dy/len;return [a,b,[u-h*ux+h*.5*uy,v-h*uy-h*.5*ux],b,[u-h*ux-h*.5*uy,v-h*uy+h*.5*ux]];}if(t==='triangle')return [[(x+u)/2,y],[u,v],[x,v],[(x+u)/2,y]];const side=Math.max(Math.abs(dx),Math.abs(dy)),ex=x+(dx<0?-side:side),ey=y+(dy<0?-side:side);if(t==='square')return [a,[ex,y],[ex,ey],[x,ey],a];const r=side/2,cx=(x+ex)/2,cy=(y+ey)/2;return Array.from({length:97},(_,i)=>[cx+r*Math.cos(i*Math.PI/48),cy+r*Math.sin(i*Math.PI/48)])}
function fillUI(){ $('eraseTools').hidden=tool!=='eraser'||!canDraw();$('eraseValue').textContent=$('eraseSize').value;$('color').hidden=tool==='eraser'||tool==='pan';$('width').hidden=tool==='eraser'||tool==='pan'; $('fillTools').hidden=false;$('opacityTools').hidden=false;$('opacity').disabled=!canDraw()||!$('fill').checked;$('opacityValue').textContent=$('opacity').value+'%'}
$('eraseSize').oninput=fillUI;$('fill').onchange=fillUI;$('opacity').oninput=fillUI;
function fit(){const w=canvas.clientWidth,h=canvas.clientHeight;zoom=meta?.mode==='slides'?Math.min(w/1600,h/900):1;ox=meta?.mode==='slides'?(w-1600*zoom)/2:0;oy=meta?.mode==='slides'?(h-900*zoom)/2:0;render()}
function selectPage(n){active=null;page=n;offPage?.();strokes={};offPage=onValue(path(`strokes/${page}`),s=>{strokes=s.val()||{};render();refreshThumbs()},error);pageButtons();syncBG();fit()}
function pageButtons(){const list=$('pageList');list.replaceChildren();for(let i=0;i<(meta?.pages||1);i++){const b=document.createElement('button');const thumb=document.createElement('canvas');thumb.width=160;thumb.height=90;thumb.dataset.page=i;b.append(thumb,document.createTextNode(String(i+1)));paintThumb(thumb,i);b.className=i===page?'selected':'';b.onclick=()=>selectPage(i);list.append(b)}$('addPage').disabled=!canDraw()||meta.pages>=20}
function sync(){syncBG(); $('clear').hidden=!(teacher||meta.mode==='slides');$('clear').disabled=!canDraw(); if($('lock')){$('lock').hidden=!teacher;$('lock').textContent=meta.drawing?'學生作畫：開':'學生作畫：關';}if($('permission')){$('permission').hidden=!meta.closed&&meta.drawing;$('permission').textContent=meta.closed?'房間已結束':'僅能瀏覽';}for(const id of ['pen','eraser','undo','color','width',...shapes,'fill','opacity'])$(id).disabled=!canDraw();if(!canDraw()&&active?.kind==='pen')active=null;$('pages').hidden=meta.mode!=='slides';pageButtons();fillUI();render()}
$('addPage').onclick=()=>{if(meta.pages<20){meta.pages++;selectPage(meta.pages-1)}};
document.querySelector('header .brand').onclick=e=>{e.preventDefault();$('leave').click()};$('leave').onclick=()=>{if(confirm('返回首頁？目前白板將不保留。'))location.href='index.html'};
for(const t of tools)$(t).onclick=()=>{tool=t;for(const a of tools){$(a).classList.toggle('selected',a===t);$(a).setAttribute('aria-pressed',String(a===t))}fillUI()};
function scale(z,x=canvas.clientWidth/2,y=canvas.clientHeight/2){z=Math.max(.08,Math.min(8,z));ox=x-(x-ox)*z/zoom;oy=y-(y-oy)*z/zoom;zoom=z;render()}
$('plus').onclick=()=>scale(zoom*1.25);$('minus').onclick=()=>scale(zoom/1.25);$('reset').onclick=fit;canvas.addEventListener('wheel',e=>{e.preventDefault();const r=canvas.getBoundingClientRect();scale(zoom*Math.exp(-e.deltaY*.001),e.clientX-r.left,e.clientY-r.top)},{passive:false});
const point=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};const world=p=>p.map((v,i)=>Math.round((v-(i?oy:ox))/zoom*10)/10);const inside=p=>meta.mode!=='slides'||(p[0]>=0&&p[0]<=1600&&p[1]>=0&&p[1]<=900);
function erase(p){if(active?.stroke?.p.length<10000)active.stroke.p.push(p);render()}
canvas.onpointerdown=e=>{if(!meta)return;canvas.setPointerCapture(e.pointerId);const p=point(e);pointers.set(e.pointerId,p);if(pointers.size===2){active=null;const [a,b]=pointers.values();pinch={dist:Math.hypot(a[0]-b[0],a[1]-b[1]),mid:[(a[0]+b[0])/2,(a[1]+b[1])/2]};return}if(pointers.size>1)return;if(tool==='pan'||e.button===1||!canDraw()){active={kind:'pan',p};return}let q=world(p);if(!inside(q))return;if(shapes.includes(tool))q=snapPoint(q);if(tool==='eraser'){active={kind:'erase',page,stroke:{uid,c:'erase',w:1,ew:Number($('eraseSize').value)/zoom,p:[q]}};render()}else active={kind:'pen',stroke:{uid,c:$('color').value,w:Number($('width').value),p:[q],...(shapes.includes(tool)?{shape:tool,fill:!['line','arrow'].includes(tool)&&$('fill').checked,alpha:Number($('opacity').value)/100}:{})},start:q,page};render()};
canvas.onpointermove=e=>{if(!pointers.has(e.pointerId))return;const p=point(e);pointers.set(e.pointerId,p);if(pinch&&pointers.size===2){const [a,b]=pointers.values(),dist=Math.hypot(a[0]-b[0],a[1]-b[1]),mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];ox+=mid[0]-pinch.mid[0];oy+=mid[1]-pinch.mid[1];scale(zoom*dist/Math.max(1,pinch.dist),...mid);pinch={dist,mid};return}if(!active)return;if(active.kind==='pan'){ox+=p[0]-active.p[0];oy+=p[1]-active.p[1];active.p=p}else if(canDraw()){const q=world(p);if(active.kind==='erase')erase(q);else if(inside(q)){if(active.stroke.shape)active.stroke.p=snappedShape(active.stroke.shape,active.start,q,active.stroke.w);else if(active.stroke.p.length<10000)active.stroke.p.push(q)}}render()};
function end(e,cancel=false){pointers.delete(e.pointerId);if(pinch){if(!pointers.size)pinch=null;active=null;return}const a=active;active=null;if(!cancel&&a?.stroke?.shape){const q=world(point(e));if(inside(q))a.stroke.p=snappedShape(a.stroke.shape,a.start,q,a.stroke.w)}if(!cancel&&a?.stroke&&canDraw()){const r=push(path(`strokes/${a.page}`));strokes[r.key]=a.stroke;redoHistory=redoHistory.filter(h=>h.page!==a.page);history.push({page:a.page,id:r.key});set(r,a.stroke).catch(error)}render()};canvas.onpointerup=e=>end(e);canvas.onpointercancel=e=>end(e,true);let historyBusy=false;async function historyStep(redo){if(!canDraw()||historyBusy)return;const target=page,source=redo?redoHistory:history;const i=source.findLastIndex(h=>h.page===target);if(i<0)return;const h=source[i],stroke=redo?h.stroke:strokes[h.id];if(!stroke)return;historyBusy=true;try{await set(path(`strokes/${target}/${h.id}`),redo?stroke:null);source.splice(i,1);(redo?history:redoHistory).push({...h,stroke})}finally{historyBusy=false}}$('undo').onclick=safe(()=>historyStep(false));new ResizeObserver(render).observe(canvas);

$('clear').onclick=safe(async()=>{if(!canDraw()||(!teacher&&meta.mode!=='slides'))return;const target=page,code=room;if(!confirm(meta.mode==='slides'?'清除目前頁面的所有筆跡？':'清除整塊共享畫布？'))return;if(room!==code||!canDraw())return;await set(path(`strokes/${target}`),null);history=history.filter(h=>h.page!==target);redoHistory=redoHistory.filter(h=>h.page!==target)});
if($('download'))$('download').onclick=safe(exportPDF);



let backgrounds={},pageCache={},previewOff=[];
function bgFor(i){return backgrounds[i]||{pattern:meta?.mode==='slides'?'blank':'dots',color:'#ffffff'}}
function paintBG(c,i,x,y,w,h,z=1){const b=bgFor(i);c.fillStyle=b.color;c.fillRect(x,y,w,h);if(b.pattern==='blank')return;const step=32*Math.max(1,Math.ceil(.5/z));c.strokeStyle=c.fillStyle='#94a3b8';c.globalAlpha=.45;c.lineWidth=1/z;c.beginPath();for(let a=Math.floor(x/step)*step;a<x+w;a+=step){if(b.pattern==='grid'){c.moveTo(a,y);c.lineTo(a,y+h)}else for(let v=Math.floor(y/step)*step;v<y+h;v+=step){c.moveTo(a+1/z,v);c.arc(a,v,1/z,0,Math.PI*2)}}if(b.pattern==='grid'){for(let v=Math.floor(y/step)*step;v<y+h;v+=step){c.moveTo(x,v);c.lineTo(x+w,v)}c.stroke()}else c.fill();c.globalAlpha=1}
function paintThumb(c,i){const t=c.getContext('2d');t.setTransform(.1,0,0,.1,0,0);paintBG(t,i,0,0,1600,900,.1);ink(t,Object.values(i===page?strokes:data[`strokes/${i}`]||{}),drawStroke)}
function refreshThumbs(){document.querySelectorAll('#pageList canvas').forEach(c=>paintThumb(c,Number(c.dataset.page)))}
function syncBG(){if(!meta)return;const slides=meta.mode==='slides';$('backgroundTools').hidden=!(teacher||slides);$('bgPattern').disabled=$('bgColor').disabled=!canDraw();$('fitPage').hidden=!slides; $('fitPage').disabled=false;const b=bgFor(page);$('bgPattern').value=b.pattern;$('bgColor').value=b.color;}
$('fitPage').onclick=()=>{if(!false)fit()};
async function changeBG(){if(!canDraw()||(!teacher&&meta.mode!=='slides'))return;const b={pattern:$('bgPattern').value,color:$('bgColor').value};backgrounds[page]=b;render();refreshThumbs()}
$('bgPattern').onchange=safe(changeBG);$('bgColor').onchange=safe(changeBG);
async function exportPDF(){if(!teacher||!meta)return;const PDF=window.jspdf?.jsPDF;if(!PDF)throw Error('PDF 元件尚未載入');const slides=meta.mode==='slides',[bx,by,bw,bh]=slides?[0,0,1600,900]:bounds(strokes),factor=Math.min(1,4096/Math.max(bw,bh)),w=Math.max(1,Math.ceil(bw*factor)),h=Math.max(1,Math.ceil(bh*factor));const pdf=new PDF({orientation:w>=h?'landscape':'portrait',unit:'pt',format:[w*.75,h*.75]});const count=slides?meta.pages:1;for(let i=0;i<count;i++){const out=document.createElement('canvas');out.width=w;out.height=h;const c=out.getContext('2d');if(!slides){c.scale(factor,factor);c.translate(-bx,-by);paintBG(c,0,bx,by,bw,bh,factor)}else paintBG(c,i,0,0,w,h);const list=slides?(data[`strokes/${i}`]||{}):strokes;ink(c,Object.values(list),drawStroke);if(i)pdf.addPage([w*.75,h*.75],w>=h?'landscape':'portrait');pdf.addImage(out.toDataURL('image/png'),'PNG',0,0,w*.75,h*.75)}pdf.save(`whiteboard-${room}.pdf`)}

$('roomLabel').textContent=meta.mode==='slides'?'簡報模式':'無限畫布';sync();selectPage(0);requestAnimationFrame(fit);

setupTools({canvas,toolbar:document.querySelector(".bar.tools"),root:$("board"),eraseActive:()=>tool==="eraser"&&canDraw(),eraseDiameter:()=>Number($("eraseSize").value),onResize:render});

$('redo').onclick=safe(()=>historyStep(true));
