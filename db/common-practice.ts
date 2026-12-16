import type {CommonPracticeQueue} from '../app/common-practice-input';

const queueId='common-50';
const sameOrder=(a:readonly string[],b:readonly string[])=>a.length===b.length&&a.every((id,index)=>id===b[index]);
type QueueResult={status:'created'|'existing'|'conflict'|'ineligible';queue:CommonPracticeQueue;completedQuestionIds?:string[]};
type AdditionResult={status:'appended'|'existing'|'missing'|'ineligible';queue:CommonPracticeQueue};

export async function readCommonPracticeQueue(db:D1Database):Promise<CommonPracticeQueue>{
  const [header,entries,additions,solved]=await db.batch([
    db.prepare('SELECT created_at AS createdAt,display_order AS displayOrder FROM common_practice_queue WHERE id=?').bind(queueId),
    db.prepare('SELECT question_id AS questionId FROM common_practice_entries WHERE queue_id=? ORDER BY position').bind(queueId),
    db.prepare('SELECT question_id AS questionId FROM common_practice_additions WHERE queue_id=? ORDER BY position').bind(queueId),
    db.prepare(`SELECT id AS questionId FROM progress WHERE completions>0 OR submitted!=0
      UNION SELECT question_id AS questionId FROM completion_events
      UNION SELECT question_id AS questionId FROM leetcode_daily_completions
      ORDER BY questionId`),
  ]);
  const queueHeader=header.results[0] as {createdAt:string;displayOrder:string|null}|undefined;
  const createdAt=queueHeader?.createdAt??null;
  const initialIds=(entries.results as {questionId:string}[]).map(row=>row.questionId);
  const questionIds=[...initialIds,...(additions.results as {questionId:string}[]).map(row=>row.questionId)];
  if(createdAt!==null&&initialIds.length!==50||createdAt===null&&questionIds.length!==0||new Set(questionIds).size!==questionIds.length)throw Error('Common practice queue membership is incomplete.');
  let displayOrder:string[]|undefined;
  if(queueHeader?.displayOrder){
    const saved:unknown=JSON.parse(queueHeader.displayOrder);
    if(!Array.isArray(saved)||saved.some(id=>typeof id!=='string'||!questionIds.includes(id))||new Set(saved).size!==saved.length)throw Error('Common practice display order is invalid.');
    displayOrder=[...saved,...questionIds.filter(id=>!saved.includes(id))];
  }
  return {questionIds,solvedSlugs:(solved.results as {questionId:string}[]).map(row=>row.questionId),createdAt,...(displayOrder?{displayOrder}:{})};
}

// Only presentation order changes; canonical membership and all saved work stay put.
export async function shuffleCommonPracticeQueue(db:D1Database,random:()=>number=Math.random):Promise<CommonPracticeQueue>{
  const existing=await readCommonPracticeQueue(db);if(existing.createdAt===null)return existing;
  const order=[...existing.questionIds];
  for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
  if(order.length>1&&sameOrder(order,existing.displayOrder??existing.questionIds))[order[0],order[1]]=[order[1],order[0]];
  await db.batch([db.prepare('UPDATE common_practice_queue SET display_order=? WHERE id=?').bind(JSON.stringify(order),queueId)]);
  return readCommonPracticeQueue(db);
}

// Header and all 50 private membership rows are created in one transaction. A
// racing completion is checked inside that transaction, while a racing seed
// cannot replace or append to the fixed membership chosen by the first seed.
export async function seedCommonPracticeQueue(db:D1Database,questionIds:readonly string[],createdAt:string):Promise<QueueResult>{
  if(questionIds.length!==50||new Set(questionIds).size!==50)throw Error('A common practice queue requires exactly 50 distinct questions.');
  const existing=await readCommonPracticeQueue(db);
  if(existing.createdAt!==null)return {status:sameOrder(existing.questionIds.slice(0,50),questionIds)?'existing':'conflict',queue:existing};
  const candidates=questionIds.map(()=>'(?)').join(','),ordered=questionIds.map((_,index)=>'('+String(index+1)+',?)').join(',');
  const [header]=await db.batch([
    db.prepare(`WITH candidates(question_id) AS (VALUES ${candidates})
      INSERT INTO common_practice_queue (id,created_at)
      SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM common_practice_queue WHERE id=?)
        AND NOT EXISTS (SELECT 1 FROM candidates AS candidate WHERE
          EXISTS (SELECT 1 FROM progress WHERE id=candidate.question_id AND (completions>0 OR submitted!=0))
          OR EXISTS (SELECT 1 FROM completion_events WHERE question_id=candidate.question_id)
          OR EXISTS (SELECT 1 FROM leetcode_daily_completions WHERE question_id=candidate.question_id))`)
      .bind(...questionIds,queueId,createdAt,queueId),
    // changes() refers to the preceding header INSERT for the whole statement;
    // all 50 rows are inserted together only when this request created it.
    db.prepare(`WITH candidates(position,question_id) AS (VALUES ${ordered})
      INSERT INTO common_practice_entries (queue_id,position,question_id)
      SELECT ?,position,question_id FROM candidates WHERE changes()=1`)
      .bind(...questionIds,queueId),
  ]);
  const queue=await readCommonPracticeQueue(db);
  if(Number(header.meta?.changes??0)===1){
    if(!sameOrder(queue.questionIds.slice(0,50),questionIds))throw Error('The common practice queue was not saved in its requested order.');
    return {status:'created',queue};
  }
  if(queue.createdAt!==null)return {status:sameOrder(queue.questionIds.slice(0,50),questionIds)?'existing':'conflict',queue};
  const solved=new Set(queue.solvedSlugs);
  return {status:'ineligible',queue,completedQuestionIds:questionIds.filter(id=>solved.has(id))};
}

// Explicit additions have their own private rows. They never replace the
// original 50 entries, create completions, or award points. Eligibility and
// duplicate guards run in the INSERT so a racing completion cannot slip in.
export async function appendCommonPracticeQuestion(db:D1Database,questionId:string):Promise<AdditionResult>{
  const existing=await readCommonPracticeQueue(db);
  if(existing.createdAt===null)return {status:'missing',queue:existing};
  if(existing.questionIds.includes(questionId))return {status:'existing',queue:existing};
  const [insert]=await db.batch([
    db.prepare(`WITH requested(queue_id,question_id) AS (VALUES (?,?))
      INSERT INTO common_practice_additions (queue_id,position,question_id)
      SELECT requested.queue_id,
        (SELECT COALESCE(MAX(position),0)+1 FROM common_practice_additions WHERE queue_id=requested.queue_id),
        requested.question_id FROM requested
      WHERE EXISTS (SELECT 1 FROM common_practice_queue WHERE id=requested.queue_id)
        AND NOT EXISTS (SELECT 1 FROM common_practice_entries WHERE queue_id=requested.queue_id AND question_id=requested.question_id)
        AND NOT EXISTS (SELECT 1 FROM common_practice_additions WHERE queue_id=requested.queue_id AND question_id=requested.question_id)
        AND NOT EXISTS (SELECT 1 FROM progress WHERE id=requested.question_id AND (completions>0 OR submitted!=0))
        AND NOT EXISTS (SELECT 1 FROM completion_events WHERE question_id=requested.question_id)
        AND NOT EXISTS (SELECT 1 FROM leetcode_daily_completions WHERE question_id=requested.question_id)
        AND NOT EXISTS (SELECT 1 FROM question_bank_removals WHERE question_id=requested.question_id)
      ON CONFLICT(queue_id,question_id) DO NOTHING`).bind(queueId,questionId),
  ]);
  const queue=await readCommonPracticeQueue(db);
  if(Number(insert.meta?.changes??0)===1)return {status:'appended',queue};
  if(queue.questionIds.includes(questionId))return {status:'existing',queue};
  return {status:queue.createdAt===null?'missing':'ineligible',queue};
}
