import source from './yelp-data.json' with {type:'json'};
import {studyQuestions,type StudyQuestion} from './study-catalog';

export type YelpEntry={leetcodeId:number;name:string;slug:string;difficulty:'Easy'|'Medium'|'Hard'};
export type YelpSnapshot={
  company:string;period:string;retrievedOn:string;sourceUrl:string;complete:boolean;
  recentWindows:{months:number;totalQuestions:number;sourceUrl:string}[];
  allTimeQuestionCount:number;allTimeSourceUrl:string;questions:YelpEntry[];
};
export const yelpSnapshot=source as YelpSnapshot;
const catalog=new Map(studyQuestions('all').map(question=>[question.slug,question]));

// Reuse canonical progress IDs, including when the same problem appears in
// NeetCode, Common 50, or another company page. Only this page's order changes.
export const yelpQuestions:StudyQuestion[]=yelpSnapshot.questions.map((entry,index)=>{
  const question=catalog.get(entry.slug);
  if(!question)throw Error('Yelp question missing from study catalog: '+entry.slug);
  return {...question,order:index+1};
});
