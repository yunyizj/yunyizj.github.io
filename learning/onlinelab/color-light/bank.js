const P=(...r)=>r.join('').split('').map(Number);
const glyph={L:P('10000','10000','10000','10000','11111'),S:P('11111','10000','11111','00001','11111'),J:P('00111','00010','00010','10010','11110'),H:P('10001','10001','11111','10001','10001'),'8':P('01110','10001','01110','10001','01110'),'0':P('01110','10001','10001','10001','01110'),'1':P('00100','01100','00100','00100','01110'),'2':P('11111','00001','11111','10000','11111')};
const cond=(light,text,...masks)=>({light,text,masks});
const q=(id,n,...conditions)=>({id,n,boards:conditions[0].masks.length,conditions});
export const bank=[q('a',3,cond(1,'L',P('100','100','111'))),q('b',3,cond(1,'L',P('100','100','111')),cond(2,'7',P('111','001','001'))),q('c',3,cond(2,'T',P('111','010','010')),cond(4,'U',P('101','101','111'))),q('d',4,cond(4,'H',P('1001','1001','1111','1001'))),q('e',4,cond(1,'H',P('1001','1001','1111','1001')),cond(4,'E',P('1111','1000','1110','1111'))),q('f',4,cond(1,'F',P('1111','1000','1110','1000')),cond(2,'C',P('1111','1000','1000','1111')),cond(4,'T',P('1111','0110','0110','0110'))),q('g',5,cond(2,'S',glyph.S),cond(4,'2',glyph['2'])),q('h',5,cond(1,'H',glyph.H),cond(2,'J',glyph.J)),q('i',5,cond(1,'8',glyph['8']),cond(2,'0',glyph['0']),cond(4,'1',glyph['1']))];
export const mystery={...q('mystery',5,cond(1,'LSJH',glyph.L,glyph.S,glyph.J,glyph.H),cond(4,'801',glyph['8'],glyph['0'],glyph['1'],Array(25).fill(0))),mystery:true};
// Allocate one feasible arrangement, then add only a small, bounded reserve.
// White is never an unlimited substitute for the other reflectors.
export function stockFor(q){
  const counts=Array(8).fill(0),solution=[],total=q.n*q.n*q.boards;
  for(let b=0;b<q.boards;b++){
    const a=[];
    for(let i=0;i<q.n*q.n;i++){
      const choices=Array.from({length:8},(_,c)=>c).filter(c=>q.conditions.every(k=>Number(Boolean(c&k.light))===k.masks[b][i]));
      if(!choices.length)throw Error('無解');
      choices.sort((a,b)=>counts[a]-counts[b]||a-b);
      const c=choices[0];counts[c]++;a.push(c);
    }solution.push(a);
  }
  const stock=counts.slice();
  // Two spare tiles for normal questions, four for the 100-cell mystery.
  // No extra white; at most one spare per other colour, only if it is useful.
  const spare=q.mystery?4:2;
  const candidates=[1,2,4,3,5,6,0].filter(c=>counts[c]>0).sort((a,b)=>counts[a]-counts[b]||a-b);
  for(const c of candidates.slice(0,spare))stock[c]++;
  if(stock[7]>=total)throw Error('白色庫存過多');
  return {stock,solution};
}
export function plan(settings){const perms=[[1,2,4],[2,4,1],[4,1,2],[1,4,2],[2,1,4],[4,2,1]];const normal=[3,4,5].flatMap(n=>{const pool=bank.filter(q=>q.n===n);const count=Math.max(0,Math.min(18,Math.floor(Number(settings['n'+n])||0)));return Array.from({length:count},(_,i)=>{const base=pool[i%pool.length],cycle=Math.floor(i/pool.length);if(!cycle)return base;const perm=perms[cycle];return {...base,id:base.id+'-'+cycle,conditions:base.conditions.map(c=>({...c,light:perm.reduce((v,bit,j)=>v|((c.light&(1<<j))?bit:0),0)}))}})});return normal.concat(settings.includeMystery===false?[]:[mystery]).map(q=>({...q,stock:stockFor(q).stock,duration:q.mystery?0:Math.max(1,Math.min(3600,Math.floor(Number(settings.times?.[q.id]))||60))}))}
