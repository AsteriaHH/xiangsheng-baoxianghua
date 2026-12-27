'use strict';
// Each reference uses six roles: outer, in-between, overlay, centre, inner, light accent.
const moodLibrary=[
 ['敦煌壁画',/敦煌|莫高|飞天|藻井|西域|丝路|壁画|佛系|宝相花|唐风|dunhuang/,'bc6051 458c95 edc276 9e3e44 8ec4bd f6deaf'],
 ['青花瓷',/青花|白瓷|瓷器|青瓷|蓝白|靛蓝|景德镇/,'32669e a4c6db fcf8ee 25417b 648eb5 dfecf2'],
 ['国风雅韵',/新中式|国风|古典|古风|中国风|宋韵|水墨|东方|江南|竹林|墨韵/,'648784 c1d2c3 e5bf81 a54541 94a8b0 f2e8d2'],
 ['朱红鎏金',/鎏金|富贵|故宫|新春|新年|喜庆|过年|红金|宫廷|婚庆/,'b7344a e88e65 f7d486 9a2437 d56854 f8dfaf'],
 ['奶油蜜桃',/奶油|甜品|奶昔|杏仁|法式|蜜桃|杏桃|香草|cream|peach/,'f3b599 ffe9c9 fdf5df d99082 e9c4aa e5dfbd'],
 ['马卡龙',/马卡龙|糖果|可爱|少女|甜美|童趣|多巴胺|糖霜|软萌|macaron|pastel/,'f6a9bf 98cfea ffe49d c4a9e9 a0ddcd fff0db'],
 ['雾感莫兰迪',/莫兰迪|莫兰帝|烟灰|灰调|雾感|高级灰|灰粉|morandi/,'bd9899 92acaf e5d6bf 978497 adc0b6 f5ede1'],
 ['樱花春日',/樱花|春日|春天|春季|日系|初恋|樱桃|花园|春意|sakura/,'f2a2b5 b8d6b3 ffeab8 de8b9a f7ccd2 fbf2e9'],
 ['清透海盐',/夏日|夏季|清新|清爽|清透|海盐|海洋|大海|海岛|水波|海风|海边|水系|ocean/,'69bad3 9bdedb fcf5da 4596b8 badff1 fff4ca'],
 ['兰庭薄雾',/薰衣草|浪漫|梦幻|仙气|芋泥|温柔|治愈|精灵|花仙|仙女|独角兽|丁香|精致/,'c3b1ec f5bfd0 aeceed a591cd e1ccf2 fff4d9'],
 ['焦糖秋日',/秋|枫|南瓜|焦糖|香料|琥珀|落叶|复古暖/,'d77f59 ecc584 fbe2b2 b15548 e8ab72 a0ab89'],
 ['赤霞日落',/晚霞|日落|霞光|落日|黄昏|日出|夕阳|sunset/,'eb8d74 b89cdd f8c777 bc6379 f2acb7 ffe2b3'],
 ['霜雪',/冬|冰川|清冷|月光|下雪|霜|银白|冰雪|雪山|冰蓝|冰晶|冷淡/,'8cb6d3 c9dcea fdfcff 7391bc b2bce2 e2edf6'],
 ['林间',/森林|自然|植物|森系|抹茶|薄荷|草木|草原|原野|苔藓|绿野|田园|草地/,'85b7a5 bfd6b4 ece4b4 739584 b8ddcc f6e9cb'],
 ['奶咖燕麦',/奶茶|咖啡|拿铁|燕麦|大地|原木|亚麻|侘寂|奶咖|米色|裸色|轻奢/,'c99e7c ebd7bc fcf1e1 9f7964 dfb28c e9e1d4'],
 ['复古织锦',/复古|怀旧|撞色|中古|民族|波西米亚|港风|油画|vintage|retro/,'c2605b 447780 e6b865 893d56 7da8a1 f3dcc0'],
 ['暮色星河',/星空|宇宙|银河|夜色|夜空|夜晚|神秘|深邃|星辰|深海|星际/,'574d96 7798cb f2ce96 343465 b993dc 95cbde'],
 ['霓虹',/赛博|霓虹|未来|科技|朋克|电子|荧光|cyber|y2k/,'bf72f5 53d8eb f6df76 ed599e 8464d6 b5edfa'],
 ['黑金',/黑金|华丽|巴洛克|奢华|哥特/,'34303d aa8352 edcb83 493345 ddb46d ece0c1'],
 ['素色',/黑白|性冷淡|极简|简约|素净|中性|monochrome|minimal/,'656676 bdbdc4 f6f3ef 393944 91929f e0dfdf'],
 ['花火',/活泼|明快|热情|热烈|高饱和|鲜艳|明艳|元气|艳丽|开心|快乐/,'f07582 60b4dc fdd060 c55284 9f87e9 ffe1a2']
].map(([label,pattern,values])=>({label,pattern,set:values.split(' ').map(s=>'#'+s)}));
const inkNames=[
 ['粉','粉红|粉色|粉|玫瑰|蔷薇|桃花|pink','#f1a7bd',350],
 ['紫','紫罗兰|紫|藕荷|香芋|violet|purple','#bc9ede',274],
 ['橙','橙|橘|orange','#f3a15e',26],
 ['红','红|朱砂|绛|胭脂|赤|酒红|red','#cb555d',0],
 ['黄','黄|金色|金|柠檬|yellow|gold','#f2c660',47],
 ['蓝','蓝|石青|蓝色|blue','#76b8e0',212],
 ['青','青色|湖水|碧|青|cyan','#60b3bd',184],
 ['绿','绿|薄荷|松石|草色|green|mint','#99cfba',144],
 ['白','白|象牙|white','#fffaf2',null],
 ['黑','黑|乌|black','#34333f',null],
 ['灰','灰|gray|grey','#a6a8b0',null],
 ['棕','棕|褐色|brown','#d19165',28]
];
const components=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
const colorHex=a=>'#'+a.map(k=>clamp(Math.round(k),0,255).toString(16).padStart(2,'0')).join('');
const mixInk=(hex,to,f)=>colorHex(components(hex).map((v,i)=>v*(1-f)+components(to)[i]*f));
function hueSat(hex){
 let [r,g,b]=components(hex),hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo;
 return [d?((60*(hi===r?(g-b)/d:hi===g?(b-r)/d+2:(r-g)/d+4)+360)%360):0,d,(hi+lo)/2]
}
function styleChoices(text,version=0){
 const s=text.trim().toLowerCase(),avoid=[],less=[];
 const no=/(?:不要有|不要|别用|不含|去掉|不用|不想要|排除|避开|无|不带|少一点|少用|少点|减少|不能有|without|no )\s*(?:太多|任何|一点|偏|的)?\s*(粉红|玫瑰|薄荷|石青|金色|橙色|pink|green|blue|red|purple|yellow|black|white|[粉红蓝紫黄绿青橙橘棕黑白灰金])色?/g;
 const wanted=s.replace(no,(whole,word)=>{
  const name=inkNames.find(c=>new RegExp(c[1]).test(word));
  if(name)(/少|减少/.test(whole)?less:avoid).push(name);return ' '
 });
 const strong=/浓郁|浓烈|鲜艳|明艳|艳丽|高饱和|浓重|活泼|浓墨|高对比/.test(wanted);
 const soft=/低饱和|雾面|灰调|淡雅|柔和|偏灰|不太艳|淡淡|灰度|低彩度|柔美/.test(wanted);
 const pale=/明亮|嫩|清浅|浅|淡色|轻盈|轻柔|清透|偏白|白一点|浅色|奶油|light/.test(wanted);
 const dark=/暗黑|深色|深一点|暗色|暗调|沉稳|偏暗|深沉|dark/.test(wanted);
 const cool=/清凉|冷调|冷色|偏冷|冷一点|cool/.test(wanted);
 const warm=/暖|温馨|阳光|warm/.test(wanted);
 const matched=moodLibrary.filter(m=>m.label===wanted||m.pattern.test(wanted)).sort((a,b)=>a.label===wanted?-1:b.label===wanted?1:wanted.search(a.pattern)-wanted.search(b.pattern));
 if(matched[0]?.label===wanted)matched.length=1;
 const pos=matched[0]?.label===wanted?[]:inkNames.filter(c=>new RegExp(c[1]).test(wanted.replace(/粉红|灰调|青花|石青|高级灰|灰度|偏白|青瓷|莫兰迪|黑白|黑金|红金|黄昏|金秋|日落|蓝白|银白|灰粉|绿野/g,''))).sort((a,b)=>wanted.search(new RegExp(a[1]))-wanted.search(new RegExp(b[1])));
 const supplied=[...wanted.matchAll(/#[0-9a-f]{6}(?![0-9a-f])/g)].map(m=>m[0]);
 const desired=[...supplied,...pos.map(x=>x[2])];
 const ref=matched[0]||moodLibrary[cool?8:warm?10:soft?6:dark?16:5];
 const known=matched.length||desired.length||strong||soft||pale||dark||warm||cool||less.length||avoid.length;
 let row=ref.set.slice();
 if(matched[1])row=row.map((v,i)=>mixInk(v,matched[1].set[i],i%2===0?.16:.62));
 if(!known){
  let initial=doc.pal>=0?palettes[doc.pal].slice(1):palettes[0].slice(1);
  for(let o of doc.parts)initial[o.role-1]=o.color;
  row=initial
 }
 if(desired.length){
  if(desired.length===1&&!matched.length)row=row.map((c,i)=>mixInk(c,desired[0],i%2?.36:.44));
  desired.slice(0,6).forEach((c,i)=>row[i]=c)
 }
 function isBanned(hex){
  const [h,d,l]=hueSat(hex);
  return avoid.some(([n,,,a])=>{
   if(n==='白')return l>222&&d<53;
   if(n==='黑')return l<71;
   if(n==='灰')return d<24&&l>=71&&l<222;
   if(d<26)return false;
   if(n==='粉')return (h>=318||h<12)&&l>148;
   if(n==='红')return h>342||h<17;
   if(n==='橙')return h>=12&&h<41;
   if(n==='绿')return h>=68&&h<=175;
   if(n==='蓝')return h>=180&&h<=250;
   return Math.abs(h-a)<25
  })
 }
 let muted=soft?.39:strong?-.20:0;
 function process(hex,amount,tone=0){
  let rgb=components(hex),grey=rgb[0]*.31+rgb[1]*.54+rgb[2]*.15;
  let c=colorHex(rgb.map(v=>v+(grey-v)*(muted+tone)));
  if(cool||warm)c=mixInk(c,cool?'#87bbf0':'#ffb478',.21);
  let f=clamp((pale?.24:0)-(dark?.33:0)+amount,-.52,.55);
  if(f)c=mixInk(c,f>0?'#fffdf8':'#292039',Math.abs(f));
  return c
 }
 const fallback=['#8ac1d8','#e6ba78','#b39bd4','#a9cfbb','#f3a6ae','#fff8eb','#837d91','#755c53'];
 const safe=(c,i)=>!isBanned(c)?c:([...fallback.slice(i),...fallback.slice(0,i),...colors.map(c=>c[1])].map(t=>process(t,0)).find(k=>!isBanned(k))||'#938d90');
 const refTitle=matched.length?matched.slice(0,2).map(q=>q.label).join(' · '):desired.length?'指定色系':known?ref.label:'当前花形';
 const spec=[['主色呼应',[0,1,2,3,4,5],0,0],['轻柔浅调',[1,0,5,2,3,4],.19,.04],['深浅对比',[0,4,2,1,5,3],-.09,-.09]];
 const variants=spec.map(([name,order,f,t],i)=>{
  let values=order.map((idx,k)=>{
   let col=row[idx];
   if(version>0&&idx>=desired.length)col=mixInk(col,row[(idx+1+(version-1)%5)%6],.25+.1*(version%3));
   if(/单色|同色系/.test(wanted))col=mixInk(row[0],k%2?'#ffffff':'#49384f',[0,.38,.2,.6,.36,.24][k]);
   for(const c of less){if(c[3]!=null&&Math.abs((hueSat(col)[0]-c[3]+540)%360-180)<27&&k<2)col=mixInk(col,row[5],.80)}
   if(i===2&&k===1)col=mixInk(col,'#4b4367',.26);
   if(i===2&&k===2)col=mixInk(col,'#fff0c6',.29);
   return safe(process(col,f,t),k)
  });
  let bg=safe(mixInk(values[1],dark?'#393543':'#f7f5f9',dark?.68:.69),5);
  return {name,values,bg}
 });
 return {variants,note:known?'按「'+refTitle+'」搭配，可补充冷暖、深浅、主色或要避开的颜色。':'暂未识别这个风格，先按当前配色推荐。可以加上颜色或冷暖、明暗等描述。'}
}
function recolor(d,p,includeBase){
 d.pal=-1;d.styleInks=p.values.slice();
 for(let o of d.parts)o.color=p.values[o.role-1]||p.values[0];
 if(includeBase){d.board=p.bg;if(d.design&&!d.design.tpu)d.design.ink=p.values[1]}
 if(d.fabric)recolor(d.fabric.source,p,includeBase)
}
function suggestStyles(){
 const box=$('#moodText');
 dialog('风格配色','<form id="tryMood" class="askStyle"><input id="editMood" maxlength="120" autocomplete="off" placeholder="描述想要的风格、颜色或氛围" aria-label="配色风格描述"><button class="primary" type="submit">'+ico('Sparkles')+'推荐配色</button></form>'+
 '<div class="moodExamples">'+['敦煌壁画','青花瓷','低饱和莫兰迪','黑金','复古织锦','霓虹'].map(v=>'<button data-example="'+v+'">'+v+'</button>').join('')+'<button id="moreMoods" aria-expanded="false">全部风格'+ico('ChevronDown')+'</button></div>'+
 '<div class="styleCatalog" hidden>'+moodLibrary.map((m,i)=>'<button data-presetmood="'+i+'"><span>'+m.set.slice(0,4).map(c=>'<i style="background:'+c+'"></i>').join('')+'</span>'+m.label+'</button>').join('')+'</div><p class="moodNote" id="moodNote"></p>'+
 '<div id="looks"></div><div class="moodBottom"><label><input type="checkbox" id="styleBase">底板一起换色</label><button class="text" id="again">'+ico('RefreshCcw')+'再换一组</button></div>'+
 '<div class="actions"><button class="outlined" data-act="close">取消</button><button class="primary" id="useMood">应用配色</button></div>',true);
 let selectedLook=0,version=0,options=[];
 const input=$('#editMood');input.value=box.value;
 const include=$('#styleBase');
 function focusLook(idx){
  selectedLook=idx;
  all('[data-look]').forEach(b=>{const selected=+b.dataset.look===idx;b.classList.toggle('on',selected);b.setAttribute('aria-pressed',String(selected))})
 }
 function paintLooks(){
  $('#looks').innerHTML=options.map((p,i)=>'<button data-look="'+i+'"><canvas width="460" height="460"></canvas><div><b>'+p.name+'</b><div class="lookInks">'+[...p.values,...(include.checked?[p.bg]:[])].map(c=>'<i title="'+c+'" style="background:'+c+'"></i>').join('')+'</div></div>'+tick+'</button>').join('');
  all('[data-look]').forEach((b,i)=>{
   const draft=doc.parts.length?copy(doc):template(22);
   recolor(draft,options[i],include.checked);
   render(b.querySelector('canvas'),draft,{fit:.87,base:include.checked||base||!!doc.fabric,fine:draft.parts.length<45});
   b.onclick=()=>focusLook(i)
  });focusLook(selectedLook)
 }
 function recommend(){
  $('#useMood').disabled=false;
  box.value=input.value.trim();const r=styleChoices(box.value||'马卡龙',version);
  options=r.variants;$('#moodNote').textContent=(doc.parts.length?'':'空板先用示例花预览。')+r.note;selectedLook=0;paintLooks()
 }
 $('#tryMood').onsubmit=e=>{e.preventDefault();version=0;recommend()};
 function catalog(show){$('.styleCatalog').hidden=!show;$('#moreMoods').setAttribute('aria-expanded',String(show))}
 $('#moreMoods').onclick=()=>catalog($('.styleCatalog').hidden);
 all('[data-example],[data-presetmood]').forEach(b=>b.onclick=()=>{
  input.value=b.dataset.example||moodLibrary[+b.dataset.presetmood].label;
  version=0;catalog(false);recommend()
 });
 $('#again').onclick=()=>{version++;recommend()};
 input.oninput=()=>{$('#useMood').disabled=true;$('#moodNote').textContent='输入后点「推荐配色」或按回车更新预览。'};
 include.onchange=paintLooks;
 $('#useMood').onclick=()=>{
  const look=options[selectedLook];remember();recolor(doc,look,include.checked);
  paint=current()?.color||look.values[0];colorTarget='pieces';
  if(include.checked){base=true;resetView()}
  modal.close();update();msg(doc.parts.length?'已应用 · '+look.name:'已选好主色，可以开始添加花瓣')
 };
 recommend()
}
