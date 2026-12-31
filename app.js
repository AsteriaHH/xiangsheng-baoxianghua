'use strict';
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s)),cv=$('#art'),modal=$('#modal');
const ico=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(icons[k]||'')+'</svg>';
const tick='<em class="tick">'+ico('Check')+'</em>',key='xiangsheng-macaron-1', el=a=>$('[data-act="'+a+'"]');
all('[data-ico]').forEach(b=>b.insertAdjacentHTML('afterbegin',ico(b.dataset.ico)));
let moving=null,inkAlpha=1,showMarks=false;
let doc=template(22), stack=[],future=[],selected=1, mode='view', tool=0, paint=doc.parts[0].color,group=true,flip=false,tilt=false,base=false,zoom=1,pan=[0,0],layer=null,activeTab='parts',sym=1,anchor=null,slotMode=false,hover=null,stage=null,saved=false,pset=0, colorTarget='pieces',toastTimer,redrawId,hot=[],galleryFilter=0;
try{const str=localStorage.getItem(key);if(str){let obj=JSON.parse(str);if(obj?.parts&&obj.size){doc=obj;saved=true}}}catch{}
const find=id=>doc.parts.find(o=>o.id===id),current=()=>find(selected),isCenter=k=>k>=7;
function pick(o){selected=o?.id??null;if(o){libraryUnit=unitOf(o);tool=o.k;flip=o.inv;paint=o.color;inkAlpha=o.alpha??doc.alpha??1}colorTarget='pieces'}
function cleanLayout(){
 // Older saves may still point at an arrangement after its last unit was removed.
 if(doc.fabric&&!doc.parts.some(o=>o.unitId)){delete doc.fabric;delete doc.coords}
 if(!doc.parts.length){doc.form=null;delete doc.random;delete doc.sourceForm;delete doc.shapeName}
}
cleanLayout();pick(doc.parts[0]);if(doc.fabric||doc.design)base=true;
function msg(t){clearTimeout(toastTimer);$('#toast').textContent=t;toastTimer=setTimeout(()=>{$('#toast').textContent=''},2450)}
function persist(){try{localStorage.setItem(key,JSON.stringify(doc))}catch{msg('当前浏览器无法自动保存，请导出效果图')}}
function remember(){stack.push({doc:copy(doc),selected,base,mode,tilt,group});if(stack.length>75)stack.shift();future=[]}
function resetView(){zoom=1;pan=[0,0];hover=null;hot=[]}
function cancel(){portFilter="both";portHover=null;moveUI=null;clearPattern();moving=null;anchor=null;slotMode=false;hover=null;hot=[]}
function historyMove(dir){
 const [a,b]=dir?[future,stack]:[stack,future];if(!a.length)return;
 b.push({doc,selected,base,mode,tilt,group});let p=a.pop();doc=p.doc;base=p.base;mode=p.mode;tilt=p.tilt;group=p.group;pick(find(p.selected)||doc.parts[0]);resetView();cancel();update()
}
function affected(){let o=current();if(!o)return [];return group?doc.parts.filter(q=>q.group===o.group):[o]}
function applicable(){return mode==='view'&&current()&&colorTarget!=='base'}
function redraw(){cancelAnimationFrame(redrawId);redrawId=requestAnimationFrame(draw)}
function update(save=true){
 syncPivot();
 holeCache=null;
 $('#holeTip').hidden=true;
 if(save)persist();el('boardColors').hidden=!base;el('boardColors').style.background=doc.board;
 const q=current(),edit=mode==='grid',heart=isCenter(tool);
 el('undo').disabled=!stack.length;el('redo').disabled=!future.length;
 el('delete').disabled=!doc.parts.length;
 if(heart)libraryUnit=0;else if(!libraryUnit)libraryUnit=1;
 el('accents').disabled=!!moving;el('units').disabled=!doc.parts.length||!!moving;el('tidy').disabled=!doc.parts.some(o=>o.k<7)||!!moving;
 for(let a of ['view','grid','petals','accents','hearts','parts','color','tilt','base']){
  let value=({view:!edit,grid:edit,petals:libraryUnit===1,accents:libraryUnit===2,hearts:heart,parts:activeTab==='parts',color:activeTab==='color',tilt,base})[a];
  el(a).classList.toggle('on',value);el(a).setAttribute('aria-pressed',value)
 }
 $('.viewcontrols').hidden=edit;$('.gridcontrols').hidden=!edit;
 el('size').innerHTML=doc.size+' × '+nRows(doc)+ico('ChevronDown');
 el('sym').innerHTML=(sym===1?'单片 / 放射':sym+' 瓣放射')+ico('ChevronDown');$('.orient').hidden=!tilt||edit;el('sym').disabled=heart||slotMode||!!moving;el('recipe').disabled=!doc.parts.length;el('petals').disabled=!!moving;el('hearts').disabled=!!moving;
 el('flip').disabled=heart||!!moveUI?.direct;el('flip').innerHTML=ico('RefreshCcw')+(flip?'已翻转':'翻转');
 el('add').innerHTML=ico(edit?'Eye':'Plus')+(edit?'查看效果':'添加插片');
 $('#empty').hidden=edit||doc.parts.length>0;
 $('.guideRing').hidden=edit||base||zoom!==1||tilt||pan.some(Boolean)||!doc.parts.length;
 el('showPorts').disabled=!doc.parts.some(o=>o.k<7);
 syncFabric();syncRound();
 const marking=edit||base&&!tilt&&showMarks;
 $('#holeKey').hidden=!edit&&(!base||tilt);
 $('#usedKey').textContent=(marking?'已占 ':'显示占孔 ')+new Set(plateAnchors(doc.parts).map(p=>p.join())).size+' / '+availableCount(doc);
 el('marks').setAttribute('aria-pressed',String(marking));el('marks').disabled=edit;
 el('detail').hidden=!edit;$('#blockedKey').hidden=true;$('#holeKey').classList.toggle('picking',edit);$('#freeKey').hidden=!edit;$('#editKey').hidden=!edit||!moving&&!anchor;
 el('targetSlots').hidden=true;el('targetBoard').hidden=!edit;
 el('showPorts').classList.toggle('on',showPorts);el('showPorts').setAttribute('aria-pressed',String(showPorts));
 const c=doc.parts.filter(q=>q.k>=7).length;
 $('#count').textContent=(doc.parts.length-c)+' 片花瓣 · '+c+' 枚花心';
 $('#zoom').textContent=Math.round(zoom*100)+'%';
 $('#summary').textContent=edit?(heart?'点中心，左右各留一孔':'点两个空孔，跨距越小，花瓣越拱'):(q?(q.k<7?'片身净长 '+(pieceLength(q)*PITCH).toFixed(2)+' mm':sizeCaption(q)+' · 双导塞'):'选择插片，开始搭配');
 all('aside').forEach(a=>a.classList.toggle('active',a.dataset.panel===activeTab));
 const ink=colorTarget==='base'?doc.board:paint;
 $('#customColor').value=ink;$('#colorLabel').textContent=colorTarget==='base'?'底板颜色':colors.find(a=>a[1]===ink)?.[0]||ink.toUpperCase();
 $('#opacity').value=Math.round(inkAlpha*100);$('#alpha').textContent=$('#opacity').value+'%';
 el('printHeart').hidden=!heart||!!moving;
 el('editSlots').hidden=!(tool<0&&sketches[-tool-1])||!!moving;
 const sk=libraryUnit+'-'+paint+customKeys().join();
 if($('#lib').dataset.key!==sk){
  $('#lib').dataset.key=sk;
  $('#lib').innerHTML=[...customKeys(),...(libraryUnit===2?[1,4,3,5,2,0,6]:names.slice(0,11).map((v,i)=>i))].map(i=>{ const name=names[i];
   if(isCenter(i)!==heart)return '';
   const y=heart?111:L[i]*17.5+8;
   let path=shapes[i].map(r=>'M'+r.map(p=>p.join(' ')).join(' L')+'Z').join('');
   return '<button data-part="'+i+'" title="'+name+(heart?'':' · '+(L[i]*PITCH).toFixed(2)+' mm')+'"><svg class="part" viewBox="-108 '+(-y)+' 216 '+(2*y)+'"><defs><linearGradient id="v'+i+'" x2=".25" y2="1"><stop stop-color="'+tint(paint,.91)+'"/><stop offset=".46" stop-color="'+tint(paint,1,6)+'"/><stop offset="1" stop-color="'+tint(paint,.86)+'"/></linearGradient></defs><path d="'+path+'" fill-rule="evenodd" fill="url(#v'+i+')" stroke="'+tint(paint,.82)+'" stroke-width="1"/></svg>'+name+tick+'</button>'
  }).join('')+'<button class="upload" data-act="import">'+ico('ImageDown')+(heart?'导入花心':'导入花瓣')+'</button>'
 }
 all('[data-part]').forEach(b=>{b.classList.toggle('on',+b.dataset.part===tool);b.setAttribute('aria-pressed',String(+b.dataset.part===tool));b.querySelector('svg').style.transform=flip&&+b.dataset.part===tool?'rotate(180deg)':''});
 all('[data-color]').forEach(b=>{let on=b.dataset.color===ink;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));b.innerHTML=on?ico('Check'):''});
 $('#styleStrip').hidden=!doc.styleInks;
 $('#styleStrip').innerHTML=doc.styleInks?doc.styleInks.map(c=>'<button data-color="'+c+'" title="'+c+'" aria-label="推荐色 '+c+'" style="background:'+c+'">'+(c===ink?ico('Check'):'')+'</button>').join(''):'';
 $('#palettes').innerHTML=palettes.map((p,i)=>Math.floor(i/3)!==pset?'':'<button title="'+p[0]+'" aria-label="'+p[0]+'" class="'+(doc.pal===i?'on':'')+'" data-pal="'+i+'">'+p.slice(1,4).map(c=>'<span style="background:'+c+'"></span>').join('')+'</button>').join('');
 all('[data-template]').forEach(b=>b.classList.toggle('on',+b.dataset.template===doc.form));
 const btn=(a,t,ic='',cls='',tip='')=>'<button data-act="'+a+'" class="'+cls+'" aria-label="'+(tip||t)+'" title="'+(tip||t)+'">'+(ic?ico(ic):'')+t+'</button>';
 let html='';
 if(edit){
  html='<b><span class="dot" style="background:'+paint+'"></span>'+names[tool]+'</b><i></i>';
  if(!heart&&!moving&&!pickingCenter&&!pendingEnd&&!radialSeed&&sym===1&&doc.parts.some(p=>p.k<7)){
   const only=portFilter==='petal'||slotMode&&!anchor;
   html+=btn('slot',only?'显示全部孔':'只选花瓣孔','Layers2',only?'on':'');
  }
  if(moving)html=moveDock(btn);
  else if(pickingCenter)html+=btn('cancel','取消');
  else if(pendingEnd)html+=btn('cancel','取消')+btn('confirmRing','确认放射','','on');
  else html+=btn('cancel','重新选孔','RotateCcw')+btn('view','完成','','on');
 }else if(q){
  const count=doc.parts.filter(u=>u.group===q.group).length;
  html='<b><span class="dot" style="background:'+q.color+'"></span>'+names[q.k]+'</b><i></i>';
  if(count>1)html+=btn('group',innerWidth<=350?'整组':'整组 ×'+count,'',group?'on':'')+btn('single','单片','',!group?'on':'')+'<i></i>';
  html+=btn('move','移位','Move')+btn('partSize','尺寸','','','缩放花瓣或花心');
  if(q.k<7)html+=btn('stack','加上片')+btn('order','上下组合')+btn('quickRadial','一键放射')+btn('radial','','ChevronDown','','放射设置');
  html+=btn('deleteSelected','','Trash2','danger','选择删除范围')
 }
 $('#dock').classList.toggle('movedock',!!moving);
 const lastAction=$('#dock')?.contains(document.activeElement)?document.activeElement.dataset.act:null;
 $('#dock').innerHTML=html;
 for(const a of ['single','group','moveAll','moveOne','slot'])if(el(a))el(a).setAttribute('aria-pressed',String(el(a).classList.contains('on')));
 if(el('moveApply'))el('moveApply').disabled=!moveUI.end;
 el('flip').disabled=heart||isSetMove();
 all('[data-part]').forEach(b=>b.disabled=!!moveUI?.direct||isSetMove()||!!moving&&isCenter(+b.dataset.part)!==heart);$('#dock').hidden=!html;stackStrip();syncPorts();
 if(lastAction&&el(lastAction)&&el(lastAction).getClientRects().length)el(lastAction).focus({preventScroll:true});
 $('#hint').hidden=!edit;cv.classList.toggle('onboard',edit);cv.classList.toggle('orbit',!edit&&tilt);
 $('#art').style.cursor=edit?'crosshair':'default';
 redraw()
}
function go(m){if(mode!==m){$('#toast').textContent='';cancel();resetView();mode=m;if(m==='view')pick(current()||doc.parts[0])}colorTarget='pieces';update(false)}
function selectPart(i){
 if(mode==='grid'){if(moveUI?.direct){msg('改孔时保留原片，点取消后再换片');return}if(moving&&doc.parts.some(q=>supports(q).some(([id,j])=>id===moving&&!F[i]?.[j]))){msg('新片缺少正在使用的叠插孔，请先移开上片');return}if(isCenter(i)!==isCenter(tool))cancel();if(radialSeed)cancel();tool=i;flip=false;update(false);return}
 let q=current();
 if(!q||isCenter(q.k)!==isCenter(i)){
  const other=doc.parts.find(o=>isCenter(o.k)===isCenter(i));if(other)pick(other);else{tool=i;flip=false;go('grid');return}
 }
 if(current().k===i&&affected().every(o=>o.k===i)){update(false);return}
 const list=affected();if(doc.parts.some(q=>supports(q).some(([id,j])=>list.some(o=>o.id===id)&&!F[i]?.[j]))){msg('新片缺少正在使用的叠插孔，请先移开上片');return}remember();list.forEach(o=>o.k=i);tool=i;repair();update()
}
function setColor(c,mem=true){
 if(colorTarget==='base'){if(mem)remember();doc.board=c;update();return}
 paint=c;
 if(applicable()){if(mem)remember();affected().forEach(o=>o.color=c);doc.pal=-1;update()}
 else{update(false);if(mem)msg('已选插片色，下一片使用此色')}
}
function applyPal(i){
 remember();delete doc.styleInks;doc.pal=i;doc.parts.forEach(o=>o.color=palettes[i][o.role]);if(doc.fabric){const src=doc.fabric.source;delete src.styleInks;src.pal=i;src.parts.forEach(o=>o.color=palettes[i][o.role])}
 if(current())paint=current().color;else paint=palettes[i][1];colorTarget='pieces';update()
}
function repair(){
 // Preserve bindings from an overlay to its parent's slot. Only move unreachable ends.
 let changed=0,posed=[];
 for(const o of doc.parts){
  if(o.k<7){
   const g=geometry([...posed,o]).get(o.id);
   if(g.span>pieceLength(o)+.0001||g.len<.25){
    if(isPort(o.b)){
     const original=stack.pop();doc=original.doc;pick(find(original.selected));msg('两端花瓣孔超出片长，已保留原搭配');return false
    }
    const blocked=taken(doc.parts.filter(q=>q.id!==o.id));let closest=null,best=Infinity;
    const box=boardBounds(doc);
    for(let x=box.l;x<=box.r;x++)for(let y=box.b;y<=box.t;y++){
     const p=[x,y],d=dist(g.start,p),penalty=dist(p,o.b);
     if(boardRange(p)&&!blocked.has(p.join())&&d>.35&&Math.hypot(d,o.a.length===3?g.coord(0)[2]-.12:0)<=pieceLength(o)+1e-8&&penalty<best){best=penalty;closest=p}
    }
    if(!closest){const original=stack.pop();doc=original.doc;pick(find(original.selected));msg('新片够不到空孔，已保留原搭配');return}
    o.b=closest;changed++
   }
  }
  posed.push(o)
 }
 if(changed)msg('按新片长度就近调整了 '+changed+' 个落点，可撤销')
}
function removalIds(items){
 const ids=new Set(items.map(o=>o.id));
 // Parts are stored support-first. Include all upper layers on either end.
 for(const o of doc.parts)if(supports(o).some(([id])=>ids.has(id)))ids.add(o.id);
 return ids
}
function removeParts(ids){
 if(!ids.size)return;
 remember();cancel();
 doc.parts=doc.parts.filter(o=>!ids.has(o.id));doc.form=null;cleanLayout();
 pick(current()||doc.parts[0]);
 if(!doc.parts.length){
  mode='grid';activeTab='parts';sym=1;pivot=[0,0];group=true;tilt=false;base=true;resetView()
 }
 update();msg(doc.parts.length?'已删除 '+ids.size+' 件，可撤销':'已全部删除，底板保留 · 可撤销')
}
function drop(){
 const items=affected(),ids=removalIds(items);
 if(ids.size>items.length)ask('删除插片','同时移除依附在上面的叠片，共 '+ids.size+' 件。','确认删除',()=>removeParts(ids));
 else removeParts(ids)
}
function deleteMenu(){
 if(!doc.parts.length)return;
 const q=current(),choices=[];
 function addChoice(key,label,icon,items,detail){
  const ids=removalIds(items),extra=ids.size-items.length;
  choices.push({key,label,icon,ids,detail:detail+(extra?'，连同上方 '+extra+' 件叠片':'')})
 }
 if(q){
  addChoice('single','删除选中片','Trash2',[q],names[q.k]+' · 1 件');
  const peers=doc.parts.filter(o=>o.group===q.group);
  if(peers.length>1)addChoice('group','删除整组','Layers2',peers,'同组 '+peers.length+' 件');
  if(doc.fabric&&q.unitId){
   const unit=doc.parts.filter(o=>o.unitId===q.unitId);
   if(unit.length<doc.parts.length)addChoice('flower','删除这一朵','Flower2',unit,'第 '+q.unitId+' 朵 · '+unit.length+' 件')
  }
 }
 const hearts=doc.parts.filter(o=>isCenter(o.k)).length;
 addChoice('all','全部删除','Grid3x3',doc.parts,(doc.parts.length-hearts)+' 片花瓣、'+hearts+' 枚花心，保留底板和孔位');
 dialog('选择删除范围','<div class="resetList">'+choices.map(c=>'<button data-remove="'+c.key+'">'+ico(c.icon)+'<span><b>'+c.label+'</b><small>'+c.detail+'</small></span>'+tick+'</button>').join('')+'</div><p class="resetFoot">删除后可点顶部的撤销恢复。</p><div class="actions"><button class="outlined" data-act="close">取消</button><button id="doDelete" class="primary"></button></div>');
 function select(choice){
  for(const b of all('[data-remove]')){
   const on=b.dataset.remove===choice.key;
   b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on))
  }
  $('#doDelete').textContent='确认删除 '+choice.ids.size+' 件';
  $('#doDelete').onclick=()=>{modal.close();removeParts(choice.ids)}
 }
 all('[data-remove]').forEach((b,i)=>b.onclick=()=>select(choices[i]));
 select(group&&choices.find(c=>c.key==='group')||choices[0])
}
function loadForm(i,palette){
 remember();let prev=doc;doc=template(i,palette);doc.board=prev.board;doc.design=prev.design;doc.join=prev.join;doc.size=prev.size;doc.rows=nRows(prev);
 if(!fitToBoard(doc)){if(!expandForArt(doc)){doc=prev;stack.pop();msg("请先换底板外形");return}msg('已调大底板以容纳模板 · '+measure(doc))}pset=Math.floor(doc.pal/3);
 pick(doc.parts[0]);group=true;tilt=base=false;sym=1;resetView();cancel();mode='view';modal.close();update()
}
function blank(size,rows=size){
 remember();pivot=[0,0];doc={board:doc.board,design:doc.design,size,rows,pal:-1,parts:[],form:null,alpha:1};pick(null);tool=2;inkAlpha=1;paint=colors[0][1];flip=false;group=true;activeTab='parts';sym=1;tilt=base=false;mode='grid';cancel();resetView();update()
}
function boardRange(p){return fitsPanel(doc,p)}
function layoutChoices(){
 if(isSetMove())return groupChoices();
 const rest=doc.parts.filter(o=>o.id!==moving&&o.id!==radialSeed),gs=geometry(doc.parts),occ=taken(rest),points=[];
 const box=boardBounds(doc);
 const parent=anchor?.length===3?gs.get(anchor[0]):null;
 const a=parent?parent.holes[anchor[1]]:anchor;
 const slots=portCandidates(gs,occ,a);
 const centers=new Set(rest.filter(o=>o.k>=7).map(o=>o.a.join()));
 for(let y=box.b;y<=box.t;y++)for(let x=box.l;x<=box.r;x++){
  const p=[x,y];if(!boardRange(p))continue;
  const issue=inspectHole(p,a,occ,centers,parent);
  points.push({p,valid:!issue,issue,occupied:occ.has(p.join())})
 }
 return {points,slots,gs,a,occ}
}
function place(p,confirm=false,port=null){
 if(!stage)return;
 if(isSetMove()){setMoveTarget(p);return}
 if(pickingCenter){const point=p.map(Math.round);if(!boardRange(point))return;pivot=point;pivotKind=1;pickingCenter=false;hover=null;update(false);return}
 const q=port||p.map(Math.round);
 if(port){
  const s=stage.slots.find(s=>s.key===port.join());
  if(!s?.valid||!anchor){msg(s?.issue||'请重新选花瓣孔');return}
 }else{
  const pt=stage.index.get(q.join());if(!pt)return;
  if(anchor&&!isPort(anchor)&&dist(anchor,q)<.1&&!radialSeed&&!moveUI?.direct){anchor=null;pendingEnd=null;portFilter='both';update(false);return}
  if(radialSeed&&!confirm){msg('可重新选择瓣数或中心，再预览');return}
  if(anchor&&!slotMode&&sym>1&&!confirm){pendingEnd=q;hover=null;update(false);return}
  if(!pt.valid){msg(pt.issue||'请重新选孔');return}
 }
 if(moveUI?.direct){directTarget(q);return}
 if(tool<7&&!anchor){anchor=q;hover=null;portFilter='both';update(false);return}
 // A single port always occupies mount a. Invert the drawing when the
 // board was picked first, so the petal still points the way it was placed.
 const reverse=port&&!isPort(anchor),stacked=!!port||isPort(anchor);
 const start=reverse?q:anchor,end=reverse?anchor:q,inv=reverse?!flip:flip;
 if(moving){
  const o=find(moving),candidate={...o,k:tool,a:tool>=7?q:start,b:tool>=7?null:end,color:paint,inv,alpha:inkAlpha};
  if(isPort(o.a)!==stacked||isPort(o.b)!==isPort(end)){delete candidate.order;delete candidate.lift;candidate.group=newGroup()}
  const next=dependencyOrder(doc.parts.map(k=>k===o?candidate:k));
  if(!next||!validArt(next)){msg('相连的花瓣够不到新位置，请换孔');return}
  if(moveUI?.back){finishDirect(next);return}
  remember();doc.parts=next;group=false;doc.form=null;go('view');persist();return
 }
 remember();
 let id=1+Math.max(0,...doc.parts.map(o=>o.id)),gid=newGroup(),copies=tool>=7||stacked?1:sym;
 let newest;
 for(let j=radialSeed?1:0;j<copies;j++){
  const a=tool>=7?q:stacked?start:repeated(start,j,copies),b=tool>=7?null:stacked?end:repeated(end,j,copies);
  const o={id:id++,k:tool,unitRole:libraryUnit,a,b,inv,group:gid,alpha:inkAlpha,role:tool>=7?3:stacked?5:(gid-1)%3+1,color:paint};
  if(stacked&&find(a[0])?.unitId)o.unitId=find(a[0]).unitId;
  doc.parts.push(o);newest=o
 }
 const ring=!!pendingEnd;
 if(radialSeed){let seed=find(radialSeed);seed.group=gid;for(let o of doc.parts)if(o.group===gid){o.role=seed.role;o.unitRole=unitOf(seed);o.scale=seed.scale}}
 doc.form=null;doc.pal=-1;pick(newest);group=true;cancel();
 if(stacked){selectBase=newest.id;libraryUnit=2;msg('已叠插，可继续点新花瓣的金色孔')}
 if(ring){mode='view';group=false;resetView()}
 update()
}
function draw(){
 const rect=cv.getBoundingClientRect(),dpr=tilt&&mode==="view"?(rotating?1.3:Math.min(2,Math.max(1.65,devicePixelRatio))):Math.min(3,Math.max(1.6,devicePixelRatio));
 const w=Math.round(rect.width*dpr),h=Math.round(rect.height*dpr);if(w<20||h<20)return;
 // Keep the selected area centred when a toolbar wraps, the phone turns or focus mode opens.
 if(mode==='grid'&&layer&&zoom!==1&&(cv.width!==w||cv.height!==h)&&pan.some(Boolean)){
  const f=Math.min(w/doc.size,h/nRows(doc))/Math.min(cv.width/doc.size,cv.height/nRows(doc));
  pan=pan.map(t=>t*f)
 }
 if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
 const editing=mode==='grid',opt={fit:editing||base?(cv.clientWidth<490?.79:.875):.88,base:editing||base,tilt:!editing&&tilt,pan,zoom,fade:find(moving),fadeSet:isSetMove()?moveUI.plan.follows:null,highlight:editing?[]:hot};
 const scene=sizing?sizeScene(opt,w,h):doc;
 if(opt.tilt){
  opt.pan=pan.map(t=>t*dpr/2);layer=renderSpace(cv,scene,opt)
 }else if(editing)layer=editorBackdrop(cv,w,h,opt);
 else layer=render(cv,scene,opt);
 stage=null;
 if(!editing)guideRings(cv,layer,scene,selected);
 if(opt.base&&!opt.tilt&&zoom===1&&!pan.some(Boolean))dimensions(cv.getContext('2d'),doc,layer,w,h,dpr);
 if(!editing){
  if(sizing)return;
  previewTargets();
  if(showMarks&&base&&!tilt){
   const ctx=cv.getContext('2d');
   ctx.save();ctx.setTransform(layer.unit,0,0,layer.unit,layer.dx,layer.dy);
   markTaken(ctx);ctx.restore()
  }
  return
 }
 const ctx=cv.getContext('2d'),{unit,dx,dy}=layer;
 ctx.setTransform(unit,0,0,unit,dx,dy);
 stage=holeCache.stage||=prepareChoices();let {gs,a,points,slots}=stage;
 gridLegend();
 function at(p,fn){ctx.save();ctx.translate(p[0],-p[1]);fn();ctx.restore()}
 function dot(p,r,c){at(p,()=>{ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);ctx.fillStyle=c;ctx.fill();ctx.lineWidth=.055;ctx.strokeStyle='#fff';ctx.stroke()})}
 ctx.save();ctx.globalAlpha=.24;ctx.fillStyle='#fffcff';ctx.fillRect(-100,-100,200,200);ctx.restore();
 guideRings(cv,layer,scene,selected);
 paintHoles(ctx);
 if(isSetMove()){drawSetMove(ctx,dot);explainHole(hover);return}
 if(pickingCenter)for(const c of doc.parts.filter(o=>o.k>=7))drawPivot(ctx,c.a,true);
 if(slotMode&&selectBase&&gs.get(selectBase)?.k<7){
  ctx.save();ctx.lineWidth=.092;ctx.strokeStyle='#bd780b';ctx.stroke(piecePath(gs.get(selectBase),projection(false)).p);ctx.restore()
 }
 drawPorts(ctx);
 if(moveUI?.direct){
  const origin=resolveMount(moveUI.direct.ref,gs);
  at(origin,()=>{
   ctx.beginPath();ctx.arc(0,0,.365,0,2*Math.PI);
   ctx.strokeStyle='white';ctx.lineWidth=.145;ctx.stroke();
   ctx.strokeStyle='#8562b3';ctx.lineWidth=.075;ctx.stroke()
  })
 }
 if(!pickingCenter&&!pendingEnd&&hover&&(!slotMode||anchor)){
  const target=portAt(hover),p=target?.p||hover.map(Math.round),valid=target?target.valid:activeBoard(hover)?.valid;
  if(valid){
   if(a&&tool<7&&(sym===1||slotMode)){
    const piece={id:-1,k:tool,a:anchor,b:target?.ref||p,inv:flip,scale:scaleOf(find(moving??radialSeed))};
    const preview=geometry(doc.parts.concat(piece)).get(-1);
    const path=piecePath(preview,projection(false)).p;
    ctx.fillStyle=paint;ctx.globalAlpha=.74;ctx.fill(path,'evenodd');ctx.globalAlpha=1
   }
   if(tool>=7)for(const v of axis)dot(add(add(p,[moveUI?.direct?.offset||0,0]),v),.32,holeInk.focus);dot(p,.30,holeInk.focus)
  }
 }
 let report='';
 if(sym>1&&!slotMode&&tool<7&&!pickingCenter){
  drawPivot(ctx,pivot,false);
  const dest=pendingEnd||(hover&&stage.index.get(hover.map(Math.round).join())?.valid?hover.map(Math.round):null);
  if(a&&dest){
   const check=pointStatus(dest,a,tool,sym,stage.occ);
   check.pairs.forEach(({a,b,issue},j)=>{
    if(!issue){
     const piece=geometry([{id:-1,k:tool,a,b,inv:flip}]).get(-1);
     ctx.save();ctx.globalAlpha=.91;ctx.fillStyle=paint;ctx.strokeStyle='#584576';ctx.lineWidth=.048;
     let path=piecePath(piece,projection(false)).p;ctx.fill(path,'evenodd');ctx.stroke(path);ctx.restore()
    }
    dot(b,.26,issue?'#d44054':holeInk.focus)
   });
   if(pendingEnd){
    report=check.ok?'预览 '+sym+' 瓣 · '+(pivotKind===2?'围绕花心':'确认后放入'):check.bad.length+' 处冲突 · '+check.bad[0].issue+'，请调整';
    if(el('confirmRing'))el('confirmRing').disabled=!check.ok
   }
  }
 }
 if(a&&!pickingCenter){
  if(!slotMode)for(let j=1;j<sym;j++)dot(repeated(a,j),.32,'#9960c2');
  // Keep the anchor visible above the translucent trial petal.
  const marker=Math.max(.44,6.1/holePitch());
  dot(a,marker,'#7742b5');
  at(a,()=>{ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,marker*.41,0,Math.PI*2);ctx.fill()})
 }
 ctx.setTransform(1,0,0,1,0,0);
 $('#hint').textContent=report||gridPrompt();
 explainHole(hover)
}
function dialog(title,body,wide=false){
 modal.classList.toggle('wide',wide);$('#dialogTitle').textContent=title;
 $('#dialogBody').innerHTML=body;if(!modal.open)modal.showModal();modal.scrollTop=0
}
function ask(title,body,txt,fn){
 dialog(title,'<p>'+body+'</p><div class="actions"><button data-act="close" class="outlined">取消</button><button id="confirm" class="primary">'+txt+'</button></div>');
 $('#confirm').onclick=()=>{modal.close();fn()}
}
function boardColors(){
 dialog('底板配色','<p>搭配底板与插片，查看整体效果。</p><div class="swatches">'+[['原色','#e7ddf0'],...colors].map(([name,c])=>'<button style="background:'+c+'" title="'+name+'" aria-label="'+name+'" data-board="'+c+'" class="'+(c===doc.board?'on':'')+'"></button>').join('')+'</div><label class="custom"><input type="color" id="boardInput" value="'+doc.board+'"><span class="wheel"></span>自定义底色</label>');
 function apply(c){remember();doc.board=c;base=true;modal.close();resetView();update()}
 all('[data-board]').forEach(b=>b.onclick=()=>apply(b.dataset.board));$('#boardInput').onchange=e=>apply(e.target.value)
}
function showHelp(){
 dialog('使用说明','<h3>圆满度与拼接</h3><p>自由保留原版，疏朗留出瓣缝，均衡收拢轮廓，饱满增加叠饰。在已创作的花上可先比较再规整，手动选孔不受限制。辅助线跟随花心，不会导出。查孔检查实际开孔、跨度与遮挡。面料拼接可选背带或穿绳。</p><h3>随机花形与面料</h3><p>点「随机一朵」直接生成单花，空板也可以用。已有排花时会切回单花，点撤销可恢复排布。旁边的调节按钮可选成型方式和花瓣层数。直接扣在板上算第一层，扣在第一层花瓣上算第二层，花心单独计算。确认后再次随机会沿用条件。「面料排花」可选行列、错行、环形或散点，自定数量与间距。排好后点「随机换花」，可换一朵、每朵随机或全部同款。换花时保留原来的花心位置。排好后可继续编辑每一片，点「返回单花」取回原花。顶部尺寸按钮可设置宽高。「底板设计」可选面料激光开孔或 3D 打印单色 TPU。导出时可下载 1∶1 的面料孔位 SVG。选择 TPU 后，在「暗花层数」设置首层和其余层高，分别调节底面和花纹的总层数。可套用纹样、拓印画布上的花形或手绘，厚薄差会写入底板模型。层数含首层，实物深浅取决于耗材，建议先做小样。选「设计孔形」可拖动单孔轮廓，选「绘制孔位」可点按或拖动开孔、封孔。豆沙粉短横表示已占孔。改过孔形需先试扣。</p><h3>花形拆分与规整</h3><p>花心、主瓣单元和辅饰单元可分开查看和换色。主瓣与辅饰共用片型，在「花形拆分」能互换归类。「规整」按同款和层次调整朝向与跨度，先看预览再应用。</p><h3>从一朵花开始</h3><p>选一款花形，点花瓣或花心，再从插片库换样式。选「单片」只改一片，选「整组」可同时修改同组的花瓣。换短片时会提示就近调整的落点。</p><h3>自由选孔</h3><p>新建空板，或切到「自由选孔」继续添加。选好插片和颜色，依次点两端的孔。雾蓝圆点是可用的底板孔，金色加号是可用的花瓣孔。灰色表示当前不可选，豆沙粉短横线表示已占孔，紫色标出起孔。点粉色已占孔可以直接改孔。花瓣保留另一端，花心按原间距一起移动。孔位密集时，手机上先点一下放大，再点孔选择。顶部「删除」可选单片、整组、排花中的一朵或全部。全部删除会保留底板和孔位，点撤销可恢复。顶部「重置」可重新选孔或恢复初始示例。显示底板时可点占孔统计查看，标记不会出现在导出图中。单片模式可选任意空孔起步。效果预览中选一片花瓣，点「一键放射」自动补圈，箭头打开设置。自由选孔中点「单片 / 放射」自选瓣数，中心可选板中心、自选中心或花心为中心。多枚花心时，点预览中的一枚来切换，检查整圈后确认。放花心时，点中心即可占用左右两孔。安装时先将一侧导头穿入，再对准另一侧按入。</p><h3>叠插和配色</h3><p>画布下方的缩略图从左到右显示上层到下层，可拖动排序。点缩略图选中被挡住的单片，点「压到上面」或「移到下面」调整显示顺序。相扣的两层会同时互换扣合位置。「对调」会把实际叠插的两片在各自位置上互换，孔距不够时就近找孔。点「花瓣孔」显示孔位，或选中花瓣点「加上片」。在自由选孔里点「只选花瓣孔」可隐藏底板孔。金色加号标出每片前后的两个圆角长孔。两端都能选花瓣孔或底板孔，按高度和片长判断能否够到。新花瓣上还能接着叠插。「上下组合」可互换上下片。回到「效果预览」可单独调色，也可整花换色。在「色彩搭配」里输入风格，如「低饱和莫兰迪，不要粉色」，按回车或点「推荐」，比较三种效果后再应用。推荐在本机按关键词匹配，会保留每片的不透明度。点画布下方的花瓣数量可查每片孔位，也可改孔。</p><h3>查看与保存</h3><p>选中花瓣或花心后，点「尺寸」调整单片或整组。点「打印板」比较组装、底板和插片在拓竹 X2D 上的大小。想单打一枚花心，在花心库点「单独打印花心」，从打印范围选款，下载 STL。要打印画布上的所有花心，在「3D 打印」的「花瓣与花心」中选「只打花心」。自绘花心和缩放件用 STL，按原比例导入切片软件试扣。在平面预览选「整组」再拖动，可平移整组。「移位」和孔位清单中的「改孔」均可切换单片或整组。整组改孔时，按紫色参考片选起孔和末端，各片会按朝向同步调整。选「沿用起孔」只改末端。平移会带上连接的上片，移动上片时则保留原有叠插孔。确认后可撤销。3D 视图里拖动可旋转，滚轮或双指可缩放。作品自动保存在当前浏览器，可导出高清 PNG。手绘稿可从插片库底部导入，原图留在本机。3D 预览模拟拱度与压叠，未绘制背面扣翼。选孔校验跨度与占位，实际扣合与碰撞请以试打为准。</p>')
}
function exportArt(){
 if(!doc.parts.length&&!base&&mode!=='grid'){msg('先添加插片再导出');return}
 dialog('导出效果图','<img alt="导出预览" id="exportImg"><div class="optrow"><label><input type="checkbox" id="exportBase" checked '+(doc.parts.length?'':'disabled')+'>包含底板</label><label id="dimOpt"><input type="checkbox" id="dimExport">标注尺寸</label><label><input type="checkbox" id="clearBg" checked>透明背景</label></div><section id="exportMount"><div class="seg" id="mountOptions" aria-label="底板制作方式"><button>3D 打印 TPU</button><button>面料激光开孔</button></div><div class="mountHelp"><small id="mountNote"></small><button id="laserSave" class="text">下载 1∶1 孔位 SVG</button><button id="printCheck" class="text">查看打印板</button></div></section><div class="optrow outputKinds"><button data-act="shot">实物效果图</button><button data-act="wear">面料上身预览</button></div><div class="optrow"><span>2400 × 2400 px</span><a id="save" class="primary" download="相生-'+$('#title').textContent+'.png">'+ico('Download')+'下载 PNG</a></div>');
 const c=document.createElement('canvas');c.width=c.height=2400;
 const support=mountControl();mountType(doc);
 all('#mountOptions button').forEach((button,i)=>button.onclick=()=>{mountedChoice.value=i;regen()});
 $('#printCheck').onclick=()=>bedPreview(1);
 function regen(){
  const mounted=support();
  let clear=$('#clearBg').checked,img=$('#exportImg');
  const canMark=$('#exportBase').checked&&!(mode==='view'&&tilt);
  $('#dimOpt').hidden=!canMark;
  const mark=canMark&&$('#dimExport').checked;
  const out=(mode==='view'&&tilt?renderSpace:render)(c,mounted,{export:true,base:$('#exportBase').checked,fit:mark?.86:.91,tilt:mode==='view'&&tilt,bg:clear?'':'#fcf9fe'});
  if(mark)dimensions(c.getContext('2d'),doc,out,2400,2400,6);
  img.classList.toggle('transparent',clear);img.src=$('#save').href=c.toDataURL('image/png')
 }
 $('#dimExport').onchange=$('#clearBg').onchange=$('#exportBase').onchange=regen;regen()
}
function thumbs(container,ids){
 container.innerHTML=ids.map((i,j)=>'<button data-previewpal="'+(j%6)+'" data-template="'+i+'" class="'+(doc.form===i?'on':'')+'"><canvas width="246" height="246"></canvas>'+forms[i].id+tick+'</button>').join('');
 container.querySelectorAll('canvas').forEach((c,j)=>{let i=ids[j];render(c,template(i,[0,1,2,3,4,5][j%6]),{fine:false,fit:.89})})
}
function gallery(){dialog('花形模板 · 36 款',roundButtons(roundLevel,'galleryround')+'<div class="tiles"></div>',true);all('[data-galleryround]').forEach(b=>b.onclick=()=>{setRoundLevel(+b.dataset.galleryround);gallery()});thumbs($('.tiles'),forms.map((f,i)=>i))}
function magnify(f,x=cv.width*.5,y=cv.height*.5){
 let nz=clamp(zoom*f,.45,mode==='grid'?16:9),s=nz/zoom;
 pan=[(x-cv.width*.5)*(1-s)+pan[0]*s,(y-cv.height*.5)*(1-s)+pan[1]*s];zoom=nz;
 $('#zoom').textContent=Math.round(zoom*100)+'%';$('.guideRing').hidden=true;redraw()
}
function runAction(a){
 switch(a){
  case 'guide':roundGuides=!roundGuides;saveRound();syncRound();redraw();if(roundGuides)msg('从内到外 · 花心圈、内瓣圈、外缘圈');return;
  case 'roundTidy':roundMenu();return;
  case 'audit':checkRoundHoles();return;
  case 'join':joinMenu();return;
  case 'showPorts':showPorts=!showPorts;portHover=null;if(showPorts)msg('点金色 ＋ 叠插，点粉色 − 直接改孔');break;
  case 'targetSlots':togglePortFilter('petal');return;
  case 'targetBoard':togglePortFilter('board');return;
  case 'reselect':anchor=null;slotMode=false;portFilter='both';hover=null;break;
  case 'reset':resetMenu();return;
  case 'detail':switchDetail();return;
  case 'recipe':showRecipe();return;
  case 'move':beginMove(current());return;
  case 'moveAll':moveScope(true);return;
  case 'moveOne':if(moveUI?.direct)return;moveScope(false);return;
  case 'moveBoth':moveScope(false);anchor=null;slotMode=false;flip=current().inv;update(false);return;
  case 'moveSync':moveScope(true,false);return;
  case 'moveShift':moveScope(true,true);return;
  case 'moveStart':anchor=anchor?null:find(moving).a;hover=null;stage=null;moveUI.end=null;update(false);return;
  case 'moveApply':acceptSetMove();return;
  case 'raise':case 'lower':reorder(a);return;
  case 'quickSwap':quickSwap();return;
  case 'stack':stackFrom(current());return;
  case 'order':chooseLayer();return;
  case 'quickRadial':quickRadial();return;
  case 'radial':if(current()?.a.length===3)stackedOptions();else openRepeat(true);return;
  case 'confirmRing':confirmRing();return;
  case 'import':$('#sketchFile').dataset.heart=String(isCenter(tool));$('#sketchFile').click();return;
  case 'editSlots':editSlots(tool);return;
  case 'front':case 'side':case 'back':case 'slant':resetCamera(a);resetView();break;
  case 'cancelMove':cancelMoving();return;
  case 'undo':case 'redo':historyMove(a==='redo');return;
  case 'new':boardSizes(true);return;
  case 'design':plateMenu();return;
  case 'boardSize':boardSizes();return;
  case 'arrange':tilePattern();return;
  case 'roll':rollFlower();return;
  case 'remix':switchFlowers();return;
  case 'marks':showMarks=!showMarks;break;
  case 'rollOpts':bloomSettings();return;
  case 'solo':isolateFlower();return;
  case 'help':showHelp();return;
  case 'close':modal.close();return;
  case 'partSize':sizeDialog();return;
  case 'wear':wearPreview();return;
  case 'bed':bedPreview();return;
  case 'printHeart':printMenu({tab:2,scope:'one-'+tool});return;
  case 'print':printMenu();return;
  case 'export':exportArt();return;
  case 'shot':studioPreview();return;
  case 'parts':case 'color':activeTab=a;break;
  case 'hearts':case 'petals':case 'accents':chooseUnit(['hearts','petals','accents'].indexOf(a));return;
  case 'units':unitsMenu();return;
  case 'tidy':tidyMenu();return;
  case 'flip':
   if(mode==='grid'){flip=!flip;break}
   if(current()){remember();affected().forEach(o=>o.inv=!o.inv);flip=current().inv;repair();update()}return;
  case 'add':go(mode==='view'?'grid':'view');return;
  case 'view':case 'grid':go(a);return;
  case 'slot':togglePortFilter('petal');return;
  case 'cancel':if(slotMode&&!moving){anchor=null;selectBase=null;hover=null;portFilter='both';break}if(radialSeed){go('view');return}cancel();resetView();break;
  case 'group':case 'single':group=a==='group';flash();break;
  case 'delete':case 'deleteSelected':deleteMenu();return;
  case 'sym':openRepeat(!!radialSeed);return;
  case 'size':boardSizes();return;
  case 'base':base=!base;resetView();break;
  case 'boardColors':boardColors();return;
  case 'tilt':tilt=!tilt;resetView();resetCamera();if(tilt)msg('拖动旋转 · 双指缩放');break;
  case 'more':case 'less':magnify(a==='more'?1.25:.8);return;
  case 'fit':resetView();break;
  case 'nextcolors':pset=1-pset;break;
  case 'gallery':gallery();return;
  default:return
 }
 update(false)
}
$('#swatches').innerHTML=colors.map(([name,c])=>'<button style="background:'+c+'" data-color="'+c+'" aria-label="'+name+'" title="'+name+'"></button>').join('');
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
document.addEventListener('click',e=>{
 let b=e.target.closest('button');if(!b||b.disabled)return;
 let d=b.dataset;
 if(d.roundpick!=null)chooseRound(+d.roundpick);
 else if(d.act)runAction(d.act);
 else if(d.part!=null)selectPart(+d.part);
 else if(d.template!=null)loadForm(+d.template,+d.previewpal);
 else if(d.color)setColor(d.color);
 else if(d.pal!=null)applyPal(+d.pal)
});
let changing=false;
for(let ctl of [$('#customColor'),$('#opacity')]){
 ctl.oninput=()=>{
  if(!changing&&applicable())remember();changing=true;
  if(ctl.id==='opacity'){inkAlpha=+ctl.value/100;if(applicable())affected().forEach(o=>o.alpha=inkAlpha);update(!!applicable())}else setColor(ctl.value,false)
 };
 ctl.onblur=ctl.onchange=()=>changing=false
}
let flashId;
function flash(){clearTimeout(flashId);hot=affected().map(o=>o.id);flashId=setTimeout(()=>{hot=[];redraw()},740)}
const pointers=new Map();
function pixel(e){let r=cv.getBoundingClientRect();return [(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]}
function gridCoord([x,y]){return [(x-layer.dx)/layer.unit,(layer.dy-y)/layer.unit]}
// Pointer-up handles canvas taps. Suppress the synthetic click on any
// dialog or newly positioned controls that appear under the same finger.
cv.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault()},{passive:false});
cv.onpointerdown=e=>{
 if(e.button!==0||!layer)return;
 cv.setPointerCapture(e.pointerId);const pt=pixel(e);
 if(mode==='grid'&&pointers.size===0){hover=gridCoord(pt);redraw()}
 const hitPort=!sizing&&mode==='view'&&!e.shiftKey?previewHit(pt,e.pointerType!=='mouse'):null;
 const grabbed=!sizing&&mode==='view'&&!tilt&&!e.shiftKey&&!hitPort?find(layer.hit(...pt)?.id):null;
 pointers.set(e.pointerId,{pt,origin:pt,client:[e.clientX,e.clientY],start:[e.clientX,e.clientY],moved:false,hitPort,grabbed});if(pointers.size>1)pointers.forEach(v=>{v.moved=true;v.grabbed=null})
};
cv.onpointermove=e=>{
 if(!layer)return;const p=pixel(e),obj=pointers.get(e.pointerId);
 if(obj){
  if(tilt&&mode==='view'&&!e.shiftKey&&pointers.size===1){
   if(obj.moved||dist(obj.start,[e.clientX,e.clientY])>4){
    obj.moved=true;rotating=true;
    const rate=Math.PI/Math.min(cv.clientWidth,cv.clientHeight);
    spin((e.clientX-obj.client[0])*rate,(e.clientY-obj.client[1])*rate);
    obj.client=[e.clientX,e.clientY];cv.style.cursor='grabbing';redraw()
   }
   return
  }
  if(pointers.size===2){
   let other=[...pointers.values()].find(q=>q!==obj).pt;
   magnify(dist(p,other)/Math.max(1,dist(obj.pt,other)),...other)
  }else if(obj.moved||dist(p,obj.origin)>5*cv.width/cv.clientWidth){
   obj.moved=true;
   if(obj.grabbed){
    const shift=[p[0]-obj.origin[0],p[1]-obj.origin[1]];
    draw();
    if(dragTogether(obj.grabbed)){dragSet(obj.grabbed,shift,false);cv.style.cursor='grabbing';return}
    const part=layer.info.find(k=>k.o.id===obj.grabbed.id);
    const c=cv.getContext('2d');c.save();c.setTransform(layer.unit,0,0,layer.unit,layer.dx+shift[0],layer.dy+shift[1]);
    c.fillStyle=obj.grabbed.color;c.globalAlpha=.84;c.fill(part.p,'evenodd');c.lineWidth=.06;c.strokeStyle='#8c63ac';c.stroke(part.p);c.restore();cv.style.cursor='grabbing';return
   }
   pan=[pan[0]+p[0]-obj.pt[0],pan[1]+p[1]-obj.pt[1]];$('.guideRing').hidden=true;hover=null;hot=[];cv.style.cursor='grabbing';redraw()
  }
  obj.pt=p
 }else if(mode==='grid'){hover=gridCoord(p);redraw()}
 else{
  if(sizing){cv.style.cursor='grab';return}
  const s=previewHit(p),key=s?.key||null;
  if(portHover!==key){portHover=key;redraw()}
  cv.style.cursor=s?s.valid?'copy':'pointer':layer.hit(...p)?'pointer':'grab'
 }
};
cv.onpointerup=e=>{
 const obj=pointers.get(e.pointerId);pointers.delete(e.pointerId);
 cv.style.cursor=mode==='grid'?'crosshair':'grab';
 if(rotating){rotating=false;redraw()}
 if(!obj||!layer||sizing)return;
 const p=pixel(e);
 if(obj.moved){if(obj.grabbed){poseMove(obj.grabbed,[p[0]-obj.origin[0],p[1]-obj.origin[1]]);redraw()}return}
 if(mode==='grid'){if(!holeCache)draw();gridTap(gridCoord(p),e.pointerType==='touch'||e.pointerType==='pen');return}
 if(base&&showMarks&&!tilt){
  const loc=gridCoord(p),board=loc.map(Math.round);
  if(dist(loc,board)<.38&&mountOwner(board)){
   if(obj.hitPort)portMenu([obj.hitPort],{p:board,occupied:true},openPort);else startDirect(board);
   return
  }
 }
 if(tapPreview(obj.hitPort))return;
 const o=layer.hit(...p);
 if(o){pick(find(o.id));group=false;flash();update(false)}
};
cv.onpointercancel=cv.onlostpointercapture=e=>{if(pointers.delete(e.pointerId)){rotating=false;redraw()}};
cv.onpointerleave=e=>{if(portHover){portHover=null;redraw()}if(e.pointerType==='mouse'&&hover){hover=null;redraw()}};
cv.addEventListener('wheel',e=>{e.preventDefault();magnify(Math.exp(-clamp(e.deltaY,-120,120)*.0028),...pixel(e))},{passive:false});
window.addEventListener('keydown',e=>{
 if(sizing){
  if(e.key==='Escape')$('#cancelSize').click();
  if(e.key==='Enter'&&e.target.id==='scaleValue')$('#useSize').click();
  return
 }
 if(modal.open||e.target.matches('input,textarea,select'))return;
 if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'){e.preventDefault();historyMove(e.shiftKey)}
 else if(e.key==='Escape'){if(moving)cancelMoving();else{cancel();update(false)}}
 else if((e.key==='Delete'||e.key==='Backspace')&&mode==='view'&&current()){e.preventDefault();drop()}
});
$('#moodForm').onsubmit=e=>{e.preventDefault();suggestStyles()};
$('#roundSelect').innerHTML=roundButtons(roundLevel);syncBloomControls();setupSketch();thumbs($('#presets'),[22,6,34,7,29,19]);
new ResizeObserver(redraw).observe(cv);update(false);
function positionName(p){
 let box=boardBounds(doc);
 return (box.t+1-p[1])+'行'+(1+p[0]-box.l)+'列'
}
function showRecipe(){
 const nums=new Map(doc.parts.map((o,i)=>[o.id,i+1])),g=geometry(doc.parts);
 const counts=new Map();for(const item of doc.parts)counts.set(item.group,(counts.get(item.group)||0)+1);
 const rows=doc.parts.map((o,i)=>{
  const geo=g.get(o.id),center=o.k>=7,upper=o.a.length>2;
  const a=upper?'第'+nums.get(o.a[0])+'片 · '+portName(o.a[1],find(o.a[0]).k):positionName(o.a);
  const label=center?'中心 '+a:a+' 至 '+(isPort(o.b)?'第'+nums.get(o.b[0])+'片 · '+portName(o.b[1],find(o.b[0]).k):positionName(o.b));
  const extra=(center?'左右双导塞':(o.inv?'反向':'正向')+' · '+(geo.span*PITCH).toFixed(1)+' mm')+(scaleOf(o)!==1?' · '+Math.round(scaleOf(o)*100)+'%':'');
  return '<div class="recipeRow '+(o.id===selected?'chosen':'')+'"><button data-focus="'+o.id+'"><span class="chip" style="background:'+o.color+'">'+(i+1)+'</span><span><b>'+names[o.k]+'</b><small>'+unitLabels[unitOf(o)]+' · '+extra+'</small><span>'+label+'</span></span></button><div class="recipeMoves"><button class="outlined" data-move="'+o.id+'">改孔</button>'+(!center&&counts.get(o.group)>1?'<button data-move="'+o.id+'" data-set="1" class="text">整组 ×'+counts.get(o.group)+'</button>':'')+'</div></div>'
 }).join('');
 dialog('插片与孔位','<p class="aboutBoard">'+measure(doc)+' · '+doc.size+' × '+nRows(doc)+' 格 · '+availableCount(doc)+' 孔<br>孔距 '+PITCH.toFixed(3)+' mm · 板厚 '+layerSummary(doc)+'<br>从左上角第 1 行、第 1 列起算。点名称可单独选中插片，近孔和远孔按距起扣端的远近区分。</p>'+rows);
 all('[data-focus],[data-move]').forEach(b=>b.onclick=()=>{
  const move=b.dataset.move,o=find(+(move||b.dataset.focus));modal.close();
  if(move){beginMove(o,false,!!b.dataset.set);return}
  cancel();resetView();pick(o);group=false;mode='view';flash();update(false)
 })
}
