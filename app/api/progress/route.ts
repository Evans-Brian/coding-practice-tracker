import {storage} from '../../../db/storage';
import {allowedQuestionSlugs,studyQuestions} from '../../study-catalog';
import {recordCompletion} from '../../../db/record-completion';
import {progressWithCompletion} from '../../../db/progress-with-completion';
import {difficultyPointUnits,localDay} from '../../points-model';
import {type Progress} from '../../progress-state';
type Input={id:string;notes:string;completions:number;tries:number|null;repeat:boolean;submissionId?:string};
type ProgressRow=Omit<Progress,'repeat'|'submitted'|'retained'>&{id:string;repeat:number;submitted:number;retained:number};
function formatProgress(row:ProgressRow):Progress {
  return {notes:row.notes,completions:row.completions,tries:row.tries,repeat:!!row.repeat,submitted:!!row.submitted,retained:!!row.retained,
    lastCompletedDay:row.lastCompletedDay,lastCompletedAt:row.lastCompletedAt};
}
function valid(p:Input){return p&&allowedQuestionSlugs.has(p.id)&&typeof p.notes==='string'&&p.notes.length<=50000&&Number.isSafeInteger(p.completions)&&p.completions>=0&&(p.tries===null||(Number.isSafeInteger(p.tries)&&p.tries>=0))&&typeof p.repeat==='boolean';}
export async function GET(){try{const {results}=await storage().prepare(progressWithCompletion).all<ProgressRow>();return Response.json(Object.fromEntries(results.map(row=>[row.id,formatProgress(row)])),{headers:{'Cache-Control':'no-store'}});}catch(error){console.error('Progress load failed',error);return Response.json({error:'Progress unavailable'},{status:503});}}
export async function PUT(request:Request){try{const p=await request.json() as Input;if(!valid(p))return Response.json({error:'Invalid progress'},{status:400});await storage().prepare('INSERT INTO progress (id,notes,completions,tries,repeat,retained) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET notes=excluded.notes,tries=excluded.tries,repeat=excluded.repeat,retained=MAX(progress.retained,excluded.retained)').bind(p.id,p.notes,p.completions,p.tries,p.repeat?1:0,p.completions>0?1:0).run();return Response.json({saved:true});}catch(error){console.error('Progress save failed',error);return Response.json({error:'Could not save progress'},{status:503});}}
export async function POST(request:Request){try{const p=await request.json() as Input;if(!valid(p)||typeof p.submissionId!=='string'||! /^[0-9a-f-]{36}$/i.test(p.submissionId))return Response.json({error:'Invalid submission'},{status:400});
 const question=studyQuestions('all').find(q=>q.slug===p.id);if(!question||!difficultyPointUnits[question.difficulty])return Response.json({error:'Unknown question difficulty'},{status:400});
 const now=new Date();await recordCompletion(storage(),{...p,submissionId:p.submissionId},{difficulty:question.difficulty,pointUnits:difficultyPointUnits[question.difficulty],completedAt:now.toISOString(),completedDay:localDay(now)});
 const row=await storage().prepare(progressWithCompletion+' WHERE p.id=?').bind(p.id).first<ProgressRow>();if(!row)throw Error('Saved progress unavailable');return Response.json({saved:true,progress:formatProgress(row)});}catch(error){console.error('Submission failed',error);return Response.json({error:'Could not submit attempt'},{status:503});}}

