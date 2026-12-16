import {storage} from '../../../db/storage';
import {readQuestionBankRemovals,setQuestionBankRemoval} from '../../../db/question-bank';
import {allowedQuestionSlugs} from '../../study-catalog';
import {parseQuestionBankChange} from '../../question-bank-input';

const response=(value:unknown,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});

// Shares the existing owner-private Sites boundary with progress and queue APIs.
export async function GET(){
  try{return response({removedQuestionIds:await readQuestionBankRemovals(storage())});}
  catch(error){console.error('Question bank load failed',error);return response({error:'Could not load your question bank.'},503);}
}

export async function PATCH(request:Request){
  const input=parseQuestionBankChange(await request.json().catch(()=>null));
  if(!input||!allowedQuestionSlugs.has(input.questionId))return response({error:'Choose a known question and whether to remove it.'},400);
  try{
    const removedQuestionIds=await setQuestionBankRemoval(storage(),input.questionId,input.removed,new Date().toISOString());
    return response({removedQuestionIds});
  }catch(error){console.error('Question bank update failed',error);return response({error:'Could not update your question bank. Try again.'},503);}
}
