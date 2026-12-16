import {plan,stockFor,mystery} from './bank.js?v=23';
export const types={puzzle:'拼色塊',predict:'判斷呈色圖案',reflector:'選擇原始色塊圖案',lamp:'選擇照射色光',custom:'自訂文字選擇題'};
const lamps=[1,2,4,3,5,6,7];
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const num=(v,d,min,max)=>Number.isFinite(Number(v))&&String(v).trim()!==''?Math.max(min,Math.min(max,Math.floor(Number(v)))):d;
export function generate({type='puzzle',size=3,count=1,points=10,bonus=5,duration=90,studentLight=false,lamp=0,prompt='',options=[],answer=0,offset=0,practice=false,trialAt=0,lightCount=0,advanced=false}={}){
 size=num(size,3,3,5);count=num(count,1,1,18);points=num(points,10,0,999);bonus=num(bonus,5,0,99);duration=num(duration,90,1,3600);lamp=Number(lamp);const base=plan({n3:size===3?18:0,n4:size===4?18:0,n5:size===5?18:0,includeMystery:false});
 const conf={points,bonus,duration,studentLight:!!studentLight,practice:!!practice,trialAt:num(trialAt,0,0,3600)};
 if(type==='custom'){if(!prompt.trim()||options.length!==4||options.some(v=>!v.trim())||new Set(options.map(v=>v.trim())).size!==4)throw Error('請填寫題目及四個不同選項');return [{...conf,kind:'choice',type,n:1,boards:1,stock:[1,1,1,1,0,0,0,0],prompt:prompt.trim(),options:options.map(v=>({text:v.trim()})),answer:num(answer,0,0,3)}]}
 return Array.from({length:count},(_,i)=>{const q=base[(offset+i)%base.length];if(type==='puzzle'){
 const wanted=Number(lightCount)|| (size===3?1:size===5?2:q.conditions.length);
 const conditions=q.conditions.slice(0,Math.min(2,Math.max(1,wanted)));
 if(wanted===2&&conditions.length===1){const first=conditions[0];const other=base.flatMap(v=>v.conditions).find(c=>c.light!==first.light&&c.masks[0].join('')!==first.masks[0].join(''));conditions.push(other)}
 if(advanced){
 // Use the two components of a mixed lamp as the contrasting pixel colours.
 // The complementary primary can encode a second independent pattern.
 const mix=[3,5,6][(offset+i)%3], bits=[1,2,4].filter(b=>mix&b), complement=7^mix;
 const second=conditions[1];
 const counts=Array(8).fill(0);
 const firstMasks=conditions[0].masks.map((m,b)=>m.map((v,j)=>{
   const c=bits[v?0:1] | (second?(second.masks[b][j]?complement:0):((j+b+i)%2?complement:0));
   counts[c]++;return c;
 }));
 const targets=[{...conditions[0],light:mix,masks:firstMasks.map(m=>m.map(c=>c&mix))}];
 if(second)targets.push({...second,light:complement,masks:firstMasks.map(m=>m.map(c=>c&complement))});
 const stock=counts.slice(); const spare=[1,2,3,4,5,6].filter(c=>counts[c]>0).sort((a,b)=>counts[a]-counts[b]);spare.slice(0,2).forEach(c=>stock[c]++);
 return {...q,...conf,type,kind:'puzzle',advanced:true,conditions:targets,stock};
 }
 const revised={...q,conditions};return {...revised,stock:stockFor(revised).stock,...conf,type,kind:'puzzle'};
 }
 const n=size,L=lamps.includes(lamp)?lamp:lamps[(i+offset)%lamps.length];let source=stockFor(q).solution[0].slice(); // ensure varied reflectors including all primaries
 source[0]=7;source[1]=1;source[2]=2;source[3]=4;
 const target=source.map(c=>c&L);let prompt,opts,correct;
 const image=cells=>({n,cells});const wrong=(cells,project)=>{const out=[],seen=new Set([project(cells).join(',')]);for(let j=0;j<cells.length&&out.length<3;j++){for(let c=0;c<8&&out.length<3;c++){const v=cells.slice();v[j]=c;const k=project(v).join(',');if(!seen.has(k)){seen.add(k);out.push(v)}}}return out};
 if(type==='predict'){prompt='打指定色光時，會看見哪個圖案？';correct=image(target);opts=[correct,...wrong(source,v=>v.map(c=>c&L)).map(v=>image(v.map(c=>c&L)))];}
 else if(type==='reflector'){prompt='哪個原始色塊圖案符合指定呈色？';correct=image(source);opts=[correct,...wrong(source,v=>v.map(c=>c&L)).map(image)];}
 else if(type==='lamp'){prompt='照射哪種色光，會得到右方圖案？';correct={light:L};opts=[correct,...shuffle(lamps.filter(x=>x!==L)).slice(0,2).map(light=>({light}))];}
 else throw Error('未知題型');
 opts=shuffle(opts);return {...conf,kind:'choice',type,gridSize:n,n:1,boards:1,stock:[1,1,1,1,0,0,0,0],prompt,source:type==='reflector'?null:image(source),target:type==='predict'?null:image(target),lamp:type==='lamp'?null:L,options:opts,answer:opts.indexOf(correct)};
 });
}
const alphabet={A:'010/101/111/101/101',B:'110/101/110/101/110',C:'111/100/100/100/111',D:'110/101/101/101/110',E:'111/100/110/100/111',F:'111/100/110/100/100',G:'111/100/101/101/111',H:'101/101/111/101/101',I:'111/010/010/010/111',J:'111/001/001/101/111',K:'101/101/110/101/101',L:'100/100/100/100/111',M:'101/111/111/101/101',N:'101/111/111/111/101',O:'111/101/101/101/111',P:'110/101/110/100/100',Q:'111/101/101/111/001',R:'110/101/110/101/101',S:'111/100/111/001/111',T:'111/010/010/010/010',U:'101/101/101/101/111',V:'101/101/101/101/010',W:'101/101/111/111/101',X:'101/101/010/101/101',Y:'101/101/010/010/010',Z:'111/001/010/100/111',0:'111/101/101/101/111',1:'010/110/010/010/111',2:'111/001/111/100/111',3:'111/001/111/001/111',4:'101/101/111/001/001',5:'111/100/111/001/111',6:'111/100/111/101/111',7:'111/001/010/010/010',8:'111/101/111/101/111',9:'111/101/111/001/111'};
export function mysteryQuestion(school='LSJH',className='801'){school=String(school).trim().toUpperCase();className=String(className).trim().toUpperCase();if(!/^[A-Z]{1,6}$/.test(school)||!/^[A-Z0-9]{1,6}$/.test(className))throw Error('學校縮寫限 1–6 個英文字母；班級限 1–6 個英數字');const boards=Math.max(school.length,className.length);const masks=t=>Array.from({length:boards},(_,i)=>alphabet[t[i]]?alphabet[t[i]].split('/').flatMap(r=>[0,...r.split('').map(Number),0]):Array(25).fill(0));const q={...mystery,boards,school,className,conditions:[{light:1,text:school,masks:masks(school)},{light:4,text:className,masks:masks(className)}]};return {...q,kind:'puzzle',type:'mystery',stock:stockFor(q).stock,duration:0,points:10,bonus:5,studentLight:false,trialAt:0,practice:false}}

export function initialQuestions(s={}){return plan(s).filter(q=>!q.mystery).map(q=>({...q,type:'puzzle',kind:'puzzle',points:10,bonus:5,studentLight:s.trialLights?.[q.id]??false})).concat(s.includeMystery===false?[]:[{...mysteryQuestion(),studentLight:s.trialLights?.mystery??false}]);}

export function defaultQuestions(){const qs=initialQuestions({n3:3,n4:2,n5:1,includeMystery:false});return qs.map((q,i)=>({...q,duration:q.mystery?0:90,studentLight:false,trialAt:0,practice:i===0,points:i===0?0:10}));}
// Explicit compact glyphs: only offer sizes with legible, authored patterns.
const compact3={L:'100/100/111',J:'001/101/111',H:'101/111/101',U:'101/101/111',C:'111/100/111',T:'111/010/010',I:'111/010/111',O:'111/101/111',F:'111/110/100',V:'101/101/010',X:'101/010/101',Y:'101/010/010',7:'111/001/001',0:'111/101/111',1:'010/010/010',4:'101/111/001'};
const compact4={A:'0110/1001/1111/1001',B:'1110/1001/1110/1111',C:'1111/1000/1000/1111',D:'1110/1001/1001/1110',E:'1111/1000/1110/1111',F:'1111/1000/1110/1000',G:'1111/1000/1011/1111',H:'1001/1001/1111/1001',I:'1110/0100/0100/1110',J:'0011/0001/1001/1111',K:'1001/1010/1100/1010',L:'1000/1000/1000/1111',M:'1001/1111/1001/1001',N:'1001/1101/1011/1001',O:'1111/1001/1001/1111',P:'1110/1001/1110/1000',Q:'1110/1010/1110/0001',R:'1110/1001/1110/1001',S:'1111/1100/0011/1111',T:'1110/0100/0100/0100',U:'1001/1001/1001/1111',V:'1001/1001/1001/0110',W:'1001/1001/1111/1001',X:'1001/0110/0110/1001',Y:'1001/0110/0010/0010',Z:'1111/0010/0100/1111',0:'1111/1001/1001/1111',1:'0100/1100/0100/1110',2:'1110/0010/0100/1111',3:'1110/0110/0010/1110',4:'1001/1111/0001/0001',5:'1111/1100/0011/1111',6:'1111/1000/1111/1111',7:'1111/0001/0010/0100',8:'1111/1111/1001/1111',9:'1111/1001/1111/0001'};
// Avoid very ambiguous compressed glyphs rather than distort the five-row design.
for(const c of 'BMSW568')delete compact4[c];
compact4['5']='1111/1000/1110/0010';
const specialMask=(c,n)=>n===5?alphabet[c]?.split('/').flatMap(r=>[0,...r.split('').map(Number),0]):(n===3?compact3:compact4)[c]?.replaceAll('/','').split('').map(Number);
export function specialSizes(red,blue){return [3,4,5].filter(n=>specialMask(red,n)?.length===n*n&&specialMask(blue,n)?.length===n*n)}
export function allowedSpecialSizes(p){const valid=specialSizes(p.red,p.blue);const chosen=Array.isArray(p.sizes)?valid.filter(n=>p.sizes.includes(n)):valid;return chosen.length?chosen:valid;}
export function specialQuestion(red,blue,order,n=5){if(!specialSizes(red,blue).includes(n))throw Error('此字元組合不支援所選格數');const q={id:'special-'+order,n,boards:1,kind:'puzzle',type:'puzzle',specialOrder:order,conditions:[{light:1,text:red,masks:[specialMask(red,n)]},{light:4,text:blue,masks:[specialMask(blue,n)]}],duration:90,points:10,bonus:5,studentLight:false,trialAt:0,practice:false};return {...q,stock:stockFor(q).stock}}
export const defaultSpecialPairs=()=>[{red:'L',blue:'J'},{red:'S',blue:'H'}];
export const specialEligible=q=>q.type!=='drawn'&&q.kind==='puzzle'&&!q.practice&&!q.mystery&&!q.advanced;
export function insertSpecial(qs,pairs){
 const slots=qs.map((q,i)=>({q,i})).filter(v=>specialEligible(v.q));
 if(pairs.length>slots.length)throw Error(`特定字詞 ${pairs.length} 組，只有 ${slots.length} 題可替換（不含練習、進階及神秘關卡）`);
 const mixed=shuffle(pairs.map((p,i)=>({p,i,sizes:allowedSpecialSizes(p)}))).sort((a,b)=>a.sizes.length-b.sizes.length);
 if(mixed.some(v=>!v.sizes.length))throw Error('每組特定字詞至少勾選一種格數');
 const out=qs.slice(),used=[];
 for(const v of mixed){
  const candidates=shuffle(slots.filter(x=>!used.includes(x.i)));
  const distance=x=>Math.min(...v.sizes.map(n=>Math.abs(n-x.q.n)));
  const score=x=> (used.length?Math.min(...used.map(i=>Math.abs(i-x.i)))===1?1000:0:0)+distance(x)*20+(x.q.conditions?.length===2?0:8)+(x.i===0||x.i===qs.length-1?2:0);
  candidates.sort((a,b)=>score(a)-score(b));const {q,i}=candidates[0];used.push(i);
  const n=shuffle(v.sizes.filter(n=>Math.abs(n-q.n)===distance({q})))[0];
  const fresh=specialQuestion(v.p.red,v.p.blue,v.i,n);
  out[i]={...fresh,duration:q.duration,points:q.points,bonus:q.bonus,studentLight:q.studentLight,trialAt:q.trialAt,practice:false};
 }
 return out;
}
