import ts from 'typescript';
import { readFileSync,existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve,dirname } from 'node:path';
import assert from 'node:assert/strict';

const require=createRequire(import.meta.url),cache=new Map();
function load(path){path=resolve(path); if(cache.has(path)) return cache.get(path).exports; const compiled={exports:{}}; cache.set(path,compiled); const source=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText; function local(name){if(name.startsWith('@/')||name.startsWith('.')){const base=name.startsWith('@/')?resolve(name.slice(2)):resolve(dirname(path),name);return load(existsSync(base+'.ts')?base+'.ts':resolve(base,'index.ts'));}return require(name);} new Function('require','module','exports',source)(local,compiled,compiled.exports);return compiled.exports;}
process.env.TURSO_DATABASE_URL='file::memory:';
const {database}=load('db/index.ts'); const db=database(); const client=db.$client;
try{
 const journal=JSON.parse(readFileSync('db/migrations/meta/_journal.json','utf8')); for(const migration of journal.entries){const sql=readFileSync('db/migrations/'+migration.tag+'.sql','utf8');for(const statement of sql.split('--> statement-breakpoint')) if(statement.trim()) await client.execute(statement);}
 const s=load('db/schema.ts'),{generatePlanning}=load('services/planning.ts'),{today,addDays}=load('lib/dates.ts'); const now=new Date().toISOString(),date=today('Africa/Johannesburg');
 await db.insert(s.houses).values({id:'home',name:'Test',timezone:'Africa/Johannesburg'});
 await db.insert(s.configs).values({id:'config',startDate:date,generationDays:3,mode:'FIXED',active:false});
 await assert.rejects(()=>generatePlanning(true),/membre actif/); assert.equal((await db.select().from(s.days)).length,0);
 await db.insert(s.members).values(['Alice','Bob','Céline'].map((name,i)=>({id:String(i),houseId:'home',name,active:true,createdAt:now,updatedAt:now})));
 await db.insert(s.tasks).values({id:'cook',houseId:'home',name:'Cuisiner',occurrencesPerDay:2,active:true,createdAt:now,updatedAt:now});
 await db.insert(s.occurrences).values([1,2].map(i=>({id:'cook:'+i,taskId:'cook',position:i,label:i===1?'midi':'soir'})));
 await assert.rejects(()=>generatePlanning(true),/répartition fixe/);assert.equal((await db.select().from(s.days)).length,0);
 await db.insert(s.fixed).values([{occurrenceId:'cook:1',memberId:'0'},{occurrenceId:'cook:2',memberId:'1'}]);
 assert.equal(await generatePlanning(true),3);assert.equal((await db.select().from(s.assignments)).length,6);assert.equal(await generatePlanning(),0);
 const {eq}=require('drizzle-orm');const first=(await db.select().from(s.assignments))[0];await db.update(s.assignments).set({memberId:'2'}).where(eq(s.assignments.id,first.id));
 await db.update(s.configs).set({mode:'RANDOM'});const old=await db.select().from(s.assignments);assert.equal(await generatePlanning(),0);assert.deepEqual(await db.select().from(s.assignments),old);
 // Simulate arrival at the last day of an existing block.
 const days=await db.select().from(s.days);for(let i=0;i<days.length;i++)await db.update(s.days).set({date:addDays(date,i-2)}).where(eq(s.days.id,days[i].id));
 await db.update(s.members).set({active:false}).where(eq(s.members.id,'1'));assert.equal(await generatePlanning(),3);assert.equal((await db.select().from(s.days)).length,6);assert.deepEqual((await db.select().from(s.assignments)).filter(a=>old.some(o=>o.id===a.id)),old);assert.ok((await db.select().from(s.assignments)).filter(a=>!old.some(o=>o.id===a.id)).every(a=>a.memberId!=='1'));assert.equal(await generatePlanning(),0);assert.equal((await db.select().from(s.assignments)).find(a=>a.id===first.id).memberId,'2');
 const persisted=await db.select().from(s.assignments); assert.equal(await generatePlanning(),0); assert.deepEqual(await db.select().from(s.assignments),persisted); assert.equal(addDays('2028-02-28',1),'2028-02-29'); assert.equal(addDays('2026-12-31',1),'2027-01-01');
 const {removeMember,removeTask,autoFixed,reshuffle}=load('services/admin.ts');
 assert.equal(await autoFixed(),2);assert.equal((await db.select().from(s.fixed)).length,2);
 const {outcome}=await removeMember('2');assert.ok(['deleted','archived'].includes(outcome));
 const afterRemoval=await db.select({m:s.assignments.memberId,d:s.days.date}).from(s.assignments).innerJoin(s.days,eq(s.days.id,s.assignments.dayId));assert.ok(afterRemoval.filter(a=>a.d>=date).every(a=>a.m!=='2'));
 assert.ok(await reshuffle(date,addDays(date,10))>=0);
 assert.equal(await removeTask('cook'),'archived');assert.equal((await db.select().from(s.tasks))[0].active,false);assert.equal((await db.select().from(s.fixed)).length,0);
 {const {distribute,availableOn}=load('services/fairness.ts'),{streak}=load('services/stats.ts'),{declareAbsence}=load('services/admin.ts');
 const load3=new Map();const {picks}=distribute([{id:'a',weight:3},{id:'b',weight:1},{id:'c',weight:1},{id:'d',weight:1}],['x','y'],load3);assert.equal(picks.length,4);assert.equal(load3.get('x'),3);assert.equal(load3.get('y'),3);
 for(let i=0;i<60;i++){const {picks:p}=distribute([{id:'h1',weight:5},{id:'h2',weight:5},{id:'l1',weight:1},{id:'l2',weight:1}],['x','y'],new Map());const owner=Object.fromEntries(p.map(q=>[q.slotId,q.memberId]));assert.notEqual(owner.h1,owner.h2);}
 for(let i=0;i<60;i++){const {picks:p,unplaced}=distribute([{id:'s1',weight:2,eligible:['x']},{id:'s2',weight:2,eligible:['y','z']},{id:'s3',weight:1,eligible:['q']}],['x','y','z'],new Map());assert.deepEqual(unplaced,['s3']);assert.equal(p.find(q=>q.slotId==='s1').memberId,'x');assert.notEqual(p.find(q=>q.slotId==='s2').memberId,'x');}
 {const lo=new Map([['x',0],['y',50]]);const {picks:p}=distribute([{id:'t',weight:3}],['x','y'],lo);assert.equal(p[0].memberId,'x');}
 {let again=0;for(let i=0;i<80;i++){const {picks:p}=distribute([{id:'r',weight:2,taskId:'T'}],['x','y'],new Map(),{yesterday:new Map([['T',new Set(['x'])]])});if(p[0].memberId==='x')again++;}assert.equal(again,0);}
 assert.deepEqual(availableOn([{id:'1'},{id:'2'}],[{memberId:'1',startDate:'2030-01-01',endDate:'2030-01-05'}],'2030-01-03'),['2']);assert.deepEqual(availableOn([{id:'1'}],[{memberId:'1',startDate:'2030-01-01',endDate:'2030-01-05'}],'2030-01-03'),['1']);
 const e=(d,done)=>({memberId:'m',date:d,done});assert.equal(streak([e('2030-01-01',true),e('2030-01-02',true),e('2030-01-03',false)],'m','2030-01-03'),2);assert.equal(streak([e('2030-01-01',false),e('2030-01-02',true),e('2030-01-03',true)],'m','2030-01-03'),2);
 await db.insert(s.members).values(['a','b'].map(id=>({id,houseId:'home',name:id,active:true,createdAt:now,updatedAt:now})));
 await db.insert(s.tasks).values({id:'tidy',houseId:'home',name:'Ranger',occurrencesPerDay:1,weight:2,active:true,createdAt:now,updatedAt:now});await db.insert(s.occurrences).values({id:'tidy:1',taskId:'tidy',position:1,label:'#1'});
 const tomorrow='2099-06-01';await db.insert(s.days).values({id:'tmr',houseId:'home',date:tomorrow,createdAt:now});await db.insert(s.assignments).values({id:'tmr1',dayId:'tmr',occurrenceId:'tidy:1',memberId:'0',taskName:'Ranger',label:'#1',createdAt:now,updatedAt:now});
 assert.equal(await declareAbsence('0',tomorrow,addDays(tomorrow,3)),1);assert.notEqual((await db.select().from(s.assignments).where(eq(s.assignments.id,'tmr1')))[0].memberId,'0');assert.equal((await db.select().from(s.absences)).length,1);
 await assert.rejects(()=>declareAbsence('0',tomorrow,date),/précède/);}
 {const {syncFuture}=load('services/sync.ts'),{isLocked,registerFailure,clearFailures}=load('services/throttle.ts'),{logActivity,recentActivity}=load('services/activity.ts');
 const future=async()=>{const rows=await db.select({d:s.days.date,o:s.assignments.occurrenceId,m:s.assignments.memberId}).from(s.assignments).innerJoin(s.days,eq(s.days.id,s.assignments.dayId));return rows.filter(r=>r.d>=date);};
 const first=await syncFuture();assert.ok(first.added>0);const fdays=(await db.select().from(s.days)).filter(d=>d.date>=date);const rows1=await future();assert.ok(rows1.filter(r=>r.o==='tidy:1').length>=fdays.length);
 assert.deepEqual(await syncFuture(),{added:0,removed:0,moved:0,unplaced:0});
 await db.update(s.members).set({active:false}).where(eq(s.members.id,'a'));const second=await syncFuture();assert.ok((await future()).every(r=>r.m!=='a'));assert.equal((await future()).filter(r=>r.o==='tidy:1').length,fdays.length);void second;
 await db.update(s.members).set({active:true}).where(eq(s.members.id,'a'));
 await db.delete(s.skills).where(eq(s.skills.taskId,'tidy'));await db.insert(s.skills).values({memberId:'b',taskId:'tidy'});
 await syncFuture();assert.ok((await future()).filter(r=>r.o==='tidy:1').every(r=>r.m==='b'));
 await db.delete(s.skills).where(eq(s.skills.taskId,'tidy'));await db.insert(s.skills).values({memberId:'1',taskId:'tidy'});
 await assert.rejects(()=>generatePlanning(false,true),/Personne ne sait faire/);
 await db.delete(s.skills).where(eq(s.skills.taskId,'tidy'));await db.insert(s.skills).values({memberId:'b',taskId:'tidy'});
 const before=(await db.select().from(s.days)).length;assert.equal(await generatePlanning(false,true),3);assert.ok((await db.select({m:s.assignments.memberId,o:s.assignments.occurrenceId}).from(s.assignments)).filter(r=>r.o==='tidy:1').slice(-3).every(r=>r.m==='b'));assert.equal((await db.select().from(s.days)).length,before+3);
 for(let i=0;i<5;i++)await registerFailure('k');assert.equal(await isLocked('k'),true);await clearFailures('k');assert.equal(await isLocked('k'),false);
 await logActivity(db,'x','test','message');assert.equal((await recentActivity(5)).length,1);}
 console.log('OK : erreurs atomiques, mode fixe, occurrences, blocs, tirage persistant, membres actifs, corrections préservées et idempotence.');
}finally{load('db/index.ts').closeDatabase();}



