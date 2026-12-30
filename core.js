(function(root){
'use strict';
const LIMIT=30000, MAX_ITEMS=60, MAX_DOORS=12, MAX_OBSTACLES=30, MAX_SCENES=40;
const id=v=>{if(typeof v!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(v)||Object.hasOwn(Object.prototype,v))throw Error('编号无效');return v;};
const label=(v,n=60)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>n||/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(v))throw Error('名称无效');return v.trim();};
const int=(v,min,max)=>{if(!Number.isSafeInteger(v)||v<min||v>max)throw Error('尺寸或位置超出范围');return v;};
const colors=['sage','blue','gold','rose','slate','lime'];
function cm(value,{position=false,zero=false,max=LIMIT}={}){
 const s=String(value??'').trim().normalize('NFKC');
 if(!/^-?\d+(?:\.\d)?$/.test(s))throw Error('请输入厘米，最多 1 位小数（精确到毫米）');
 const sign=s.startsWith('-')?-1:1,[whole,fraction='0']=s.replace('-','').split('.');
 return int(sign*(Number(whole)*10+Number(fraction)),position?-LIMIT:zero?0:1,max);
}
const display=mm=>String(mm/10);
function validate(raw){
 if(!raw||typeof raw!=='object'||!raw.room||!Array.isArray(raw.items)||!Array.isArray(raw.doors)||raw.items.length>MAX_ITEMS||raw.doors.length>MAX_DOORS)throw Error('场景结构无效');
 const room={w:int(raw.room.w,500,LIMIT),h:int(raw.room.h,500,LIMIT)};
 const title=label(raw.title),ids=new Set();
 const rawObstacles=raw.obstacles===undefined?[]:raw.obstacles;if(!Array.isArray(rawObstacles)||rawObstacles.length>MAX_OBSTACLES)throw Error('固定障碍结构或数量无效');
 const unique=x=>{const v=id(x);if(ids.has(v))throw Error('编号重复');ids.add(v);return v;};
 const items=raw.items.map(x=>{
  if(!x||!colors.includes(x.color)||![0,90].includes(x.rot)||x.kind!==undefined&&!['existing','candidate'].includes(x.kind))throw Error('家具格式无效');
  return{id:unique(x.id),name:label(x.name),w:int(x.w,10,LIMIT),h:int(x.h,10,LIMIT),x:int(x.x,-LIMIT,LIMIT),y:int(x.y,-LIMIT,LIMIT),rot:x.rot,margin:int(x.margin,0,5000),color:x.color,kind:x.kind??'candidate'};
 });
 const doors=raw.doors.map(d=>{
  if(!d||!['top','right','bottom','left'].includes(d.wall))throw Error('门口格式无效');
  const q={id:unique(d.id),name:label(d.name),wall:d.wall,offset:int(d.offset,0,LIMIT),width:int(d.width,10,LIMIT),depth:int(d.depth,10,LIMIT)};
  const edge=['top','bottom'].includes(q.wall)?room.w:room.h;
  const cross=['top','bottom'].includes(q.wall)?room.h:room.w;
  if(q.offset+q.width>edge||q.depth>cross)throw Error('门口净空超出对应墙或房间，请修改尺寸');
  return q;
 });
 const obstacles=rawObstacles.map(o=>{
  if(!o||!['pillar','radiator','fixed'].includes(o.kind))throw Error('固定障碍格式无效');
  const q={id:unique(o.id),name:label(o.name),x:int(o.x,0,LIMIT),y:int(o.y,0,LIMIT),w:int(o.w,10,LIMIT),h:int(o.h,10,LIMIT),kind:o.kind};
  if(q.x+q.w>room.w||q.y+q.h>room.h)throw Error('固定障碍必须完整位于房间内');
  return q;
 });
 const scene={title,room,items,doors,obstacles};scene.measurements=validateMeasurements(raw.measurements,scene);return scene;
}
const physical=i=>({x:i.x,y:i.y,w:i.rot===90?i.h:i.w,h:i.rot===90?i.w:i.h});
const padded=(r,m)=>({x:r.x-m,y:r.y-m,w:r.w+2*m,h:r.h+2*m});
const overlap=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
const outside=(r,room)=>r.x<0||r.y<0||r.x+r.w>room.w||r.y+r.h>room.h;
function doorRect(d,room){
 switch(d.wall){
  case'top':return{x:d.offset,y:0,w:d.width,h:d.depth};
  case'bottom':return{x:d.offset,y:room.h-d.depth,w:d.width,h:d.depth};
  case'left':return{x:0,y:d.offset,w:d.depth,h:d.width};
  case'right':return{x:room.w-d.depth,y:d.offset,w:d.depth,h:d.width};
  default:throw Error('无效墙面');
 }
}
function inspect(raw){
 const s=validate(raw),issues=[];
 const add=(kind,ids,text)=>issues.push({kind,ids,text});
 const furniture=s.items.map(i=>({i,r:physical(i),m:padded(physical(i),i.margin)}));
 for(const {i,r,m} of furniture){
  if(outside(r,s.room))add('outside',[i.id],i.name+' 实体超出房间');
  else if(outside(m,s.room))add('margin-wall',[i.id],i.name+' 测量余量超出房间');
  for(const o of s.obstacles){
   if(overlap(r,o))add('obstacle',[i.id,o.id],i.name+' 与固定障碍 '+o.name+' 实体相交');
   else if(overlap(m,o))add('margin-obstacle',[i.id,o.id],i.name+' 余量侵入固定障碍 '+o.name);
  }
  for(const d of s.doors){
   const dr=doorRect(d,s.room);
   if(overlap(r,dr))add('door',[i.id,d.id],i.name+' 占用 '+d.name+' 净空区');
   else if(overlap(m,dr))add('margin-door',[i.id,d.id],i.name+' 余量侵入 '+d.name+' 净空区');
  }
 }
 for(let a=0;a<furniture.length;a++)for(let b=a+1;b<furniture.length;b++){
  const f=furniture[a],g=furniture[b];
  if(overlap(f.r,g.r))add('collision',[f.i.id,g.i.id],f.i.name+' 与 '+g.i.name+' 实体相交');
  else if(overlap(f.m,g.m))add('margin-items',[f.i.id,g.i.id],f.i.name+' 与 '+g.i.name+' 的测量余量重叠');
 }
 for(const o of s.obstacles)for(const d of s.doors)if(overlap(o,doorRect(d,s.room)))add('obstacle-door',[o.id,d.id],o.name+' 固定障碍占用 '+d.name+' 净空区');
 for(let a=0;a<s.obstacles.length;a++)for(let b=a+1;b<s.obstacles.length;b++)if(overlap(s.obstacles[a],s.obstacles[b]))add('obstacles-overlap',[s.obstacles[a].id,s.obstacles[b].id],s.obstacles[a].name+' 与 '+s.obstacles[b].name+' 固定障碍相交，请核实测量');
 return issues;
}
const clone=s=>validate(s);
const archiveSchema='fit-layout-studio/3';
const isHard=issue=>!issue.kind.startsWith('margin-');
function sceneStats(raw){
 const s=validate(raw),issues=inspect(s),hard=issues.filter(isHard),soft=issues.filter(x=>!isHard(x));
 const doorIds=new Set(s.doors.map(d=>d.id)),hardDoors=new Set(hard.flatMap(x=>x.ids).filter(id=>doorIds.has(id))),marginDoors=new Set(soft.flatMap(x=>x.ids).filter(id=>doorIds.has(id)&&!hardDoors.has(id)));
 const area=rows=>rows.reduce((n,row)=>n+row.w*row.h,0);
 const existing=s.items.filter(i=>i.kind==='existing'),candidate=s.items.filter(i=>i.kind==='candidate');
 return {roomW:s.room.w,roomH:s.room.h,roomArea:s.room.w*s.room.h,existingCount:existing.length,candidateCount:candidate.length,existingArea:area(existing),candidateArea:area(candidate),obstacleArea:area(s.obstacles),obstacleCount:s.obstacles.length,hardCount:hard.length,marginCount:soft.length,doorCount:s.doors.length,doorBlocked:hardDoors.size,doorMarginOnly:marginDoors.size,issues};
}
function copyCandidate(raw,sourceId,newId){
 const s=validate(raw),i=s.items.find(v=>v.id===sourceId);if(!i||s.items.length>=MAX_ITEMS)throw Error('选择家具或检查数量限制');
 const copy={...i,id:id(newId),kind:'candidate',name:i.name.slice(0,55)+' · 副本',x:snap(i.x+100,1),y:snap(i.y+100,1)};
 return validate({...s,items:[...s.items,copy]});
}
const roomTarget='@room';
function measurementTargets(s){
 const t=(target,name,kind,values,detail)=>({target,name,kind,signature:JSON.stringify(values),detail});
 const dim=(w,h)=>display(w)+' × '+display(h)+' cm';
 return [
  t(roomTarget,'房间内净尺寸','房间',[s.room.w,s.room.h],dim(s.room.w,s.room.h)),
  ...s.items.map(i=>t(i.id,i.name,'家具外廓',[i.w,i.h],dim(i.w,i.h)+'（原始宽×深）')),
  ...s.doors.map(d=>t(d.id,d.name,'门口及净空',[d.wall,d.offset,d.width,d.depth],({top:'上',bottom:'下',left:'左',right:'右'})[d.wall]+'墙 · 起点 '+display(d.offset)+' · 宽 '+display(d.width)+' · 深 '+display(d.depth)+' cm')),
  ...s.obstacles.map(o=>t(o.id,o.name,'固定障碍',[o.x,o.y,o.w,o.h],'x '+display(o.x)+' · y '+display(o.y)+' · '+dim(o.w,o.h)))
 ];
}
const validTime=value=>typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
function validateMeasurements(value,s){
 if(value===undefined)return [];
 if(!Array.isArray(value)||value.length>1+MAX_ITEMS+MAX_DOORS+MAX_OBSTACLES)throw Error('测量复核记录格式无效');
 const targets=new Map(measurementTargets(s).map(t=>[t.target,t])),seen=new Set();
 return value.map(r=>{
  if(!r||!targets.has(r.target)||seen.has(r.target)||typeof r.signature!=='string'||r.signature.length>200||!validTime(r.checkedAt)||typeof r.expired!=='boolean')throw Error('测量复核记录无效');
  seen.add(r.target);return{target:r.target,signature:r.signature,checkedAt:r.checkedAt,expired:r.expired||r.signature!==targets.get(r.target).signature};
 });
}
function measureList(raw){
 const s=validate(raw),marks=new Map(s.measurements.map(x=>[x.target,x]));return measurementTargets(s).map(t=>{const m=marks.get(t.target);return{...t,status:!m?'pending':m.expired?'expired':'checked',checkedAt:m?.checkedAt||null};});
}
function markMeasurement(raw,target,checkedAt){
 const s=validate(raw),t=measurementTargets(s).find(x=>x.target===target);if(!t||!validTime(checkedAt))throw Error('复核对象或时间无效');
 s.measurements=s.measurements.filter(x=>x.target!==target);s.measurements.push({target,signature:t.signature,checkedAt,expired:false});return validate(s);
}
function geometry(raw,target){
 const s=validate(raw);const i=s.items.find(x=>x.id===target),o=s.obstacles.find(x=>x.id===target),d=s.doors.find(x=>x.id===target);
 if(i)return physical(i);if(o)return {x:o.x,y:o.y,w:o.w,h:o.h};if(d)return doorRect(d,s.room);throw Error('请选择有效的测距对象');
}
function rectGap(a,b){
 const ix=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x),iy=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
 const dx=Math.max(0,-ix),dy=Math.max(0,-iy),relation=ix>0&&iy>0?'overlap':ix>=0&&iy>=0?'touch':'separate';
 return {dx,dy,overlapX:Math.max(0,ix),overlapY:Math.max(0,iy),relation,distance:Math.hypot(dx,dy),approximate:dx>0&&dy>0};
}
function wallGaps(rect,room){return{left:rect.x,right:room.w-rect.x-rect.w,top:rect.y,bottom:room.h-rect.y-rect.h};}
function reportScene(raw,includeNames=false){
 const s=validate(raw);if(includeNames)return s;s.title='尺寸规划报告';
 s.items.forEach((x,i)=>x.name='家具 '+(i+1));s.doors.forEach((x,i)=>x.name='门口 '+(i+1));s.obstacles.forEach((x,i)=>x.name='固定障碍 '+(i+1));return s;
}
function reportText(raw,{includeNames=false,includeTimes=false}={}){
 const s=reportScene(raw,includeNames),stats=sceneStats(s),list=measureList(s);
 const objRows=s.items.map(i=>{const r=physical(i);return i.name+' · '+(i.kind==='existing'?'已有':'候选')+' · 位置 '+display(r.x)+','+display(r.y)+' cm · 当前外廓 '+display(r.w)+'×'+display(r.h)+' cm · '+i.rot+'° · 余量 '+display(i.margin)+' cm';});
 const status={pending:'待现场复核',expired:'尺寸修改后待重新复核',checked:'用户手工标记已核实'};
 return [s.title,'房间内尺寸 '+display(s.room.w)+' × '+display(s.room.h)+' cm','家具布局：',...objRows,'固定障碍、门口及外廓测量复核：',...list.map(r=>r.name+' · '+r.detail+' · '+status[r.status]+(includeTimes&&r.checkedAt?' · '+r.checkedAt:'')),'静态检查 '+stats.hardCount+' 项实体/净空冲突，'+stats.marginCount+' 项余量提醒',...stats.issues.map(i=>i.text),'仅为二维矩形规划与人工测量清单；不证明可搬入、安全、合规或实际打印比例。请现场复核。','真实尺寸与布局也可能敏感，请审阅后自行分享。'].join('\n');
}
function validateArchive(v){
 if(!v||!['fit-layout-studio/1','fit-layout-studio/2',archiveSchema].includes(v.schema)||!Array.isArray(v.records)||v.records.length>MAX_SCENES)throw Error('档案格式或数量无效');
 const ids=new Set();return{schema:archiveSchema,records:v.records.map(r=>{
  if(!r)throw Error('档案无效');const rid=id(r.id);if(ids.has(rid))throw Error('档案编号重复');ids.add(rid);
  if(typeof r.savedAt!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(r.savedAt)||!Number.isFinite(Date.parse(r.savedAt))||new Date(r.savedAt).toISOString()!==r.savedAt)throw Error('日期无效');
  const legacy=v.schema==='fit-layout-studio/1';if(legacy&&(!r.scene||!Array.isArray(r.scene.items)))throw Error('旧版场景格式无效');
  return{id:rid,savedAt:r.savedAt,scene:validate(legacy?{...r.scene,measurements:[],obstacles:[],items:r.scene.items.map(i=>i?{...i,kind:'candidate'}:i)}:v.schema==='fit-layout-studio/2'?{...r.scene,measurements:[]}:r.scene)};
 })};
}
function mergeArchive(current,incoming){
 const a=validateArchive(current),b=validateArchive(incoming),map=new Map(a.records.map(r=>[r.id,r]));let added=0,duplicate=0,conflict=0;
 for(const r of b.records){const old=map.get(r.id);if(old){if(JSON.stringify(old)===JSON.stringify(r))duplicate++;else conflict++;}else{map.set(r.id,r);added++;}}
 return{archive:validateArchive({schema:archiveSchema,records:[...map.values()]}),added,duplicate,conflict};
}
function demo(){return{title:'周末客厅 · 虚构演示',room:{w:4800,h:3600},doors:[{id:'door1',name:'入口',wall:'bottom',offset:300,width:900,depth:1000},{id:'door2',name:'阳台门',wall:'right',offset:450,width:1000,depth:850}],items:[{id:'sofa',name:'三人沙发',w:2150,h:900,x:600,y:250,rot:0,margin:50,color:'sage',kind:'existing'},{id:'table',name:'茶几',w:1100,h:550,x:1150,y:1400,rot:0,margin:50,color:'gold'},{id:'tv',name:'电视柜',w:1500,h:400,x:1850,y:2900,rot:0,margin:50,color:'blue',kind:'existing'},{id:'shelf',name:'书柜',w:800,h:300,x:4500,y:2050,rot:90,margin:50,color:'rose'}],obstacles:[{id:'pillar',name:'立柱',x:3200,y:100,w:300,h:300,kind:'pillar'}]};}
function blank(){return{title:'新房间',room:{w:4000,h:3000},doors:[],items:[],obstacles:[]};}
const snap=(v,step)=>int(Math.max(-LIMIT,Math.min(LIMIT,Math.round(v/step)*step)),-LIMIT,LIMIT);
root.FitCore={LIMIT,MAX_ITEMS,MAX_DOORS,MAX_OBSTACLES,MAX_SCENES,colors,cm,display,validate,physical,padded,overlap,outside,doorRect,inspect,isHard,sceneStats,copyCandidate,measurementTargets,measureList,markMeasurement,geometry,rectGap,wallGaps,reportScene,reportText,clone,archiveSchema,validateArchive,mergeArchive,demo,blank,snap};
if(typeof module!=='undefined')module.exports=root.FitCore;
})(typeof globalThis!=='undefined'?globalThis:this);
