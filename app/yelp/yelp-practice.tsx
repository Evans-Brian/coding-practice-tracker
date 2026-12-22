'use client';

import {useEffect,useState} from 'react';
import StudyHeader from '../study-header';
import Question,{QuestionProgressProvider} from '../question-card';
import {blankProgress,isCompleted,type Progress} from '../progress-state';
import {neetcodeQuestions,studyQuestions} from '../study-catalog';
import {useQuestionBank} from '../question-bank';
import {yelpQuestions,yelpSnapshot} from '../yelp';

const catalog=studyQuestions('all');

export default function YelpPractice(){
  const bank=useQuestionBank();
  const [data,setData]=useState<Record<string,Progress>|null>(null);
  const [error,setError]=useState(false),[notice,setNotice]=useState('');
  const visible=yelpQuestions.filter(question=>bank.isAvailable(question.slug));
  const checkedOn=new Intl.DateTimeFormat('en-US',{month:'long',day:'numeric',year:'numeric',timeZone:'UTC'})
    .format(new Date(yelpSnapshot.retrievedOn+'T12:00:00Z'));
  const recentCount=yelpSnapshot.recentWindows.find(window=>window.months===6)?.totalQuestions??0;

  async function load(){
    setError(false);
    try{
      const response=await fetch('/api/progress',{cache:'no-store'});
      if(!response.ok)throw Error();
      setData(await response.json());
    }catch{setError(true);}
  }
  useEffect(()=>{void load();},[]);
  const update=(slug:string,value:Progress)=>setData(previous=>({...previous,[slug]:value}));
  const completed=(slug:string)=>isCompleted(data?.[slug]??blankProgress);
  const allCompleted=catalog.filter(question=>bank.isAvailable(question.slug)&&completed(question.slug));
  const counts=data?{
    neetcode:neetcodeQuestions.filter(question=>bank.isAvailable(question.slug)&&completed(question.slug)).length,
    repeat:allCompleted.filter(question=>data[question.slug].repeat).length,
    done:allCompleted.filter(question=>!data[question.slug].repeat).length,
  }:null;

  return <QuestionProgressProvider><div className="study-app google-top50-page">
    <StudyHeader active="yelp" counts={counts}/>
    <main className="google-top50-main">
      <aside className="edge-case-reminder" aria-label="Practice reminder">
        <strong>Always think about edge cases.</strong>
        <p>Read the question and examples carefully. Check especially for empty strings and empty inputs. Use any remaining time to test edge cases.</p>
      </aside>
      <header className="page-header google-top50-heading">
        <div className="page-heading">
          <p className="google-top50-eyebrow">Yelp · {yelpSnapshot.period}</p>
          <h1>Yelp questions</h1>
          <p className="intro">LeetCode’s Yelp company list, with difficulty and your shared practice controls.</p>
          <p className="context">Notes, completions, tries, and repeat settings match the same questions throughout your notebook.</p>
        </div>
        <div className="catalog-summary" aria-label="Yelp question progress">
          <span className="summary-label">Yelp · {yelpSnapshot.period}</span>
          <strong>{data?visible.filter(question=>completed(question.slug)).length+' / '+visible.length:visible.length}</strong>
          <span className="summary-caption">{data?'Completed':'Questions'}</span>
          <div className="summary-difficulties">{(['Easy','Medium','Hard'] as const).map(difficulty=><span key={difficulty} className={difficulty.toLowerCase()}>{visible.filter(question=>question.difficulty===difficulty).length} {difficulty}</span>)}</div>
        </div>
      </header>
      <aside className="google-top50-source" aria-label="Yelp source and reporting window">
        <div><strong>{recentCount===0?'No questions in the recent windows':'Yelp company tags'}</strong>
          <p>LeetCode showed {yelpSnapshot.recentWindows.map(window=>window.totalQuestions+' questions in the last '+window.months+' months').join(' and ')} when checked. Its all-time list contains {yelpSnapshot.allTimeQuestionCount} questions. Company tags are community reports, not employer-verified interview counts.</p>
          {yelpSnapshot.period==='All time'&&<p>This page uses the older all-time list. These questions are not labeled as reports from the last six months.</p>}
        </div>
        <div className="google-top50-source-meta">
          <a href={yelpSnapshot.sourceUrl} target="_blank" rel="noopener noreferrer">View the {yelpSnapshot.period.toLowerCase()} source</a>
          {yelpSnapshot.recentWindows.map(window=><a key={window.months} href={window.sourceUrl} target="_blank" rel="noopener noreferrer">Last {window.months} months: {window.totalQuestions}</a>)}
          <a href={yelpSnapshot.allTimeSourceUrl} target="_blank" rel="noopener noreferrer">All-time source: {yelpSnapshot.allTimeQuestionCount} questions</a>
          <span>Checked: {checkedOn}</span>
        </div>
      </aside>
      <p className="google-top50-instructions">{yelpSnapshot.questions.length} questions in the source; {visible.length} currently available in your bank. Completed questions stay on this page. Notes and tries save when you leave the field. Submitting updates Repeat or Done and keeps you here.</p>
      {notice&&<p className="google-top50-notice" role="status">{notice}</p>}
      {error?<div className="error" role="alert">Your progress couldn’t load. <button className="save" onClick={load}>Try again</button></div>:!data?<p role="status">Loading your notebook…</p>:visible.length===0?<div className="empty"><p>{yelpSnapshot.questions.length===0?'LeetCode currently has no Yelp questions in the selected time window.':'All questions in this list have been removed from your question bank.'}</p></div>:<div className="question-list" aria-label="Yelp LeetCode problems">{visible.map(question=><Question key={question.slug} q={question} initial={data[question.slug]??blankProgress}
        sourceLabel="Yelp" showTopic={false} showRelevance={false} showBinarySearchTips={false}
        onSaved={value=>update(question.slug,value)}
        onSubmitted={value=>{update(question.slug,value);setNotice(question.name+' submitted to '+(value.repeat?'Repeat':'Done')+'. You are still on this page.');}}/>)}</div>}
      <footer>Practice the explanation as well as the code. Write your own tests before submitting.</footer>
    </main>
  </div></QuestionProgressProvider>;
}
