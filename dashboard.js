(function(){
'use strict';
const C=FitCore,$=id=>document.getElementById(id);
const E=(tag,cls='',txt='')=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e;};
const S=(tag,attrs={},txt='')=>{const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(txt)e.textContent=txt;return e;};
const button=(txt,fn,cls='')=>{const b=E('button',cls,txt);b.type='button';b.onclick=fn;return b;};
const UID=()=>globalThis.crypto?.randomUUID?.()||'f-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const KEY='fit-layout-studio.archive.1';
let scene=C.validate(C.demo()),selected='sofa',archive=null,timer,drag=null,coords=null;
const palette={sage:'#90ac92',blue:'#9ab8d0',gold:'#e4c487',rose:'#dda59a',slate:'#a9b3b4',lime:'#c2cd86'};
const nameOf=id=>scene.items.find(i=>i.id===id)||scene.doors.find(d=>d.id===id)||scene.obstacles.find(o=>o.id===id);
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4200);}
function replace(s){scene=C.validate(s);selected=scene.items[0]?.id||scene.doors[0]?.id||scene.obstacles[0]?.id||null;drag=null;sync();}
function apply(next){try{scene=C.validate(next);sync();return true;}catch(e){toast(e.message);return false;}}
function sync(){ $('title').value=scene.title;$('roomW').value=C.display(scene.room.w);$('roomH').value=C.display(scene.room.h);render();}
function render(){const issues=C.inspect(scene);renderList(issues);renderEditor();renderPlan(issues);renderIssues(issues);renderComparison();renderGap();renderMeasurements();renderReport();}
function refreshVisual(){const issues=C.inspect(scene);renderPlan(issues);renderIssues(issues);renderList(issues);renderGap();}
function pick(id,{focus=false}={}){selected=id;render();if(focus)$('plan').focus();}
function labelInput(title,value,id,mode='decimal'){
 const l=E('label','',title),i=E('input');i.id=id;i.inputMode=mode;i.value=value;l.append(i);return l;
}
function selectInput(title,values,value,id){
 const l=E('label','',title),s=E('select');s.id=id;for(const [v,t] of values){const o=E('option','',t);o.value=v;s.append(o);}s.value=String(value);l.append(s);return l;
}
function renderList(issues){
 const issueIds=new Set(issues.flatMap(x=>x.ids));
 for(const [kind,entries,target] of [['door',scene.doors,$('doorList')],['obstacle',scene.obstacles,$('obstacleList')],['item',scene.items,$('itemList')]]){
  target.replaceChildren();if(!entries.length)target.append(E('p','empty',kind==='door'?'暂无门口，添加净空矩形可检查占用。':kind==='obstacle'?'添加立柱、暖气等不可摆放区域。':'暂无家具，点击 ＋ 开始试放。'));
  for(const i of entries){
   const b=button('',()=>pick(i.id),'list-row'+(selected===i.id?' active':'')+(issueIds.has(i.id)?' bad':''));
   b.dataset.objectId=i.id;b.setAttribute('aria-pressed',String(selected===i.id));b.append(E('i','dot '+(kind==='door'?'door':kind==='obstacle'?'obstacle':i.color)),E('strong','',i.name),E('span','',kind==='door'?C.display(i.width)+' cm':kind==='obstacle'?C.display(i.w)+'×'+C.display(i.h):((i.kind==='existing'?'已有 ':'候选 ')+C.display(C.physical(i).w)+'×'+C.display(C.physical(i).h))));target.append(b);
  }
 }
}
function renderEditor(){
 const root=$('editor'),i=nameOf(selected);root.replaceChildren();const isItem=scene.items.some(x=>x.id===selected),isObstacle=scene.obstacles.some(x=>x.id===selected);$('rotate').disabled=!isItem;$('copyCandidate').disabled=!isItem;$('remove').disabled=!i;
 if(!i){root.append(E('p','empty','选择平面图或清单中的家具/门口，编辑尺寸和位置。'));return;}
 const name=labelInput('名称',i.name,'editName','text');name.querySelector('input').maxLength=60;root.append(name);
 const pair=(...nodes)=>{const el=E('div','fields');el.append(...nodes);root.append(el);};
 if(isItem){
  pair(labelInput('原始宽 cm',C.display(i.w),'editW'),labelInput('原始深 cm',C.display(i.h),'editH'));
  pair(labelInput('左上 x cm',C.display(i.x),'editX'),labelInput('左上 y cm',C.display(i.y),'editY'));
  pair(labelInput('四周测量余量 cm',C.display(i.margin),'editMargin'),selectInput('方向',[['0','0°'],['90','90°']],i.rot,'editRot'));
  root.append(selectInput('家具角色',[['existing','已有家具'],['candidate','候选家具']],i.kind,'editKind'));
  root.append(selectInput('颜色',C.colors.map(x=>[x,({sage:'鼠尾草绿',blue:'烟蓝',gold:'金黄',rose:'浅玫瑰',slate:'石灰',lime:'青绿'})[x]]),i.color,'editColor'));
  root.append(E('p','hint','实体 '+C.display(C.physical(i).w)+' × '+C.display(C.physical(i).h)+' cm；余量四周分别增加，不改变实体。'));
 }else if(isObstacle){
  pair(labelInput('障碍宽 cm',C.display(i.w),'editW'),labelInput('障碍深 cm',C.display(i.h),'editH'));
  pair(labelInput('左上 x cm',C.display(i.x),'editX'),labelInput('左上 y cm',C.display(i.y),'editY'));
  root.append(selectInput('类型',[['pillar','立柱'],['radiator','暖气/设备'],['fixed','其他不可用区域']],i.kind,'editObstacleKind'));root.append(E('p','hint','固定障碍只能通过此处尺寸坐标修改，平面图中不可拖动或旋转。'));
 }else{
  root.append(selectInput('所在墙面',[['top','上（左起）'],['bottom','下（左起）'],['left','左（上起）'],['right','右（上起）']],i.wall,'editWall'));
  pair(labelInput('距墙起点 cm',C.display(i.offset),'editOffset'),labelInput('门口宽 cm',C.display(i.width),'editWidth'));
  root.append(labelInput('向内保留净空 cm',C.display(i.depth),'editDepth'));root.append(E('p','hint','净空矩形由你指定，不等于门扇开启范围。'));
 }
 const save=button('应用修改',()=>{try{
  const next=C.clone(scene),target=(isItem?next.items:isObstacle?next.obstacles:next.doors).find(x=>x.id===selected);
  target.name=$('editName').value;
  if(isItem){Object.assign(target,{w:C.cm($('editW').value),h:C.cm($('editH').value),x:C.cm($('editX').value,{position:true}),y:C.cm($('editY').value,{position:true}),margin:C.cm($('editMargin').value,{zero:true,max:5000}),rot:Number($('editRot').value),color:$('editColor').value,kind:$('editKind').value});}
  else if(isObstacle)Object.assign(target,{w:C.cm($('editW').value),h:C.cm($('editH').value),x:C.cm($('editX').value,{zero:true}),y:C.cm($('editY').value,{zero:true}),kind:$('editObstacleKind').value});
  else Object.assign(target,{wall:$('editWall').value,offset:C.cm($('editOffset').value,{zero:true}),width:C.cm($('editWidth').value),depth:C.cm($('editDepth').value)});
  if(apply(next))toast('修改已应用。');
 }catch(e){toast(e.message);}},'wide primary');save.id='editApply';root.append(save);
}
function renderPlan(issues){
 const svg=$('plan');svg.replaceChildren();svg.setAttribute('viewBox','0 0 900 640');
 const {w,h}=scene.room,k=Math.min(780/w,520/h),ox=(900-w*k)/2,oy=(640-h*k)/2;coords={k,ox,oy};
 const x=v=>ox+v*k,y=v=>oy+v*k;
 const defs=S('defs'),grid=S('pattern',{id:'grid',width:Math.max(100*k,2),height:Math.max(100*k,2),patternUnits:'userSpaceOnUse',x:ox,y:oy});
 grid.append(S('path',{d:'M '+Math.max(100*k,2)+' 0 H 0 V '+Math.max(100*k,2),stroke:'#d9e1d4','stroke-width':'.75',fill:'none'}));defs.append(grid);svg.append(defs);
 svg.append(S('rect',{x:0,y:0,width:900,height:640,fill:'#e8ece5'}),S('rect',{x:ox,y:oy,width:w*k,height:h*k,fill:'#f6f7ed',stroke:'#4a6253','stroke-width':3}),S('rect',{x:ox,y:oy,width:w*k,height:h*k,fill:'url(#grid)'}));
 svg.append(S('path',{d:'M '+ox+' '+(oy-13)+' H '+x(w)+' M '+ox+' '+(oy-19)+' v 12 M '+x(w)+' '+(oy-19)+' v 12',stroke:'#6b8070','stroke-width':1.3,fill:'none'}),S('text',{x:ox+w*k/2,y:oy-20,'text-anchor':'middle','font-size':13,fill:'#4d6353'},C.display(w)+' cm'),S('path',{d:'M '+(ox-13)+' '+oy+' V '+y(h)+' M '+(ox-19)+' '+oy+' h 12 M '+(ox-19)+' '+y(h)+' h 12',stroke:'#6b8070','stroke-width':1.3,fill:'none'}),S('text',{x:ox-23,y:oy+h*k/2,transform:'rotate(-90 '+(ox-23)+' '+(oy+h*k/2)+')','text-anchor':'middle','font-size':13,fill:'#4d6353'},C.display(h)+' cm'));
 const hard=new Set(issues.filter(z=>C.isHard(z)).flatMap(z=>z.ids)),soft=new Set(issues.flatMap(z=>z.ids));
 for(const d of scene.doors){
  const r=C.doorRect(d,scene.room),g=S('g',{'data-door':d.id});g.append(S('rect',{x:x(r.x),y:y(r.y),width:r.w*k,height:r.h*k,fill:'#e5cd834b',stroke:hard.has(d.id)?'#b75942':'#b39a54','stroke-width':selected===d.id?3:1.7,'stroke-dasharray':'6 4'}));
  const a=['top','bottom'].includes(d.wall),line=a?{x1:x(d.offset),x2:x(d.offset+d.width),y1:y(d.wall==='top'?0:h),y2:y(d.wall==='top'?0:h)}:{y1:y(d.offset),y2:y(d.offset+d.width),x1:x(d.wall==='left'?0:w),x2:x(d.wall==='left'?0:w)};
  g.append(S('line',{...line,stroke:'#c29b45','stroke-width':6}),S('text',{x:x(r.x+r.w/2),y:y(r.y+r.h/2),'font-size':11,fill:'#806c34','text-anchor':'middle'},d.name+' · 净空'));svg.append(g);
 }
 for(const o of scene.obstacles){
  const r=o,g=S('g',{'data-obstacle':o.id});g.append(S('rect',{x:x(r.x),y:y(r.y),width:r.w*k,height:r.h*k,fill:'#7d8884',stroke:hard.has(o.id)?'#a34130':selected===o.id?'#254936':'#4d5d58','stroke-width':selected===o.id?3:1.7}));
  for(let f=0;f<1;f+=.2){const ax=x(r.x+r.w*f),ay=y(r.y+r.h);g.append(S('line',{x1:ax,y1:ay,x2:x(r.x+r.w),y2:y(r.y+r.h*f),stroke:'#b8c2b7','stroke-width':1,'pointer-events':'none'}));}
  if(r.w*k>35&&r.h*k>20)g.append(S('text',{x:x(r.x+r.w/2),y:y(r.y+r.h/2),'text-anchor':'middle','font-size':Math.min(12,r.w*k/(o.name.length+2)),fill:'#24372e'},o.name.slice(0,12)));svg.append(g);
 }
 // Render selected furniture last; overlapping items remain selectable via their list.
 for(const i of [...scene.items].sort((a,b)=>Number(a.id===selected)-Number(b.id===selected))){
  const r=C.physical(i),p=C.padded(r,i.margin),g=S('g',{'data-item':i.id,class:'item-shape','aria-label':i.name,role:'button'});
  if(i.margin)g.append(S('rect',{x:x(p.x),y:y(p.y),width:p.w*k,height:p.h*k,fill:'#8da48a18',stroke:soft.has(i.id)?'#b27b42':'#809682','stroke-width':1.5,'stroke-dasharray':'5 3','pointer-events':'none'}));
  g.append(S('rect',{x:x(r.x),y:y(r.y),width:r.w*k,height:r.h*k,rx:Math.min(6,r.w*k/6,r.h*k/6),fill:palette[i.color],stroke:hard.has(i.id)?'#a34130':selected===i.id?'#264d3a':soft.has(i.id)?'#b27b42':'#607d69','stroke-width':selected===i.id?3:hard.has(i.id)?2.5:1.4,opacity:'.94', 'stroke-dasharray':i.kind==='existing'?'none':'5 2'}));
  if(r.w*k>38&&r.h*k>24){
   const fs=Math.max(8,Math.min(13,r.w*k/(Math.min(i.name.length,12)+2),r.h*k/3));
   g.append(S('text',{x:x(r.x+r.w/2),y:y(r.y+r.h/2)-2,'text-anchor':'middle','font-size':fs,'font-weight':700,fill:'#263e31'},i.name.slice(0,12)));
   if(r.h*k>34)g.append(S('text',{x:x(r.x+r.w/2),y:y(r.y+r.h/2)+fs+2,'text-anchor':'middle','font-size':Math.min(10,fs),fill:'#3d5344'},C.display(r.w)+'×'+C.display(r.h)));
  }
  svg.append(g);
 }
 const m=$('metrics');m.replaceChildren();const area=(w*h/1e6).toFixed(2),itemsArea=(scene.items.reduce((v,i)=>v+i.w*i.h,0)/1e6).toFixed(2);for(const [t,v] of [['房间面积',area+' m²'],['家具实体面积合计',itemsArea+' m²'],['家具 / 门口',scene.items.length+' / '+scene.doors.length]]){const el=E('div','metric');el.append(E('small','',t),E('strong','',v));m.append(el);}
}
function renderIssues(issues){
 const root=$('issues'),hard=issues.filter(z=>C.isHard(z));root.replaceChildren();
 $('issueCount').textContent=String(issues.length);$('status').className='badge'+(hard.length?' bad':issues.length?' warn':'');$('status').textContent=hard.length?hard.length+' 项实体/门口冲突':issues.length?issues.length+' 项余量提醒':'当前无已知冲突';
 if(!issues.length){root.append(E('p','issue good',scene.items.length?'✓ 当前矩形检查未发现相交、出界或净空/余量冲突。':'添加家具后可检查冲突。'));return;}
 for(const issue of issues){const b=button(issue.text,()=>pick(issue.ids.find(id=>scene.items.some(x=>x.id===id))||issue.ids[0]),'issue'+(hard.includes(issue)?'':' warn'));b.style.display='block';b.style.width='100%';b.style.textAlign='left';root.append(b);}
}
$('title').onchange=()=>{const n=C.clone(scene);n.title=$('title').value;apply(n);};
$('roomApply').onclick=()=>{try{const next=C.clone(scene);next.title=$('title').value;next.room={w:C.cm($('roomW').value),h:C.cm($('roomH').value)};if(apply(next))toast('房间尺寸已应用，家具坐标未自动移动。');}catch(e){toast(e.message);}};
$('addItem').onclick=()=>{if(scene.items.length>=C.MAX_ITEMS)return toast('最多 60 件家具');const n=C.clone(scene),i={id:UID(),name:'家具 '+(n.items.length+1),w:Math.min(n.room.w,1000),h:Math.min(n.room.h,600),x:Math.round(n.room.w/4),y:Math.round(n.room.h/4),rot:0,margin:50,color:C.colors[n.items.length%C.colors.length],kind:'candidate'};n.items.push(i);selected=i.id;apply(n);};
$('addDoor').onclick=()=>{if(scene.doors.length>=C.MAX_DOORS)return toast('最多 12 个门口');const n=C.clone(scene),d={id:UID(),name:'门口 '+(n.doors.length+1),wall:'bottom',offset:0,width:Math.min(n.room.w,800),depth:Math.min(n.room.h,900)};n.doors.push(d);selected=d.id;apply(n);};
$('addObstacle').onclick=()=>{if(scene.obstacles.length>=C.MAX_OBSTACLES)return toast('最多 30 个固定障碍');const n=C.clone(scene),o={id:UID(),name:'固定障碍 '+(n.obstacles.length+1),kind:'fixed',w:Math.min(n.room.w,300),h:Math.min(n.room.h,300),x:0,y:0};n.obstacles.push(o);selected=o.id;apply(n);};
$('copyCandidate').onclick=()=>{try{const nextId=UID(),next=C.copyCandidate(scene,selected,nextId);selected=nextId;if(apply(next))toast('已复制为候选家具，位置偏移 10 cm；请继续调整。');}catch(e){toast(e.message);}};
$('rotate').onclick=()=>{const i=scene.items.find(x=>x.id===selected);if(!i)return;i.rot=i.rot===0?90:0;render();};
$('remove').onclick=()=>{if(!nameOf(selected)||!confirm('删除所选「'+nameOf(selected).name+'」？'))return;scene.items=scene.items.filter(i=>i.id!==selected);scene.doors=scene.doors.filter(i=>i.id!==selected);scene.obstacles=scene.obstacles.filter(i=>i.id!==selected);scene.measurements=scene.measurements.filter(x=>x.target!==selected);selected=null;render();};
$('demo').onclick=()=>{if(confirm('用虚构演示替换当前工作场景？已保存场景不变。'))replace(C.demo());};
$('new').onclick=()=>{if(confirm('创建空白房间？当前未保存的编辑将丢失。'))replace(C.blank());};
function svgPoint(e){const svg=$('plan'),pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const p=pt.matrixTransform(svg.getScreenCTM().inverse());return{x:(p.x-coords.ox)/coords.k,y:(p.y-coords.oy)/coords.k};}
const svg=$('plan');
svg.addEventListener('pointerdown',e=>{
 const target=e.target.closest('[data-item]');if(e.button!==0)return;if(!target){const fixed=e.target.closest('[data-obstacle]');if(fixed){e.preventDefault();pick(fixed.getAttribute('data-obstacle'),{focus:true});}return;}const i=scene.items.find(v=>v.id===target.getAttribute('data-item'));if(!i)return;
 e.preventDefault();selected=i.id;const p=svgPoint(e);drag={id:i.id,px:p.x,py:p.y,x:i.x,y:i.y,pointer:e.pointerId};svg.setPointerCapture(e.pointerId);svg.focus();render();
});
svg.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.pointer)return;const i=scene.items.find(v=>v.id===drag.id);if(!i)return;let p=svgPoint(e),step=$('snap').checked?50:1;i.x=C.snap(drag.x+p.x-drag.px,step);i.y=C.snap(drag.y+p.y-drag.py,step);refreshVisual();});
function endDrag(e){if(!drag||e.pointerId!==drag.pointer)return;drag=null;if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId);render();}
svg.addEventListener('pointerup',endDrag);svg.addEventListener('pointercancel',endDrag);svg.addEventListener('lostpointercapture',e=>{if(drag){drag=null;render();}});
svg.addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;const i=scene.items.find(x=>x.id===selected);if(!i)return;e.preventDefault();const step=e.shiftKey?100:10;i.x=C.snap(i.x+(e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0),1);i.y=C.snap(i.y+(e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0),1);render();});
function readArchive(){const raw=localStorage.getItem(KEY);return raw===null?{schema:C.archiveSchema,records:[]}:C.validateArchive(JSON.parse(raw));}
function commitArchive(a){const valid=C.validateArchive(a);localStorage.setItem(KEY,JSON.stringify(valid));archive=valid;renderArchive();}
function refreshArchive(){try{archive=readArchive();$('archiveStatus').textContent='本机 '+archive.records.length+' 份独立场景。';}catch(e){archive=null;$('archiveStatus').textContent='本机档案不可读，未覆盖原数据：'+e.message;}renderArchive();}
function renderArchive(){
 $('archiveCount').textContent=archive?String(archive.records.length):'!';$('saveScene').disabled=!archive;$('exportArchive').disabled=!archive||!archive.records.length;$('importArchive').disabled=!archive;$('compareOpen').disabled=!archive||!archive.records.length;populateComparison();
 const root=$('archiveRows');root.replaceChildren();if(!archive||!archive.records.length){root.append(E('p','empty',archive?'暂无保存场景。':'档案读取失败，请保留原数据。'));return;}
 for(const r of [...archive.records].sort((a,b)=>b.savedAt.localeCompare(a.savedAt))){
  const row=E('div','archive-row');row.dataset.archiveId=r.id;const text=E('div');text.append(E('strong','',r.scene.title),E('p','',C.display(r.scene.room.w)+'×'+C.display(r.scene.room.h)+' cm · '+r.scene.items.length+' 件家具 · '+new Date(r.savedAt).toLocaleString('zh-CN')));
  const restore=button('恢复',()=>{if(confirm('恢复「'+r.scene.title+'」并替换当前工作场景？保存快照不变。'))replace(r.scene);});restore.setAttribute('aria-label','恢复 '+r.scene.title);
  const del=button('删除',()=>{if(!confirm('永久删除该档案？当前工作场景不受影响。'))return;try{const latest=readArchive();commitArchive({...latest,records:latest.records.filter(x=>x.id!==r.id)});$('archiveStatus').textContent='已删除档案。';}catch(e){toast(e.message);}});del.setAttribute('aria-label','删除档案 '+r.scene.title);row.append(text,restore,del);root.append(row);
 }
}
$('archiveOpen').onclick=()=>{$('archive').hidden=!$('archive').hidden;if(!$('archive').hidden){refreshArchive();$('archive').scrollIntoView({block:'start'});}};
$('archiveClose').onclick=()=>$('archive').hidden=true;
$('saveScene').onclick=()=>{try{const a=readArchive();commitArchive({...a,records:[...a.records,{id:UID(),savedAt:new Date().toISOString(),scene:C.clone(scene)}]});$('archiveStatus').textContent='保存成功，后续编辑不会覆盖该快照。';}catch(e){toast('保存失败：'+e.message);}};
$('exportArchive').onclick=()=>{try{const a=readArchive();if(!confirm('导出全部档案为未加密 JSON？请妥善保管。'))return;const url=URL.createObjectURL(new Blob([JSON.stringify(a,null,2)],{type:'application/json'})),aTag=E('a');aTag.href=url;aTag.download='fit-layout-scenes.json';aTag.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}catch(e){toast('导出失败：'+e.message);}};
$('importArchive').onclick=()=>$('file').click();$('file').onchange=async()=>{const f=$('file').files[0];$('file').value='';if(!f)return;try{if(f.size>2*1024*1024)throw Error('档案超过 2 MiB');const incoming=C.validateArchive(JSON.parse(await f.text()));if(!confirm('合并 '+incoming.records.length+' 份档案？冲突编号不会覆盖现有记录。'))return;const m=C.mergeArchive(readArchive(),incoming);commitArchive(m.archive);$('archiveStatus').textContent='新增 '+m.added+' · 相同跳过 '+m.duplicate+' · 冲突跳过 '+m.conflict;}catch(e){toast('导入失败：'+e.message);}};
function populateComparison(){
 const a=$('compareA'),b=$('compareB'),options=[['current','当前工作场景'],...(archive?.records||[]).map(r=>['record:'+r.id,r.scene.title+' · '+new Date(r.savedAt).toLocaleString('zh-CN')])];
 for(const [el,index] of [[a,0],[b,1]]){const prior=el.value;el.replaceChildren();for(const [val,txt] of options){const o=E('option','',txt);o.value=val;el.append(o);}el.value=options.some(([v])=>v===prior)?prior:options[Math.min(index,options.length-1)][0];}
 if(a.value===b.value&&options.length>1)b.value=options.find(([v])=>v!==a.value)[0];
 renderComparison();
}
function comparisonScene(key){return key==='current'?scene:archive?.records.find(r=>'record:'+r.id===key)?.scene;}
const areaText=mm2=>(mm2/1e6).toFixed(2)+' m²';
function thumbnail(s,stats,scale){
 const svg=S('svg',{viewBox:'0 0 320 220','aria-label':'方案 '+s.title+' 缩略平面图',role:'img'}),ox=(320-s.room.w*scale)/2,oy=(220-s.room.h*scale)/2;
 const rect=(r,attrs)=>S('rect',{x:ox+r.x*scale,y:oy+r.y*scale,width:r.w*scale,height:r.h*scale,...attrs});
 svg.append(rect({x:0,y:0,w:s.room.w,h:s.room.h},{fill:'#f7f8ef',stroke:'#54715c','stroke-width':2}));
 const hard=new Set(stats.issues.filter(C.isHard).flatMap(z=>z.ids)),soft=new Set(stats.issues.flatMap(z=>z.ids));
 for(const d of s.doors)svg.append(rect(C.doorRect(d,s.room),{fill:'#e9d59766',stroke:hard.has(d.id)?'#aa4131':'#ae934c','stroke-dasharray':'4 3','stroke-width':1.3}));
 for(const o of s.obstacles){svg.append(rect(o,{fill:'#788681',stroke:hard.has(o.id)?'#aa4131':'#4d5d58','stroke-width':1.4}));if(o.w*scale>24&&o.h*scale>14)svg.append(S('text',{x:ox+(o.x+o.w/2)*scale,y:oy+(o.y+o.h/2)*scale+2,'font-size':6,'text-anchor':'middle',fill:'#263e31'},o.name.slice(0,5)));}
 for(const i of s.items){const r=C.physical(i);if(i.margin)svg.append(rect(C.padded(r,i.margin),{fill:'none',stroke:soft.has(i.id)?'#b27b42':'#9ba99b','stroke-dasharray':'3 2','stroke-width':1}));svg.append(rect(r,{fill:palette[i.color],stroke:hard.has(i.id)?'#aa4131':'#527461','stroke-width':1.6,'stroke-dasharray':i.kind==='candidate'?'3 1':'none'}));if(r.w*scale>24&&r.h*scale>14)svg.append(S('text',{x:ox+(r.x+r.w/2)*scale,y:oy+(r.y+r.h/2)*scale+3,'font-size':Math.min(8,r.w*scale/(Math.min(i.name.length,8)+1)),'text-anchor':'middle',fill:'#263e31'},i.name.slice(0,8)));}
 return svg;
}
function renderComparison(){
 const root=$('compareResults');if($('comparePanel').hidden)return;root.replaceChildren();
 const a=comparisonScene($('compareA').value),b=comparisonScene($('compareB').value);
 if(!a||!b||$('compareA').value===$('compareB').value){root.append(E('p','empty','请选择两个不同场景进行对比。'));return;}
 const scale=Math.min(290/Math.max(a.room.w,b.room.w),190/Math.max(a.room.h,b.room.h));
 for(const [index,s] of [a,b].entries()){
  const stats=C.sceneStats(s),card=E('article','comparison-card');card.append(E('h4','',(index?'B · ':'A · ')+s.title),thumbnail(s,stats,scale));const data=E('dl','comparison-stats');
  for(const [k,v] of [['房间宽×深',C.display(stats.roomW)+' × '+C.display(stats.roomH)+' cm'],['房间面积',areaText(stats.roomArea)],['已有家具',stats.existingCount+' 件 · '+areaText(stats.existingArea)],['候选家具',stats.candidateCount+' 件 · '+areaText(stats.candidateArea)],['固定障碍',stats.obstacleCount+' 件 · '+areaText(stats.obstacleArea)],['实体/净空冲突数',String(stats.hardCount)],['仅余量提醒数',String(stats.marginCount)],['门口实体占用',stats.doorBlocked+' / '+stats.doorCount],['仅余量影响门口',stats.doorMarginOnly+' / '+stats.doorCount]]){data.append(E('dt','',k),E('dd','',v));}
  card.append(data);const list=E('ul','comparison-issues');for(const issue of stats.issues.slice(0,8))list.append(E('li',C.isHard(issue)?'hard':'soft',issue.text));if(stats.issues.length>8)list.append(E('li','','另有 '+(stats.issues.length-8)+' 项提醒'));if(!stats.issues.length)list.append(E('li','','当前无已知矩形冲突。'));card.append(list);root.append(card);
 }
}
$('compareOpen').onclick=()=>{$('comparePanel').hidden=false;populateComparison();$('comparePanel').scrollIntoView({block:'start'});};
$('compareClose').onclick=()=>$('comparePanel').hidden=true;
$('compareA').onchange=$('compareB').onchange=renderComparison;
const wallOption='@walls';
function populateGap(){
 const a=$('gapA'),b=$('gapB'),opts=[...scene.items.map(i=>[i.id,i.name+' · 家具']),...scene.obstacles.map(o=>[o.id,o.name+' · 障碍']),...scene.doors.map(d=>[d.id,d.name+' · 净空矩形'])];
 for(const [el,items] of [[a,opts],[b,[[wallOption,'房间四边'],...opts]]]){const prior=el.value;el.replaceChildren();for(const [v,t] of items){const o=E('option','',t);o.value=v;el.append(o);}el.value=items.some(([v])=>v===prior)?prior:(el===a&&opts.some(([v])=>v===selected)?selected:items[0]?.[0]||'');}
}
function renderGap(){
 populateGap();const out=$('gapResult');out.replaceChildren();let a=$('gapA').value,b=$('gapB').value;
 if(!a){out.append(E('p','empty','请先添加一个家具、障碍或门净空矩形。'));return;}
 try{const r=C.geometry(scene,a),metric=(label,value)=>{const d=E('div','gap-line');d.append(E('span','',label),E('strong','',value));out.append(d);};
  if(b===wallOption){const f=C.wallGaps(r,scene.room);for(const [key,txt] of [['left','离左墙'],['right','离右墙'],['top','离上墙'],['bottom','离下墙']])metric(txt,C.display(f[key])+' cm'+(f[key]<0?' · 越界':''));}
  else if(a===b)out.append(E('p','empty','请选择两个不同对象。'));
  else{const f=C.rectGap(r,C.geometry(scene,b));metric('水平边缘间隔',C.display(f.dx)+' cm');metric('垂直边缘间隔',C.display(f.dy)+' cm');
   if(f.relation==='overlap'){metric('关系','两矩形相交');metric('重叠范围',C.display(f.overlapX)+' × '+C.display(f.overlapY)+' cm');}
   else if(f.relation==='touch')metric('关系','矩形接触（0 cm）');
   else metric('最近边缘距离',(f.approximate?'约 ':'')+(f.approximate?(f.distance/10).toFixed(2):C.display(f.distance))+' cm');}
 }catch(e){out.append(E('p','empty',e.message));}
}
$('gapA').onchange=$('gapB').onchange=renderGap;
const statuses={pending:'待现场复核',expired:'尺寸改动后待复核',checked:'已手工核实'};
function renderMeasurements(){
 const list=C.measureList(scene),ok=list.filter(x=>x.status==='checked').length,expired=list.filter(x=>x.status==='expired').length;
 $('measureCount').textContent=ok+'/'+list.length;$('measureStatus').textContent='当前 '+ok+' / '+list.length+' 项已手工核实 · '+expired+' 项已过期。';
 if($('measurementPanel').hidden)return;const root=$('measureRows');root.replaceChildren();
 for(const r of list){const row=E('div','measure-row');row.dataset.measureTarget=r.target;const text=E('div','measure-desc');text.append(E('strong','',r.name+' · '+r.kind),E('small','',r.detail));
  if(r.checkedAt)text.append(E('small','', (r.status==='expired'?'上次记录：':'复核时间：')+new Date(r.checkedAt).toLocaleString('zh-CN')));
  const status=E('span','badge'+(r.status==='expired'?' warn':r.status==='pending'?' pending':''),statuses[r.status]);
  const mark=button(r.status==='checked'?'重新标记':'标记已核实',()=>{if(!confirm('确认你已亲自核对「'+r.name+'」的 '+r.detail+'？仅保存这一次人工记录，不是安全审核。'))return;scene=C.markMeasurement(scene,r.target,new Date().toISOString());render();toast('已记录这一次人工复核。');});mark.setAttribute('aria-label','标记已核实 '+r.name);
  row.append(text,status,mark);if(r.checkedAt){const clear=button('取消标记',()=>{if(!confirm('取消该项手工复核记录？'))return;scene.measurements=scene.measurements.filter(m=>m.target!==r.target);render();});clear.setAttribute('aria-label','取消标记 '+r.name);row.append(clear);}root.append(row);
 }
}
$('measurementOpen').onclick=()=>{$('measurementPanel').hidden=false;renderMeasurements();$('measurementPanel').scrollIntoView({block:'start'});};
$('measurementClose').onclick=()=>$('measurementPanel').hidden=true;
function reportOptions(){return{includeNames:$('reportNames').checked,includeTimes:$('reportTimes').checked};}
function renderReport(){
 if($('reportPanel').hidden)return;const ops=reportOptions(),s=C.reportScene(scene,ops.includeNames),stats=C.sceneStats(s),root=$('reportPreview');root.replaceChildren();
 const title=E('div','report-title');title.append(E('p','eyebrow','FIT LAYOUT STUDIO · 二维规划报告'),E('h2','',s.title),E('p','',C.display(s.room.w)+' × '+C.display(s.room.h)+' cm · '+stats.hardCount+' 项实体/净空冲突 · '+stats.marginCount+' 项余量提醒'));root.append(title);
 const summary=E('div','report-top');const plot=E('div','report-plan');plot.append(thumbnail(s,stats,Math.min(290/s.room.w,190/s.room.h)),E('p','hint','图为相对比例示意，打印物理比例未校准。'));const problems=E('div','report-problems');problems.append(E('h3','','静态冲突及余量'));
 if(!stats.issues.length)problems.append(E('p','', '当前矩形检查无已知冲突，不代表安全。'));
 else for(const issue of stats.issues)problems.append(E('p',C.isHard(issue)?'hard':'soft',issue.text));summary.append(plot,problems);root.append(summary);
 const table=E('table','report-table');const thead=E('thead'),tr=E('tr');for(const v of ['对象 / 类型','实测字段 / 布局','人工复核状态'])tr.append(E('th','',v));thead.append(tr);table.append(thead);const tbody=E('tbody');
 for(const r of C.measureList(s)){const row=E('tr'),i=s.items.find(x=>x.id===r.target),details=r.detail+(i?' · 放置 x '+C.display(i.x)+' / y '+C.display(i.y)+' cm · '+i.rot+'° · 余量 '+C.display(i.margin)+' cm':'');row.append(E('td','',r.name+' · '+r.kind+(i?' / '+(i.kind==='existing'?'已有':'候选'):'')),E('td','',details),E('td','',statuses[r.status]+(ops.includeTimes&&r.checkedAt?' · '+r.checkedAt:'')));tbody.append(row);}table.append(tbody);root.append(table);
 root.append(E('p','report-caution','仅为二维矩形规划与用户现场测量清单，不证明搬运、转角、安装安全、建筑合规或实际打印比例。真实布局与尺寸也可能敏感，审阅后自行分享。'));
}
$('reportOpen').onclick=()=>{$('reportNames').checked=false;$('reportTimes').checked=false;$('reportPanel').hidden=false;renderReport();$('reportPanel').scrollIntoView({block:'start'});};
$('reportClose').onclick=()=>$('reportPanel').hidden=true;
$('reportNames').onchange=$('reportTimes').onchange=renderReport;
$('reportDownload').onclick=()=>{const t=C.reportText(scene,reportOptions()),url=URL.createObjectURL(new Blob([t],{type:'text/plain;charset=utf-8'})),a=E('a');a.href=url;a.download='fit-layout-report.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);};
$('reportPrint').onclick=()=>{renderReport();document.body.classList.add('printing-report');try{window.print();}finally{document.body.classList.remove('printing-report');}};
window.addEventListener('afterprint',()=>document.body.classList.remove('printing-report'));
window.addEventListener('storage',e=>{if(e.key===KEY)refreshArchive();});
sync();refreshArchive();
})();
