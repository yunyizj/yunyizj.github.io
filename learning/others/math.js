// Render only explicitly delimited math; plain text remains plain text.
const cache=new WeakMap();
export function renderQuestion(el,value){
 const text=String(value??'');if(cache.get(el)===text)return;cache.set(el,text);el.textContent=text;
 const render=()=>{if(cache.get(el)!==text)return;if(window.renderMathInElement){window.renderMathInElement(el,{delimiters:[{left:'$$',right:'$$',display:true},{left:'\\[',right:'\\]',display:true},{left:'\\(',right:'\\)',display:false},{left:'$',right:'$',display:false}],throwOnError:false,trust:false});}};
 if(window.renderMathInElement)render();else window.addEventListener('load',render,{once:true});
}
