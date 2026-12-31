'use strict';
// Physical order is the same as the built-in catalog. Jobs contain no native commands.
const stockPetals=['01','02','03','04','05','02B','03B'];
const stockTPU=['K8 90A · 透明橙或透明棕','K8 95A · 透明白','K8 95A · 孔雀蓝或湖蓝','K8 85A · 青色','拓竹 95A HF · 纯白'];
function printBoard(d){
 const {l,r,t,b}=boardBounds(d),ring=portShape(d.design||{}).map((_,k,a)=>{
  const [x,y]=a[(32-k)%32];
  return [+(x*PITCH).toFixed(5),+(-y*PITCH).toFixed(5)]
 });
 let grid='';
 for(let y=t;y>=b;y--)for(let x=l;x<=r;x++)grid+=!plateCell(d,x,y)?'0':closedCell(d,x,y)?'2':'1';
 const plate={kind:'board',w:d.size,h:nRows(d),grid,ring},a=layerConfig(d);
 if(a&&(a.custom||a.base!==4||a.step!==10||a.first!==20||a.print||Object.keys(a.marks).length)){
  let pattern='';
  for(let y=t;y>=b;y--)for(let x=l;x<=r;x++)pattern+=plateTint(d,x,y)?'1':'0';
  const {base,flower,first,step}=a;
  Object.assign(plate,{kind:'relief',pattern,first,step,base,flower})
 }
 return plate
}
function sampleCard(i){
 const dots=Array.from({length:35},(_,j)=>'<circle cx="'+(13+12*(j%7))+'" cy="'+(13+12*Math.floor(j/7))+'" r="'+(portGauges[i]*.95)+'"/>').join('');
 const tabs=Array.from({length:i+1},(_,j)=>'<circle cx="'+(49+(j-i/2)*12)+'" cy="6" r="2.7"/>').join('');
 return '<div><svg aria-hidden="true" viewBox="0 0 98 74"><rect x="6" y="6" width="86" height="62" rx="4" fill="'+['#d3c3e8','#a48ac7','#d3c3e8'][i]+'"/><g fill="#fff">'+dots+tabs+'</g></svg><b>'+portGauges[i]+' mm</b><small>'+['1 个缺口','2 个缺口 · 先试','3 个缺口'][i]+'</small></div>'
}
function printMenu(settings={}){
 const parts=printableParts(doc),skip=doc.parts.length-parts.length,colorsUsed=[...new Set(parts.map(o=>o.color))];
 const plate=printBoard(doc),design=doc.design||{},hearts=parts.some(o=>o.k>=7);
 const gauge=design.profile?portNames[design.profile]+'孔形':'收紧孔 '+(design.gauge||3.8)+' mm';
 const over=plate.w>37||plate.h>37;
 const relief=plate.kind==='relief',info=measure(doc)+' · 厚 '+layerSummary(doc);
 const options=(list,offset=0)=>list.map((label,i)=>'<option value="'+(i+offset)+'">'+label+'</option>').join('');
 dialog('3D 打印','<div class="printJob"><button class="outlined seamEntry" data-act="join">面料拼接 · 连接带与穿绳</button><div class="molds plateTabs">'+['试扣小样','当前底板','花瓣与花心'].map((v,i)=>'<button data-job="'+i+'">'+v+'</button>').join('')+'</div>'+
 '<section id="calJob"><div class="swatchRow">'+portGauges.map((v,i)=>sampleCard(i)).join('')+'</div>'+
 '<p>一盘含三块试板、加宽卡头的 03 花瓣和两枚 B 花心。先试中间档，松了换小孔，难穿换大孔。</p>'+
 '<p><span class="guideDots" aria-hidden="true"><i></i><i></i><i></i></span>双导塞同排隔一孔，先穿一侧再压另一侧。平背款用外圈四孔穿瓣固定。</p></section>'+
 '<section id="boardJob" hidden><div class="boardThumb"><canvas id="jobThumb" width="300" height="300"></canvas><div><b>'+silhouettes[design.cut||0]+' · '+availableCount(doc)+' 孔</b><p>'+info+'<br>'+gauge+'</p><button class="text" id="tunePort">修改孔形</button><button class="text" id="tuneLayer">暗花层数</button></div></div>'+
 (relief?'<p>'+layerRecipe(plate)+'使用单色 TPU，改厚后请先试扣。STL 不含切片参数，请按上方层高切片并保持 100% 比例。</p><button class="outlined" id="boardSTL">下载底板 STL</button>':'<p>按当前外形和开孔位置生成单色 TPU 底板。彩色纹样仅供预览，整板打印前请先试扣。</p>')+(design.profile?'<p class="jobAlert">自选孔形可能过松或过紧，试扣小样仅对应三档收紧孔。':'<p hidden>')+'</p></section>'+
 '<section id="catalogJob" hidden><label>打印范围<select id="jobScope"><option value="all">花瓣和花心</option><option value="petals">只打花瓣</option><option value="hearts">只打花心</option>'+libraryHeartOptions()+'</select></label><label>按颜色分盘<select id="jobColor"><option value="-1">全部同料打印</option>'+options(colorsUsed.map((v,i)=>(i+1)+' · '+(colors.find(q=>q[1]===v)?.[0]||'自定色')+' '+(/^#[0-9a-f]{6}$/i.test(v)?v:'')))+'</select></label>'+
 '<label '+(hearts?'':'hidden')+'>花心固定<select id="jobHeart"><option value="H">左右双导塞</option><option value="N">平背 · 外圈穿瓣</option></select></label>'+
 '<label id="batchLabel" hidden>本次分盘<select id="jobBatch"></select></label><div id="jobCounts"></div><button id="jobSTL" class="primary">下载本盘 STL</button><p id="jobTip"></p>'+
 (skip?'<p class="jobAlert">有 '+skip+' 片自绘花瓣仅供预览，未加入打印任务。</p>':'')+'</section>'+
 '<button class="text" id="previewJob" hidden>在打印板上预览尺寸</button><label>实际耗材<select id="jobTPU"><option value="">请选择 TPU</option>'+options(stockTPU,3)+'</select></label>'+
 '<p class="jobSpec">拓竹 X2D　/　0.4 mm 喷嘴　/　工程材料打印板</p>'+
 '<div class="jobAlert" id="jobIssue" role="status"></div><div class="actions"><button class="outlined" id="jobFile">下载任务</button><button class="primary" id="jobLink">发送到 Bambu Studio</button></div>'+
 '<p class="jobFoot">加宽卡头请用相生打印助手 1.3 或直接下载插片 STL。旧助手仍会生成原尺寸卡头。</p></div>');
 const mat=$('#jobTPU'),batch=$('#jobBatch'),filter=$('#jobColor'),heart=$('#jobHeart');
 let tab=settings.tab??0,token='',label='';
 $('#jobScope').value=settings.scope||'all';filter.value=settings.ink??'-1';heart.value=settings.heart||'H';mat.value=settings.material||'';
 $('#previewJob').onclick=()=>bedPreview(tab,{scope:$('#jobScope').value,ink:filter.value,heart:heart.value,page:+batch.value,material:mat.value});
 function refresh(reset=true){
  all('[data-job]').forEach((b,i)=>{b.classList.toggle('on',i===tab);b.setAttribute('aria-pressed',i===tab?'true':'false')});
  ['#calJob','#boardJob','#catalogJob'].forEach((s,i)=>$(s).hidden=i!==tab);
  let job={kind:'test'},error='',helper=true;
  mat.parentElement.hidden=$('.printJob .actions').hidden=$('.printJob .jobFoot').hidden=false;
  $('#previewJob').hidden=!tab;$('#previewJob').textContent='在打印板上预览尺寸';
  $('.jobFoot').textContent=tab===1&&relief?'下载任务或发送到 Bambu Studio 需相生打印助手 1.2。直接下载 STL 无需助手。':'5.00 mm 双导塞需相生打印助手 1.3。旧助手请直接下载本盘 STL。';
  if(tab===1){
   job=plate;
   render($('#jobThumb'),{...doc,parts:[],design:{...design,tpu:true}},{base:true,fit:.93,zoom:1,pan:[0,0],fine:false});
   if(over)error='当前底板超过单盘范围。请将宽高都调至 37 孔以内，孔距保持不变。';
   else if(!plate.grid.includes('1'))error='请先在底板上开孔。'
  }
  if(tab===2){
   const scope=$('#jobScope').value;
   filter.parentElement.hidden=scope.startsWith('one-');
   const selected=printSelection(parts,scope,filter.value,colorsUsed);
   heart.parentElement.hidden=!selected.some(o=>o.k>=7);
   const pages=flatPages(selected,heart.value),n=pages.length;
   if(reset||batch.options.length!==n)batch.innerHTML=options(Array.from({length:n},(_,i)=>'第 '+(i+1)+' / '+n+' 盘'));
   $('#batchLabel').hidden=n<2;
   const tray=pages[+batch.value]||[],items=tray.map(t=>t.key);
   job={kind:'parts',items};
   const custom=tray.some(t=>t.o.k>=12),direct=custom||tray.some(t=>scaleOf(t.o)!==1);
   const labels=tray.map(({key,o})=>o.k>=7?names[o.k]+(scaleOf(o)!==1?' '+Math.round(100*scaleOf(o))+'%':''):key);
   $('#jobCounts').textContent='本盘 '+items.length+' 件　'+[...new Set(labels)].map(k=>k+' × '+labels.filter(q=>q===k).length).join('　');
   $('#jobSTL').disabled=!tray.length;
   $('#jobSTL').onclick=()=>downloadPlate(tray,1+Number(batch.value));
   $('#jobTip').textContent=!tray.length?'可在打印范围中直接选一枚花心，无需放上底板。':
    (direct?'自绘花心和缩放件使用 STL，按 100% 导入切片软件试打。':'下载 STL 无需选择耗材。用打印助手请先选择 TPU。')+
    (tray.some(t=>t.o.k>=7)&&heart.value==='H'?' 双导塞头宽 5.00 mm，建议先试扣一枚。':'')+
    (custom&&heart.value==='N'?' 自绘平背保留原图镂空，请先确认穿瓣孔。':'');
   $('#jobTPU').parentElement.hidden=direct;
   $('.printJob .actions').hidden=direct;
   $('.printJob .jobFoot').hidden=direct;
   if(!items.length)error='没有匹配的插片，请更换范围或颜色。';
   if(direct)helper=false;
  }
  if(relief)$('#boardSTL').disabled=!!error;
  $('#jobIssue').textContent=error;
  $('#jobFile').disabled=$('#jobLink').disabled=!!error||!helper||!mat.value;
  token=error||!helper||!mat.value?'':btoa(JSON.stringify({...job,material:+mat.value})).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  label=['试扣','底板','插片-'+(1+Number(batch.value))][tab];
 }
 all('[data-job]').forEach((b,i)=>b.onclick=()=>{tab=i;refresh()});
 $('#jobScope').onchange=()=>{filter.value='-1';refresh()};
 filter.onchange=()=>refresh();
 batch.onchange=heart.onchange=mat.onchange=()=>refresh(false);
 $('#tuneLayer').onclick=()=>plateMenu(null,true);
 if(relief)$('#boardSTL').onclick=()=>{try{downloadRelief(plate)}catch(e){$('#jobIssue').textContent=e.message}};
 $('#tunePort').onclick=()=>{plateMenu();$('[data-platepage="1"]').click()};
 $('#jobLink').onclick=()=>{if(token)location.href='xiangsheng3d://make/'+token};
 $('#jobFile').onclick=()=>{
  if(!token)return;
  const a=document.createElement('a');a.download='相生-'+label+'.xsprint';
  a.href=URL.createObjectURL(new Blob([token],{type:'application/octet-stream'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 };
 refresh()
 if(settings.page>0&&tab===2){batch.value=String(Math.min(settings.page,batch.options.length-1));refresh(false)}
}
