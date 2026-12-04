import {plan,stockFor,mystery} from './bank.js?v=4';
export const types={puzzle:'拼色塊',predict:'判斷呈色圖案',reflector:'選擇原始色塊圖案',lamp:'選擇照射色光',custom:'自訂文字選擇題'};
const lamps=[1,2,4,3,6,5,7];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const num=(v,d,min,max)=>Number.isFinite(Number(v))&&String(v).trim()!==''?Math.max(min,Math.min(max,Math.floor(Number(v)))):d;
export function generate({type='puzzle',size=3,count=1,points=10,bonus=5,duration=60,studentLight=true,lamp=0,prompt='',options=[],answer=0,offset=0}={}){
 size=num(size,3,3,5);count=num(count,1,1,18);points=num(points,10,0,999);bonus=num(bonus,5,0,99);duration=num(duration,60,1,3600);lamp=Number(lamp);const base=plan({n3:size===3?18:0,n4:size===4?18:0,n5:size===5?18:0,includeMystery:false});
 const conf={points,bonus,duration,studentLight:!!studentLight};
 if(type==='custom'){if(!prompt.trim()||options.length!==4||options.some(v=>!v.trim())||new Set(options.map(v=>v.trim())).size!==4)throw Error('請填寫題目及四個不同選項');return [{...conf,kind:'choice',type,n:1,boards:1,stock:[1,1,1,1,0,0,0,0],prompt:prompt.trim(),options:options.map(v=>({text:v.trim()})),answer:num(answer,0,0,3)}]}
 return Array.from({length:count},(_,i)=>{const q=base[(offset+i)%base.length];if(type==='puzzle')return {...q,...conf,type,kind:'puzzle'};
 const n=size,L=lamps.includes(lamp)?lamp:lamps[(i+offset)%lamps.length];let source=stockFor(q).solution[0].slice(); // ensure varied reflectors including all primaries
 source[0]=7;source[1]=1;source[2]=2;source[3]=4;
 const target=source.map(c=>c&L);let prompt,opts,correct;
 const image=cells=>({n,cells});const wrong=(cells,project)=>{const out=[],seen=new Set([project(cells).join(',')]);for(let j=0;j<cells.length&&out.length<3;j++){for(let c=0;c<8&&out.length<3;c++){const v=cells.slice();v[j]=c;const k=project(v).join(',');if(!seen.has(k)){seen.add(k);out.push(v)}}}return out};
 if(type==='predict'){prompt='打指定色光時，會看見哪個圖案？';correct=image(target);opts=[correct,...wrong(source,v=>v.map(c=>c&L)).map(v=>image(v.map(c=>c&L)))];}
 else if(type==='reflector'){prompt='哪個原始色塊圖案符合指定呈色？';correct=image(source);opts=[correct,...wrong(source,v=>v.map(c=>c&L)).map(image)];}
 else if(type==='lamp'){prompt='照射哪種色光，會得到右方圖案？';correct={light:L};opts=[correct,...shuffle(lamps.filter(x=>x!==L)).slice(0,3).map(light=>({light}))];}
 else throw Error('未知題型');
 opts=shuffle(opts);return {...conf,kind:'choice',type,gridSize:n,n:1,boards:1,stock:[1,1,1,1,0,0,0,0],prompt,source:type==='reflector'?null:image(source),target:type==='predict'?null:image(target),lamp:type==='lamp'?null:L,options:opts,answer:opts.indexOf(correct)};
 });
}
export const mysteryQuestion=()=>({...mystery,kind:'puzzle',type:'mystery',stock:stockFor(mystery).stock,duration:0,points:10,bonus:5,studentLight:true});
export function initialQuestions(s={}){return plan(s).filter(q=>!q.mystery).map(q=>({...q,type:'puzzle',kind:'puzzle',points:10,bonus:5,studentLight:s.trialLights?.[q.id]??true})).concat(s.includeMystery===false?[]:[{...mysteryQuestion(),studentLight:s.trialLights?.mystery??true}]);}
