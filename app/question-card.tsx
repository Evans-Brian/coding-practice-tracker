"use client";

import {createContext,useContext,useRef,useSyncExternalStore,type ReactNode} from 'react';
import {isCurrentQuestion} from './questions';
import {type StudyQuestion} from './study-catalog';
import {isCompleted,type Progress} from './progress-state';
import {createQuestionProgress} from './question-progress';
import BinarySearchTips from './binary-search-tips';
import DifficultyLabel from './difficulty-label';
import QuestionRelevanceLabel from './question-relevance-label';
import {useQuestionBank} from './question-bank';

type Registry=Map<string,ReturnType<typeof createQuestionProgress>>;
const ProgressRegistry=createContext<Registry|null>(null);

export function QuestionProgressProvider({children}:{children:ReactNode}) {
  const registry=useRef<Registry>(new Map());
  return <ProgressRegistry.Provider value={registry.current}>{children}</ProgressRegistry.Provider>;
}

export default function Question({q,initial,onSubmitted,onSaved,variationHref,description,idPrefix='',showTopic=true,topicLabel=q.theme,showBinarySearchTips=false,showRelevance=true,presentation='standard',sourceLabel}:{
  q:StudyQuestion;
  initial:Progress;
  onSubmitted:(progress:Progress)=>void;
  onSaved:(progress:Progress)=>void;
  variationHref?:string;
  description?:string;
  idPrefix?:string;
  showTopic?:boolean;
  topicLabel?:string;
  showBinarySearchTips?:boolean;
  showRelevance?:boolean;
  presentation?:'standard'|'common';
  sourceLabel?:string;
}) {
  const bank=useQuestionBank();
  const registry=useContext(ProgressRegistry);
  if(!registry)throw Error('Question progress provider is missing');
  let controller=registry.get(q.slug);
  if(!controller){controller=createQuestionProgress(q.slug,initial,{onSaved,onSubmitted});registry.set(q.slug,controller);}
  controller.setCallbacks({onSaved,onSubmitted});
  const {value,status,busy,submitting,submitError}=useSyncExternalStore(controller.subscribe,controller.getSnapshot,controller.getSnapshot);
  const current=()=>controller.getSnapshot().value;
  const save=()=>controller.save(current());
  const triesId=idPrefix+'tries-'+q.slug,notesId=idPrefix+'notes-'+q.slug;
  const commonMode=presentation==='common';
  const removeQuestion=async()=>{
    // Keep any draft before the card and its duplicate copies disappear.
    if(['Unsaved changes','Could not save. Retry below.'].includes(controller.getSnapshot().status)){
      await controller.save(current());
      if(controller.getSnapshot().status!=='Saved')return;
    }
    await bank.remove(q.slug,q.name);
  }
  if(!bank.isAvailable(q.slug))return null;

  return <article id={idPrefix+'question-'+q.slug} data-question-slug={q.slug} className={isCompleted(value)?'question completed':'question'}>
    <div className="question-title"><span className="question-id">{String(q.order).padStart(2,'0')}</span><div>
      <div className="question-name-row">{q.kind==='custom'?<span className="custom-title">{q.name}</span>:<a href={'https://leetcode.com/problems/'+q.slug+'/'} target="_blank" rel="noopener noreferrer">{q.name}</a>}
        <button type="button" className="remove-question" aria-label={'Remove '+q.name+' from question bank'} title="Remove from question bank" disabled={busy||submitting||bank.busy.has(q.slug)} onPointerDown={event=>event.preventDefault()} onClick={()=>void removeQuestion()}><span aria-hidden="true">×</span></button>
      </div>
      <p><DifficultyLabel difficulty={q.difficulty} estimated={q.kind==='custom'}/>{showTopic&&!commonMode&&<> {topicLabel}</>}</p>
      {!commonMode&&description&&<p className="question-description">{description}</p>}
      {!commonMode&&showRelevance&&<QuestionRelevanceLabel question={q}/>}
      {!commonMode&&showTopic&&showBinarySearchTips&&<p className="evidence"><BinarySearchTips/></p>}
      <p className="question-source"><span>{commonMode?'Common 50':sourceLabel??(q.dashboardExtra?'Extra practice':q.neetcode150?'NeetCode 150':q.grind75?'Grind 75':q.googleTop50?'Google Top 50':q.googleLastMonth?'Google · Last 30 Days':q.stockFollowUp?'Stock follow-up':q.kind==='custom'?'Custom drill':'Extra')}</span>
        {isCompleted(value)&&<span className="completion-badge">Completed{value.repeat?' · repeat':''}</span>}
        </p>
      {!commonMode&&!sourceLabel&&!q.neetcode150&&!q.dashboardExtra&&!q.googleTop50&&!q.googleLastMonth&&!q.stockFollowUp&&!isCurrentQuestion(q.slug)&&<p className="retained">Kept because you completed it</p>}
    </div></div>
    <div className="fields"><div><label>Completions</label><div className="counter"><output aria-label={'Completion count for '+q.name}>{value.completions}</output></div></div>
      <div><label htmlFor={triesId}>Tries on last attempt</label><input id={triesId} type="number" disabled={submitting} min="0" step="1" placeholder="—" value={value.tries??''}
        onChange={event=>controller.draft({...current(),tries:event.target.value===''?null:Math.max(0,Math.floor(Number(event.target.value)))})} onBlur={save}/></div>
      <label className="repeat"><input type="checkbox" disabled={submitting} checked={value.repeat} onChange={event=>controller.save({...current(),repeat:event.target.checked})}/> Should repeat</label>
    </div>
    {!commonMode&&variationHref&&<p className="evidence"><a href={variationHref}>Open related practice exercise</a> · tracked separately</p>}
    {!commonMode&&q.leetcodeFoundationSlug&&<p className="evidence"><a href={'https://leetcode.com/problems/'+q.leetcodeFoundationSlug+'/'} target="_blank" rel="noopener noreferrer">LeetCode foundation</a></p>}
    {!commonMode&&q.practicePrompt&&<details className="practice-prompt" open={q.kind==='custom'}><summary>{q.kind==='custom'?'Practice prompt':'Practice a variation'}</summary><p>{q.practicePrompt}</p>
      {(q.exercisePath||q.slug==='upstart-anagram-sentence')&&<p><a className="exercise-start" href={q.exercisePath??'/practice/anagram-sentence'}>{q.exercisePath?'Solve with Python and 20 tests':'Solve with Python and 24 tests'}</a></p>}
    </details>}
    <div className="notes"><label htmlFor={notesId}>Notes</label><textarea id={notesId} disabled={submitting} placeholder="Approach, edge cases, what to revisit…" value={value.notes}
      onChange={event=>controller.draft({...current(),notes:event.target.value})} onBlur={save}/>
      <div className="save-line"><span role="status">{status}</span>
        <button className="save" onPointerDown={event=>event.preventDefault()} onClick={save} disabled={busy||submitting}>Save notes</button>
        <button className="submit" aria-label={(submitError?'Retry submission for ':'Submit completed attempt for ')+q.name} onPointerDown={event=>event.preventDefault()} onClick={controller.submit} disabled={submitting}>
          {submitting?'Submitting…':submitError?'Retry submission':'Submit completed attempt'}</button>
      </div>
      <p className="submit-hint">Adds 1 completion and moves to {value.repeat?'Repeat':'Done'}.</p>
    </div>
  </article>;
}
