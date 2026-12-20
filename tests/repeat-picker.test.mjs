import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {pickLeastRecentlyDone} from '../app/repeat-picker.ts';
import {progressWithCompletion} from '../db/progress-with-completion.ts';

test('repeat recency uses the latest completion from both history sources',()=>{
  const sqlite=new DatabaseSync(':memory:');
  for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(file=>file.endsWith('.sql')).sort()){
    sqlite.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8').replaceAll('--> statement-breakpoint',''));
  }

  const questions=['undated','older','newer','imported','date-only'].map(slug=>({slug}));
  const insertProgress=sqlite.prepare('INSERT INTO progress (id,completions,repeat,submitted) VALUES (?,1,1,1)');
  for(const question of questions)insertProgress.run(question.slug);
  const event=sqlite.prepare('INSERT INTO completion_events (submission_id,question_id,difficulty,point_units,completed_day,completed_at) VALUES (?,?,\'Medium\',2,?,?)');
  event.run('a','older','2026-01-01','2026-01-01T18:00:00Z');
  event.run('b','older','2026-01-02','2026-01-03T02:00:00Z');
  event.run('c','newer','2026-01-02','2026-01-03T03:00:00Z');
  event.run('d','imported','2026-01-01','2026-01-01T18:00:00Z');
  event.run('e','date-only','2026-01-02','2026-01-02');
  sqlite.prepare('INSERT INTO leetcode_daily_completions (question_id,completed_day,name,difficulty,point_units,imported_at) VALUES (?, ?, ?, \'Medium\', 2, ?)')
    .run('imported','2026-01-04','Imported','2026-01-10T18:00:00Z');

  const load=()=>Object.fromEntries(sqlite.prepare(progressWithCompletion).all().map(row=>[row.id,row]));
  let progress=load();
  assert.equal(progress.undated.lastCompletedDay,null);
  assert.equal(progress.older.lastCompletedDay,'2026-01-02');
  assert.equal(progress.imported.lastCompletedDay,'2026-01-04');
  assert.equal(progress.imported.lastCompletedAt,null);
  assert.equal(progress['date-only'].lastCompletedAt,null);
  assert.equal(pickLeastRecentlyDone(questions,progress).slug,'undated');
  assert.equal(pickLeastRecentlyDone(questions.slice(1),progress).slug,'date-only');
  assert.equal(pickLeastRecentlyDone(questions.slice(1,4),progress).slug,'older');
  assert.equal(pickLeastRecentlyDone([],progress),undefined);

  // A submitted repeat gets a new date and immediately gives way to the next oldest.
  event.run('f','older','2026-01-05','2026-01-05T18:00:00Z');
  progress=load();
  const saved=sqlite.prepare(progressWithCompletion+' WHERE p.id=?').get('older');
  assert.equal(saved.lastCompletedDay,'2026-01-05');
  assert.equal(pickLeastRecentlyDone(questions.slice(1,4),progress).slug,'newer');
  sqlite.close();
});
