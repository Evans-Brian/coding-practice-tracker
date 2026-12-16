import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {parseQuestionBankChange} from '../app/question-bank-input.ts';
import {createQuestionBank} from '../app/question-bank-state.ts';
import {readQuestionBankRemovals,setQuestionBankRemoval} from '../db/question-bank.ts';
import {readCommonPracticeQueue,seedCommonPracticeQueue,appendCommonPracticeQuestion} from '../db/common-practice.ts';
import {buildPointsDashboard} from '../app/points-model.ts';

const deferred=()=>{let resolve;const promise=new Promise(done=>{resolve=done;});return {promise,resolve};};
const ok=ids=>Response.json({removedQuestionIds:ids});
const tick=()=>new Promise(setImmediate);
function setup(){
  const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
  for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(file=>file.endsWith('.sql')).sort())sqlite.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8').replaceAll('--> statement-breakpoint',''));
  const wrap=(sql,args=[])=>({sql,bind:(...values)=>wrap(sql,values),execute:()=>{
    const statement=sqlite.prepare(sql);
    if(/^\s*SELECT/i.test(sql))return {results:statement.all(...args),meta:{changes:0},success:true};
    const result=statement.run(...args);return {results:[],meta:{changes:Number(result.changes)},success:true};
  }});
  const db={prepare:sql=>wrap(sql),batch:async statements=>{sqlite.exec('BEGIN');try{const results=statements.map(statement=>statement.execute());sqlite.exec('COMMIT');return results;}catch(error){sqlite.exec('ROLLBACK');throw error;}}};
  return {sqlite,db};
}
const selection=['sort-an-array',...Array.from({length:49},(_,i)=>'fixture-question-'+i)];

test('accepts an explicit removal or restore with a safe canonical-shaped ID',()=>{
  assert.deepEqual(parseQuestionBankChange({questionId:'sort-an-array',removed:true}),{questionId:'sort-an-array',removed:true});
  assert.deepEqual(parseQuestionBankChange({questionId:'sort-an-array',removed:false}),{questionId:'sort-an-array',removed:false});
  for(const value of [null,[],{},'sort-an-array',{questionId:'sort-an-array'},{questionId:'sort-an-array',removed:1},{questionId:'../secret',removed:true},{questionId:'',removed:true},{questionId:'x'.repeat(201),removed:true}])assert.equal(parseQuestionBankChange(value),null);
});

test('remove and Undo persist idempotently while preserving notes, history, membership, and points',async()=>{
  const {sqlite,db}=setup(),day='2026-12-16',at=day+'T18:00:00.000Z';
  await seedCommonPracticeQueue(db,selection,at);
  sqlite.prepare('INSERT INTO progress (id,notes,completions,tries,repeat,submitted) VALUES (?,?,2,3,1,1)').run('sort-an-array','Keep my approach');
  sqlite.prepare('INSERT INTO completion_events VALUES (?,?,?,?,?,?)').run('attempt','sort-an-array','Medium',2,at,day);
  sqlite.prepare('INSERT INTO leetcode_daily_completions VALUES (?,?,?,?,?,?)').run('sort-an-array',day,'Sort an Array','Medium',2,at);
  sqlite.prepare('INSERT INTO study_credits VALUES (?,?,?,?,?)').run('extra',1,'Video',day,at);
  const tables=['progress','completion_events','leetcode_daily_completions','study_credits','common_practice_queue','common_practice_entries','common_practice_additions'];
  const before=tables.map(table=>sqlite.prepare('SELECT * FROM '+table).all());
  const input={events:[{questionId:'sort-an-array',difficulty:'Medium',pointUnits:2,completedAt:at,completedDay:day}],progress:[{id:'sort-an-array',completions:2,submitted:true,repeat:true}],questions:[{slug:'sort-an-array',name:'Sort an Array',difficulty:'Medium'}]};
  const points=removed=>buildPointsDashboard(input.events,input.progress,input.questions,new Date(at),[],{entries:[]},new Set(removed));
  const original=points([]);
  assert.deepEqual(await setQuestionBankRemoval(db,'sort-an-array',true,at),['sort-an-array']);
  await setQuestionBankRemoval(db,'sort-an-array',true,day+'T19:00:00.000Z');
  assert.equal(sqlite.prepare('SELECT removed_at FROM question_bank_removals').get().removed_at,at);
  assert.deepEqual(await readQuestionBankRemovals(db),['sort-an-array']);
  assert.deepEqual((await readCommonPracticeQueue(db)).questionIds,selection);
  const removed=points(['sort-an-array']);
  assert.equal(removed.totalPoints,original.totalPoints);
  assert.deepEqual(removed.days,original.days);
  assert.deepEqual(removed.undated,original.undated);
  assert.equal(removed.navigation.repeat,0);
  assert.deepEqual(tables.map(table=>sqlite.prepare('SELECT * FROM '+table).all()),before);
  assert.deepEqual(await setQuestionBankRemoval(db,'sort-an-array',false,at),[]);
  assert.deepEqual(await setQuestionBankRemoval(db,'sort-an-array',false,at),[]);
  assert.deepEqual(points([]),original);sqlite.close();
});

test('Common 50 additions cannot reintroduce removed questions, including a racing removal',async()=>{
  const {sqlite,db}=setup(),at='2026-12-16T18:00:00.000Z';
  await seedCommonPracticeQueue(db,selection,at);
  await setQuestionBankRemoval(db,'new-question',true,at);
  assert.equal((await appendCommonPracticeQuestion(db,'new-question')).status,'ineligible');
  await setQuestionBankRemoval(db,'new-question',false,at);
  let injected=false;
  const racing={...db,batch:async statements=>{
    if(!injected&&statements.some(statement=>statement.sql.includes('INSERT INTO common_practice_additions'))){injected=true;await setQuestionBankRemoval(db,'new-question',true,at);}
    return db.batch(statements);
  }};
  assert.equal((await appendCommonPracticeQuestion(racing,'new-question')).status,'ineligible');
  assert.deepEqual((await readCommonPracticeQueue(db)).questionIds,selection);sqlite.close();
});

test('duplicate card removals share one request, update both subscribers, and reload and Undo agree',async()=>{
  const saved=new Set(),pending=deferred();let patches=0;
  const request=async(_url,options)=>{
    if(options?.method!=='PATCH')return ok([...saved]);
    patches++;const body=JSON.parse(options.body);
    if(body.removed){await pending.promise;saved.add(body.questionId);}else saved.delete(body.questionId);
    return ok([...saved]);
  };
  const bank=createQuestionBank(request);await bank.load();
  const left=[],right=[];bank.subscribe(()=>left.push(bank.getSnapshot()));bank.subscribe(()=>right.push(bank.getSnapshot()));
  const first=bank.change('sort-an-array','Sort an Array',true),second=bank.change('sort-an-array','Sort an Array',true);
  assert.equal(first,second);assert.equal(bank.getSnapshot().removed.has('sort-an-array'),false);
  pending.resolve();await first;
  assert.equal(patches,1);assert.equal(left.at(-1),right.at(-1));assert(bank.getSnapshot().removed.has('sort-an-array'));
  const reloaded=createQuestionBank(request);await reloaded.load();assert(reloaded.getSnapshot().removed.has('sort-an-array'));
  await bank.change('sort-an-array','Sort an Array',false);assert(!bank.getSnapshot().removed.has('sort-an-array'));
  await reloaded.load();assert(!reloaded.getSnapshot().removed.has('sort-an-array'));
});

test('out-of-order responses for different removals preserve both local removals',async()=>{
  const first=deferred(),second=deferred();
  const bank=createQuestionBank(async(_url,options)=>options?.method==='PATCH'?(JSON.parse(options.body).questionId==='first'?first.promise:second.promise):ok([]));
  await bank.load();const a=bank.change('first','First',true),b=bank.change('second','Second',true);await tick();
  second.resolve(ok(['second']));await b;
  first.resolve(ok(['first']));await a;
  assert.deepEqual([...bank.getSnapshot().removed].sort(),['first','second']);assert.equal(bank.getSnapshot().busy.size,0);
});

test('failed removal and failed Undo keep the existing visibility and allow retry',async()=>{
  let fail=true;
  const bank=createQuestionBank(async(_url,options)=>{
    if(options?.method!=='PATCH')return ok([]);
    if(fail)return new Response('{}',{status:503});
    return ok(JSON.parse(options.body).removed?['sort-an-array']:[]);
  });
  await bank.load();await bank.change('sort-an-array','Sort an Array',true);
  assert(!bank.getSnapshot().removed.has('sort-an-array'));assert(bank.getSnapshot().error);
  fail=false;await bank.change('sort-an-array','Sort an Array',true);assert(bank.getSnapshot().removed.has('sort-an-array'));
  fail=true;await bank.change('sort-an-array','Sort an Array',false);assert(bank.getSnapshot().removed.has('sort-an-array'));
  fail=false;await bank.change('sort-an-array','Sort an Array',false);assert(!bank.getSnapshot().removed.has('sort-an-array'));
});

test('an invalid or failed initial load can be retried without exposing a false empty bank',async()=>{
  let good=false;
  const bank=createQuestionBank(()=>{if(!good)throw Error('offline');return Promise.resolve(ok(['sort-an-array']));});
  await bank.load();assert.equal(bank.getSnapshot().ready,false);assert(bank.getSnapshot().error);
  good=true;await bank.load();assert.equal(bank.getSnapshot().ready,true);assert(bank.getSnapshot().removed.has('sort-an-array'));
});

test('the default browser transport uses the current bound fetch after startup',async()=>{
  const previous=globalThis.fetch,bank=createQuestionBank();
  let called=false;
  try{
    globalThis.fetch=async function(url){assert.equal(this,globalThis);assert.equal(url,'/api/question-bank');called=true;return ok([]);};
    await bank.load();assert.equal(called,true);assert.equal(bank.getSnapshot().ready,true);
  }finally{globalThis.fetch=previous;}
});
