import {renderQuestion} from './math.js';
function load(url,ready){if(ready())return Promise.resolve();return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=()=>ready()?resolve():reject(Error('PDF 元件載入失敗'));s.onerror=()=>{s.remove();reject(Error('PDF 元件載入失敗，請確認網路後重試'))};document.head.append(s)})}
export async function exportWorks({teams,questions,all,grades,skipped,options,code,draw,progress}){
 await Promise.all([load('https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js',()=>window.jspdf?.jsPDF),load('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js',()=>window.html2canvas)]);
 const pdf=new window.jspdf.jsPDF({orientation:'landscape',unit:'mm',format:'a4',compress:true});
 const host=document.createElement('div');host.style.cssText='position:fixed;left:-20000px;top:0;width:1120px;background:white;color:#172033;font:20px Arial,"Noto Sans TC",sans-serif;line-height:1.4;box-sizing:border-box;padding:32px;';document.body.append(host);
 const board=document.createElement('canvas');board.width=1600;board.height=900;
 let page=0;const total=teams.length*questions.length;
 function text(tag,value,style){const e=document.createElement(tag);e.textContent=value;e.style.cssText=style;host.append(e);return e}
 try{
 for(const team of teams)for(let i=0;i<questions.length;i++){
  const q=questions[i],a=all[i]?.[team.id],g=grades[i]?.[team.id];host.replaceChildren();
  text('div',`Live Whiteboard  /  ${code}     ·     ${page+1} / ${total}`,'font-size:15px;color:#64748b;margin-bottom:10px');
  text('div',`${team.name}　｜　第 ${i+1} 題`,'font-size:29px;font-weight:700;overflow-wrap:anywhere');
  const label=skipped[i]?'跳過題目':q.practice?'練習題':!a?.submitted?'未提交':'已提交';
  const judgment=typeof g?.correct==='boolean'?(g.correct?'正確':'錯誤'):'';
  const points=options.scoring&&!q.practice&&!skipped[i]&&g?`得分 ${g.score??0} / ${q.points}`:'';
  text('div',[label,judgment,points].filter(Boolean).join('　·　'),'font-size:18px;color:#475569;margin:5px 0 12px');
  if(options.hasQuestions&&q.text){const el=text('div','','font-size:21px;white-space:pre-wrap;overflow-wrap:anywhere;margin-bottom:14px');renderQuestion(el,q.text)}
  await document.fonts?.ready;
  const header=await window.html2canvas(host,{scale:1.5,backgroundColor:'#ffffff',logging:false,windowWidth:Math.max(1200,window.innerWidth)});
  if(page++)pdf.addPage();
  const headerH=Math.min(85,277*header.height/header.width);const headerW=headerH*header.width/header.height;
  pdf.addImage(header.toDataURL('image/png'),'PNG',10,5,headerW,headerH);
  draw(board,a?.strokes||{});const ctx=board.getContext('2d');ctx.save();ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#fff';ctx.fillRect(0,0,board.width,board.height);ctx.restore();
  const top=5+headerH+3,w=Math.min(277,(200-top)*16/9),h=w*9/16,x=(297-w)/2;
  pdf.addImage(board.toDataURL('image/png'),'PNG',x,top,w,h);pdf.setDrawColor(190,200,212);pdf.rect(x,top,w,h);
  progress(page,total);await new Promise(r=>setTimeout(r,0));
 }
 pdf.save(`Live-Whiteboard-${code}-學生作品.pdf`);
 }finally{host.remove()}
}
