const test=require('node:test'),assert=require('node:assert/strict'),C=require('./core.js');
const item=(id,x,y,w=1000,h=1000,margin=0,rot=0)=>({id,name:id,x,y,w,h,margin,rot,color:'sage'});
const base=(items=[],doors=[])=>({title:'测试',room:{w:4000,h:3000},items,doors});
const d=(wall,offset=100,width=900,depth=1000)=>({id:'d',name:'门',wall,offset,width,depth});
const kinds=s=>C.inspect(s).map(x=>x.kind);
const archive=(records=[])=>({schema:C.archiveSchema,records});
const record=(id,scene=C.demo())=>({id,savedAt:'2026-12-29T00:00:00.000Z',scene});
test('centimeter to integer millimeter, normalized and exact',()=>{assert.equal(C.cm('１２．３'),123);assert.equal(C.cm('0.1'),1);assert.equal(C.cm('-0.1',{position:true}),-1);assert.equal(C.cm('0',{zero:true}),0);assert.equal(C.display(123), '12.3');});
test('invalid/oversize/nondecimal/nan measurements refused',()=>{for(const s of ['','1e3','NaN','Infinity','1.25','-3','0','3000.1','1,000'])assert.throws(()=>C.cm(s));assert.throws(()=>C.cm('500.1',{max:5000}));});
test('physical 90 degree rotation swaps width and depth only',()=>{assert.deepEqual(C.physical(item('a',234,-30,1200,600,50,90)),{x:234,y:-30,w:600,h:1200});});
test('integer edge touching is not physical overlap',()=>{assert.equal(C.overlap({x:0,y:0,w:100,h:100},{x:100,y:0,w:100,h:100}),false);assert.equal(C.overlap({x:0,y:0,w:100,h:100},{x:99,y:99,w:100,h:100}),true);});
test('exact room edge valid and one millimeter out of bounds',()=>{assert.deepEqual(kinds(base([item('a',3000,2000)])),[]);assert.deepEqual(kinds(base([item('a',3001,2000)])),['outside']);assert.deepEqual(kinds(base([item('a',-1,0)])),['outside']);});
test('solid collision distinct from margin overlap',()=>{assert.deepEqual(kinds(base([item('a',0,0),item('b',999,0)])),['collision']);assert.deepEqual(kinds(base([item('a',100,100,1000,1000,50),item('b',1150,100,1000,1000,50)])),['margin-items']);assert.deepEqual(kinds(base([item('a',100,100,1000,1000,50),item('b',1200,100,1000,1000,50)])),[]);});
test('solid touching with nonzero margin warning, margin near wall',()=>{assert.deepEqual(kinds(base([item('a',0,100,1000,1000,50)])),['margin-wall']);assert.deepEqual(C.padded({x:10,y:20,w:500,h:600},50),{x:-40,y:-30,w:600,h:700});});
test('door rectangles for all wall orientations with exact anchor',()=>{const room={w:4000,h:3000};assert.deepEqual(C.doorRect(d('top'),room),{x:100,y:0,w:900,h:1000});assert.deepEqual(C.doorRect(d('bottom'),room),{x:100,y:2000,w:900,h:1000});assert.deepEqual(C.doorRect(d('left'),room),{x:0,y:100,w:1000,h:900});assert.deepEqual(C.doorRect(d('right'),room),{x:3000,y:100,w:1000,h:900});});
test('door touching not occupied, one millimeter overlap alert',()=>{assert.deepEqual(kinds(base([item('a',100,1000)],[d('top')])),[]);assert.deepEqual(kinds(base([item('a',100,999)],[d('top')])),['door']);});
test('margin door intrusion independently warns',()=>{assert.deepEqual(kinds(base([item('a',150,1030,500,500,50)],[d('top')])),['margin-door']);});
test('rotation can create new physical collision / outside',()=>{const a=item('a',2900,1600,1300,500);assert.deepEqual(kinds(base([a])),['outside']);a.rot=90;assert.deepEqual(kinds(base([a])),[]);a.y=1701;assert.deepEqual(kinds(base([a])),['outside']);});
test('door offset/width/depth must fit the room and wall',()=>{assert.throws(()=>C.validate(base([],[d('right',2500,900,400)])),/净空/);assert.throws(()=>C.validate(base([],[d('bottom',0,1000,3001)])),/净空/);assert.doesNotThrow(()=>C.validate(base([],[d('left',2000,1000,4000)])));});
test('room invalid shrink rejects atomically',()=>{const s=base([],[d('top',3000,1000,500)]);const n=C.clone(s);n.room.w=3500;assert.throws(()=>C.validate(n));assert.equal(s.room.w,4000);});
test('reserved ID, duplicate across objects, invalid orientation/color/NaN rejected',()=>{for(const i of [{...item('a',1,1),id:'__proto__'},{...item('a',1,1),rot:45},{...item('a',1,1),color:'url(x)'},{...item('a',1,1),x:NaN}])assert.throws(()=>C.validate(base([i])));assert.throws(()=>C.validate(base([item('d',0,0)],[d('top')])));});
test('unknown imported keys stripped, control characters refused',()=>{const p=C.demo();p.secrets='discard';p.items[0].password='discard';const clean=C.validate(p);assert.equal(clean.secrets,undefined);assert.equal(clean.items[0].password,undefined);p.items[0].name='a\nb';assert.throws(()=>C.validate(p));});
test('snapshot is independent of working object',()=>{let s=C.demo(),a=C.validateArchive(archive([record('a',s)]));s.items[0].x=1;assert.equal(a.records[0].scene.items[0].x,600);});
test('merge same IDs never overwrite, duplicate skip, new record joins',()=>{let a=archive([record('a'),record('b')]),n=C.demo();n.title='different';let m=C.mergeArchive(a,archive([record('a'),record('b',n),record('c',n)]));assert.deepEqual([m.added,m.duplicate,m.conflict],[1,1,1]);assert.notEqual(m.archive.records[1].scene.title,n.title);assert.equal(a.records.length,2);});
test('malformed archive, time, duplicate snapshot, size and unsafe IDs rejected',()=>{for(const a of [{schema:'bad',records:[]},archive([record('a'),record('a')]),archive([{...record('a'),savedAt:'2026-02-30T00:00:00.000Z'}]),archive([record('__proto__')]),archive(Array.from({length:41},(_,i)=>record('r'+i)))])assert.throws(()=>C.validateArchive(a));});
test('merge capacity limit does not mutate input',()=>{const a=archive(Array.from({length:40},(_,i)=>record('r'+i)));assert.throws(()=>C.mergeArchive(a,archive([record('new')])));assert.equal(a.records.length,40);});
test('randomized overlap matches independent interval intersection and symmetry',()=>{let rng=9;const r=n=>(rng=(rng*1664525+1013904223)>>>0)%n;for(let i=0;i<2000;i++){let a={x:r(4000)-500,y:r(3000)-500,w:1+r(800),h:1+r(800)},b={x:r(4000)-500,y:r(3000)-500,w:1+r(800),h:1+r(800)};let expected=Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x)&&Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y);assert.equal(C.overlap(a,b),expected);assert.equal(C.overlap(a,b),C.overlap(b,a));}});
test('snap uses integer grid and clamps coordinates',()=>{assert.equal(C.snap(123,50),100);assert.equal(C.snap(129,50),150);assert.equal(C.snap(-128,50),-150);assert.equal(C.snap(1e8,50),30000);});
const obstruction=(id,x,y,w=500,h=500,kind='pillar')=>({id,x,y,w,h,kind,name:id});
test('fixed obstacle physical overlap vs margin-only and exact touching',()=>{
 let s=base([item('a',500,500,500,500)]);s.obstacles=[obstruction('post',1000,500)];
 assert.deepEqual(kinds(s),[]);s.items[0].x=501;assert.deepEqual(kinds(s),['obstacle']);
 s.items[0].x=499;s.items[0].margin=2;assert.deepEqual(kinds(s),['margin-obstacle']);
});
test('fixed obstacle must lie inside the room and have valid type, dimensions and unique ID',()=>{
 const s=base();s.obstacles=[obstruction('post',3500,2500)];assert.doesNotThrow(()=>C.validate(s));
 s.obstacles[0].x=3501;assert.throws(()=>C.validate(s),/房间内/);s.obstacles[0].x=-1;assert.throws(()=>C.validate(s));
 s.obstacles[0].x=0;s.obstacles[0].kind='url(x)';assert.throws(()=>C.validate(s));s.obstacles[0].kind='radiator';s.items=[item('post',1,1)];assert.throws(()=>C.validate(s),/编号重复/);
});
test('fixed obstacle occupies door and overlapping fixed geometry is flagged',()=>{
 let s=base([],[d('top')]);s.obstacles=[obstruction('p',100,0),obstruction('q',500,0)];
 assert.deepEqual(kinds(s),['obstacle-door','obstacle-door','obstacles-overlap']);assert.ok(C.inspect(s).every(C.isHard));
});
test('existing/candidate roles preserve collision checking and reject malformed values',()=>{
 let s=base([{...item('a',0,0),kind:'existing'},{...item('b',900,0),kind:'candidate'}]);
 assert.deepEqual(kinds(s),['collision']);assert.equal(C.validate(s).items[0].kind,'existing');s.items[1].kind='unknown';assert.throws(()=>C.validate(s));
});
test('comparison summary counts each blocked door once, separates roles and warning types',()=>{
 let s=base([{...item('a',50,100,100,100),kind:'existing'},item('b',200,200,100,100,50),item('c',1050,100,100,100,100)],[d('top')]);
 s.obstacles=[obstruction('p',500,400,100,100)];const r=C.sceneStats(s);
 assert.equal(r.doorCount,1);assert.equal(r.doorBlocked,1);assert.equal(r.doorMarginOnly,0);
 assert.equal(r.existingCount,1);assert.equal(r.candidateCount,2);assert.equal(r.existingArea,10000);assert.equal(r.candidateArea,20000);assert.equal(r.obstacleArea,10000);assert.equal(r.roomArea,12000000);
 assert.ok(r.hardCount>=2);assert.ok(r.marginCount>=1);assert.equal(r.hardCount+r.marginCount,r.issues.length);
});
test('comparison separate margin-only door count when no physical occupancy',()=>{
 const s=base([item('a',1010,100,200,200,20)],[d('top')]);const r=C.sceneStats(s);assert.equal(r.doorBlocked,0);assert.equal(r.doorMarginOnly,1);assert.equal(r.marginCount,1);
});
test('candidate copy keeps dimensions, orientation, and margin, offsets 10cm and does not mutate source',()=>{
 const s=base([{...item('a',10,20,300,400,5,90),kind:'existing'}]),n=C.copyCandidate(s,'a','b');assert.equal(s.items.length,1);assert.equal(n.items[1].kind,'candidate');assert.deepEqual(C.physical(n.items[1]),{x:110,y:120,w:400,h:300});assert.equal(n.items[1].margin,5);assert.throws(()=>C.copyCandidate(s,'unknown','b'));assert.throws(()=>C.copyCandidate(s,'a','a'));
});
test('v0.1 archive migration defaults candidates, ignores new-only fields and does not overwrite',()=>{
 const old={schema:'fit-layout-studio/1',records:[record('old',C.demo())]},up=C.validateArchive(old);assert.equal(up.schema,'fit-layout-studio/3');assert.deepEqual(up.records[0].scene.obstacles,[]);assert.ok(up.records[0].scene.items.every(x=>x.kind==='candidate'));
 assert.equal(C.mergeArchive(up,old).duplicate,1);assert.equal(old.schema,'fit-layout-studio/1');const v2=archive([record('old',C.demo())]);assert.equal(C.mergeArchive(up,v2).conflict,1);
});
test('v2 snapshot round trip preserves obstacle roles, rejects oversized obstacles and malformed legacy records',()=>{
 const s=C.demo(),snap=C.validateArchive(archive([record('a',s)]));assert.equal(snap.records[0].scene.obstacles[0].id,'pillar');assert.equal(snap.records[0].scene.items[0].kind,'existing');
 s.obstacles=Array.from({length:31},(_,i)=>obstruction('o'+i,0,0));assert.throws(()=>C.validate(s),/数量/);assert.throws(()=>C.validateArchive({schema:'fit-layout-studio/1',records:[{...record('b'),scene:null}]}));
});
const measuredAt='2026-12-29T01:02:03.000Z';
test('edge gap exact along horizontal and vertical axes, diagonal identified approximate',()=>{
 const a={x:0,y:0,w:100,h:200};
 assert.deepEqual(C.rectGap(a,{x:150,y:0,w:10,h:10}),{dx:50,dy:0,overlapX:0,overlapY:10,relation:'separate',distance:50,approximate:false});
 const q=C.rectGap(a,{x:130,y:240,w:10,h:10});assert.equal(q.dx,30);assert.equal(q.dy,40);assert.equal(q.distance,50);assert.equal(q.approximate,true);
 assert.equal(C.rectGap(a,{x:-10,y:-20,w:10,h:20}).relation,'touch');
 assert.equal(C.rectGap(a,{x:99,y:199,w:10,h:10}).overlapX,1);assert.equal(C.rectGap(a,{x:99,y:199,w:10,h:10}).relation,'overlap');
});
test('wall signed distances and rotated geometry keep millimeter precision',()=>{
 const s=base([item('a',1,2,100,200,0,90)]);assert.deepEqual(C.geometry(s,'a'),{x:1,y:2,w:200,h:100});
 assert.deepEqual(C.wallGaps({x:-1,y:2,w:4002,h:3001},s.room),{left:-1,right:-1,top:2,bottom:-3});
 assert.throws(()=>C.geometry(s,'missing'));
});
test('measurement defaults all pending, explicit mark keeps timestamp and invalidates related edit only',()=>{
 let s=C.demo();assert.ok(C.measureList(s).every(r=>r.status==='pending'));s=C.markMeasurement(s,'sofa',measuredAt);s=C.markMeasurement(s,'@room',measuredAt);
 assert.equal(C.measureList(s).find(r=>r.target==='sofa').status,'checked');s.items[0].w+=1;s=C.validate(s);
 assert.equal(C.measureList(s).find(r=>r.target==='sofa').status,'expired');assert.equal(C.measureList(s).find(r=>r.target==='sofa').checkedAt,measuredAt);assert.equal(C.measureList(s).find(r=>r.target==='@room').status,'checked');
 s.items[0].w-=1;s=C.validate(s);assert.equal(C.measureList(s).find(r=>r.target==='sofa').status,'expired');s=C.markMeasurement(s,'sofa',measuredAt);assert.equal(C.measureList(s).find(r=>r.target==='sofa').status,'checked');
});
test('furniture plan position/rotation/allowance do not invalidate measured original size; door and obstacle fields do',()=>{
 let s=C.demo();for(const id of ['sofa','door1','pillar','@room'])s=C.markMeasurement(s,id,measuredAt);
 s.items[0].x+=10;s.items[0].rot=90;s.items[0].margin=0;s.doors[0].offset+=1;s.obstacles[0].x+=1;s.room.h+=1;s=C.validate(s);
 const states=Object.fromEntries(C.measureList(s).map(r=>[r.target,r.status]));assert.equal(states.sofa,'checked');assert.equal(states.door1,'expired');assert.equal(states.pillar,'expired');assert.equal(states['@room'],'expired');
});
test('malformed measurement records, duplicate targets and unknown targets reject; mismatch never current',()=>{
 let s=C.markMeasurement(C.demo(),'sofa',measuredAt);const r=s.measurements[0];for(const bad of [{...r,target:'unknown'},{...r,checkedAt:'broken'},{...r,expired:1},{...r,signature:'x'.repeat(201)}])assert.throws(()=>C.validate({...s,measurements:[bad]}));
 assert.throws(()=>C.validate({...s,measurements:[r,r]}));assert.equal(C.measureList({...s,measurements:[{...r,signature:'[1,2]'}]}).find(x=>x.target==='sofa').status,'expired');
});
test('copy candidate does not inherit measurement history; archives preserve stale state',()=>{
 let s=C.markMeasurement(C.demo(),'sofa',measuredAt);s=C.copyCandidate(s,'sofa','duplicate');assert.equal(C.measureList(s).find(r=>r.target==='duplicate').status,'pending');s.items[0].w+=1;s=C.validate(s);
 const a=C.validateArchive(archive([record('r',s)]));assert.equal(C.measureList(a.records[0].scene).find(r=>r.target==='sofa').status,'expired');
});
test('v0.2 migration retains obstacles/roles but discards new-only measurement history',()=>{
 let s=C.markMeasurement(C.demo(),'sofa',measuredAt);const old={schema:'fit-layout-studio/2',records:[record('old',s)]},a=C.validateArchive(old);
 assert.equal(a.schema,'fit-layout-studio/3');assert.equal(a.records[0].scene.obstacles.length,1);assert.equal(a.records[0].scene.items[0].kind,'existing');assert.ok(C.measureList(a.records[0].scene).every(r=>r.status==='pending'));
});
test('report default redacts names and timestamps but retains geometry, statuses and conflict bounds',()=>{
 const s=C.markMeasurement(C.demo(),'sofa',measuredAt),t=C.reportText(s);
 for(const x of ['周末客厅','三人沙发','书柜','阳台门','立柱',measuredAt])assert.ok(!t.includes(x),x);
 assert.match(t,/家具 1/);assert.match(t,/480 × 360 cm/);assert.match(t,/用户手工标记已核实/);assert.match(t,/不证明/);
 const full=C.reportText(s,{includeNames:true,includeTimes:true});assert.match(full,/三人沙发/);assert.match(full,/2026-12-29T01:02:03\.000Z/);
 assert.equal(s.title,C.demo().title);
});
