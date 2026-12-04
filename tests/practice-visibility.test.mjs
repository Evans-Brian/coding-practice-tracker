import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSync} from 'esbuild';
import {fileURLToPath} from 'node:url';
import {hiddenPracticeSlugs} from '../app/hidden-practice.mjs';
import {commonQuestionVisible} from '../app/common-50/common-practice-state.ts';
import {buildPointsDashboard} from '../app/points-model.ts';

const built=buildSync({entryPoints:[fileURLToPath(new URL('../app/study-catalog.ts',import.meta.url))],bundle:true,write:false,platform:'node',format:'esm'});
const {studyQuestions,eligibleQuestions,allowedQuestionSlugs}=await import('data:text/javascript;base64,'+Buffer.from(built.outputFiles[0].text).toString('base64'));

test('hidden questions keep canonical history and points while leaving all practice queues and navigation counts',()=>{
  const day='2026-10-25',questions=studyQuestions('all');
  const makeProgress=(repeat,completions=1)=>({notes:'Keep these notes',completions,tries:3,repeat,submitted:true,retained:true});
  const progress={
    'multiply-strings':makeProgress(true,2),
    'remove-duplicates-from-sorted-array-ii':makeProgress(false),
    'valid-parentheses':makeProgress(true),
  };
  const before=structuredClone(progress),eligible=eligibleQuestions('all',progress);
  for(const slug of hiddenPracticeSlugs){
    assert(questions.some(question=>question.slug===slug),'canonical history lookup is retained');
    assert(allowedQuestionSlugs.has(slug),'historical imports still accept the canonical ID');
    assert(!eligible.some(question=>question.slug===slug),'no general practice, repeat, done, or random card');
    for(const view of ['practice','repeat']){
      assert.equal(commonQuestionVisible(slug,progress,new Set(),view),false);
      assert.equal(commonQuestionVisible(slug,{},new Set(),view),false);
    }
  }
  assert(eligible.some(question=>question.slug==='valid-parentheses'));
  assert.equal(studyQuestions('neetcode').filter(question=>question.neetcode150).length,150);
  assert.equal(eligibleQuestions('neetcode',progress).length,159);
  assert(!hiddenPracticeSlugs.has('remove-duplicates-from-sorted-array'));
  assert(eligibleQuestions('all',null).some(question=>question.slug==='remove-duplicates-from-sorted-array'),'the original problem is restored normally');
  const restored={'remove-duplicates-from-sorted-array':makeProgress(true)};
  assert(eligibleQuestions('all',restored).some(question=>question.slug==='remove-duplicates-from-sorted-array'));
  assert.equal(commonQuestionVisible('remove-duplicates-from-sorted-array',restored,new Set(),'repeat'),true);
  assert.equal(commonQuestionVisible('valid-parentheses',progress,new Set(),'repeat'),true);
  const events=[{questionId:'multiply-strings',difficulty:'Medium',pointUnits:2},{questionId:'valid-parentheses',difficulty:'Easy',pointUnits:1}].map(entry=>({...entry,completedDay:day,completedAt:day+'T18:00:00.000Z'}));
  const history={entries:[{questionId:'remove-duplicates-from-sorted-array-ii',name:'Remove Duplicates from Sorted Array II',difficulty:'Medium',pointUnits:2,completedDay:day,importedAt:day+'T20:00:00.000Z'}]};
  const data=buildPointsDashboard(events,Object.entries(progress).map(([id,value])=>({id,...value})),questions,new Date(day+'T20:00:00.000Z'),[],history);
  assert.equal(data.totalPoints,2.5);
  assert.equal(data.days[0].questions,3);
  assert.deepEqual(data.days[0].problems.map(problem=>problem.id).sort(),Object.keys(progress).sort());
  assert.deepEqual(data.navigation,{neetcode:1,repeat:1,done:0});
  assert.deepEqual(data.undated,{attempts:2,questions:2});
  assert.deepEqual(progress,before);
});
