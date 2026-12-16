'use client';

import {createContext,useContext,useEffect,useRef,useSyncExternalStore,type ReactNode} from 'react';
import {createQuestionBank} from './question-bank-state';
import {hiddenPracticeSlugs} from './practice-exclusions';

type Bank=ReturnType<typeof createQuestionBank>;
const QuestionBankContext=createContext<Bank|null>(null);

export function QuestionBankProvider({children}:{children:ReactNode}){
  const ref=useRef<Bank|null>(null);if(!ref.current)ref.current=createQuestionBank();
  const bank=ref.current;
  const state=useSyncExternalStore(bank.subscribe,bank.getSnapshot,bank.getSnapshot);
  useEffect(()=>{void bank.load();},[bank]);
  return <QuestionBankContext.Provider value={bank}>
    {state.ready?children:<main className="question-bank-loading"><p role="status">Loading your question bank…</p>{state.error&&<div role="alert"><p>{state.error}</p><button type="button" className="save" onClick={()=>void bank.load()}>Try again</button></div>}</main>}
    {state.ready&&(state.notice||state.error)&&<aside className="question-bank-notice" aria-label="Question bank update">
      {state.error&&<p role="alert">{state.error}</p>}
      {state.notice&&<><p role="status">{state.notice.name}{state.notice.removed?' removed from the question bank.':' restored to the question bank.'}</p>{state.notice.removed&&<button type="button" className="save" disabled={state.busy.has(state.notice.questionId)} onClick={()=>void bank.change(state.notice!.questionId,state.notice!.name,false)}>Undo</button>}</>}
    </aside>}
  </QuestionBankContext.Provider>;
}

export function useQuestionBank(){
  const bank=useContext(QuestionBankContext);if(!bank)throw Error('Question bank provider is missing');
  const state=useSyncExternalStore(bank.subscribe,bank.getSnapshot,bank.getSnapshot);
  return {...state,isAvailable:(slug:string)=>!hiddenPracticeSlugs.has(slug)&&!state.removed.has(slug),remove:(slug:string,name:string)=>bank.change(slug,name,true)};
}
