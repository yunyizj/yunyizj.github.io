import {renderQuestion} from './math.js';
const $=id=>document.getElementById(id),err=e=>{$('error').textContent=e.message||String(e)};
function add(q='',p=10,seconds=90){let r=document.createElement('div');r.className='qrow';let a=document.createElement('input');a.placeholder='題目';a.value=q;let b=document.createElement('input');b.type='number';b.min=1;b.step=1;b.max=1000;b.value=p;let d=document.createElement('button');d.textContent='刪除';d.className='secondary';d.onclick=()=>{r.remove();count()};let preview=document.createElement('div');preview.className='math-preview';const refresh=()=>{preview.hidden=!/[$\\]/.test(a.value);if(!preview.hidden)renderQuestion(preview,a.value)};a.addEventListener('input',refresh);const practice=document.createElement('label');practice.className='practiceOption';const check=document.createElement('input');check.type='checkbox';practice.append(check,' 練習題');const t=document.createElement('input');t.type='number';t.min=1;t.max=3600;t.step=1;t.value=seconds;t.className='secondsInput';t.title='作答秒數';t.setAttribute('aria-label','作答秒數');r.append(a,b,t,d,preview,practice);check.onchange=syncOptions;refresh();$('questions').append(r);count();syncOptions()}function count(){$('count').textContent=$('questions').children.length+' 題'}add();$('add').onclick=()=>add();
export function parseCSV(s){let rows=[],row=[],v='',mode=0,line=1,start=1;const fail=()=>{throw Error(`第 ${line} 列，第 ${row.length+1} 欄：引號格式錯誤`)};const field=()=>{row.push(v);v='';mode=0};const finish=()=>{field();rows.push({line:start,cells:row});row=[]};for(let i=0;i<s.length;i++){let c=s[i];if(mode===1){if(c==='"'){if(s[i+1]==='"'){v+='"';i++}else mode=2}else{v+=c;if(c==='\n'||(c==='\r'&&s[i+1]!=='\n'))line++}continue}if(c===','){field();continue}if(c==='\r'||c==='\n'){finish();if(c==='\r'&&s[i+1]==='\n')i++;line++;start=line;continue}if(mode===2)fail();if(c==='"'){if(v)fail();mode=1}else v+=c}if(mode===1)fail();finish();return rows.filter(r=>r.cells.some(c=>c.trim()))}
export function validateCSV(text){
 const rows=parseCSV(text.replace(/^\uFEFF/,''));
 if(rows[0]?.cells[0].trim()==='題目'&&(rows[0].cells.length===1||['配分','分數'].includes(rows[0].cells[1]?.trim())))rows.shift();
 const width=Math.max(0,...rows.map(r=>{let c=[...r.cells];while(c.length>1&&!c.at(-1).trim())c.pop();return c.length}));
 const scoring=width>=2,timed=width>=3,errors=[],result=[];
 for(const {line,cells:r} of rows){const bad=(col,msg)=>errors.push(`第 ${line} 列${col?'，'+col+' 欄':''}：${msg}`);
 if(r.slice(3).some(c=>c.trim()))bad('D 及後續','僅接受 A–C 欄');
 if(!r[0]?.trim())bad('A','題目不可空白');
 if(scoring&&(!/^\d+$/.test(r[1]?.trim()||'')||Number(r[1])<1||Number(r[1])>1000))bad('B','配分須為 1–1000 的整數');
 if(timed&&(!/^\d+$/.test(r[2]?.trim()||'')||Number(r[2])<1||Number(r[2])>3600))bad('C','秒數須為 1–3600 的整數');
 result.push([r[0]?.trim(),scoring?Number(r[1]):10,timed?Number(r[2]):90]);}
 if(!rows.length)errors.push('CSV 沒有題目');if(errors.length)throw Error(errors.join('\n'));return {rows:result,scoring,timed};
}
async function importCSV(file){try{if(!file)return;const data=validateCSV(await file.text());$('hasQuestions').checked=true;$('hasScoring').checked=data.scoring;$('hasTimer').checked=data.timed;$('questions').replaceChildren();data.rows.forEach(r=>add(...r));syncOptions();$('error').textContent='';$('filename').textContent=file.name}catch(e){err(e)}}
$('csv').onchange=async e=>{await importCSV(e.target.files[0]);e.target.value=''};const dz=$('dropzone');dz.ondragover=e=>{e.preventDefault();dz.classList.add('dragging')};dz.ondragleave=()=>dz.classList.remove('dragging');dz.ondrop=e=>{e.preventDefault();dz.classList.remove('dragging');importCSV(e.dataTransfer.files[0])};dz.onkeydown=e=>{if(e.target===dz&&['Enter',' '].includes(e.key)){e.preventDefault();$('csv').click()}};

function syncOptions(){const timed=$('hasTimer').checked;$('secondsColumn').hidden=!timed;$('roundSecondsLabel').hidden=!timed;const show=$('hasQuestions').checked;const scoreToggle=$('hasScoring');if(!show)scoreToggle.checked=false;scoreToggle.disabled=!show;const scoring=show&&scoreToggle.checked;$('questionSetup').hidden=!show;$('roundSetup').hidden=show;for(const r of $('questions').children){r.querySelector('.secondsInput').hidden=!timed;const practice=r.querySelector('.practiceOption input').checked;r.children[1].hidden=!scoring;r.children[1].disabled=practice||!scoring;r.querySelector('.practiceOption').hidden=!scoring;}document.querySelector('.columns').children[1].hidden=!scoring;}
$('hasTimer').onchange=$('hasQuestions').onchange=$('hasScoring').onchange=syncOptions;syncOptions();
function readSeconds(el){if(!$('hasTimer').checked)return 90;const n=Number(el.value);if(!Number.isInteger(n)||n<1||n>3600)throw Error('作答秒數須為 1–3600 的整數');return n}
export function readQuestions(){const scoring=$('hasQuestions').checked&&$('hasScoring').checked;if(!$('hasQuestions').checked){const n=Number($('roundCount').value);if(!Number.isInteger(n)||n<1||n>100)throw Error('回合數須為 1–100');return Array.from({length:n},()=>({text:'',points:0,practice:false,seconds:readSeconds($('roundSeconds'))}));}return [...$('questions').children].map(r=>{const practice=r.querySelector('.practiceOption input').checked;return {text:r.children[0].value.trim(),points:scoring&&!practice?Number(r.children[1].value):0,practice,seconds:readSeconds(r.querySelector('.secondsInput'))};});}

$('downloadCSV').onclick=()=>{
 const rows=[['請寫出光的三原色。',5,30],[String.raw`$\frac{3}{4}+\frac{2}{5}=?$`,10,60],['化簡 $3x+5x-7$',15,90]];
 const csv=rows.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\uFEFF',csv,'\r\n'],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='whiteboard-example.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
};

$('uploadHelp').onclick=()=>{renderQuestion($('helpMath1'),String.raw`$\frac{3}{4}$`);renderQuestion($('helpMath2'),'化簡 $3x+5x$');$('uploadDialog').showModal()};
$('closeUploadHelp').onclick=()=>$('uploadDialog').close();
$('uploadDialog').addEventListener('click',e=>{if(e.target!==$('uploadDialog'))return;const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()});
