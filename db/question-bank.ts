export async function readQuestionBankRemovals(db:D1Database):Promise<string[]>{
  const [result]=await db.batch([db.prepare('SELECT question_id AS questionId FROM question_bank_removals ORDER BY question_id')]);
  return (result.results as {questionId:string}[]).map(row=>row.questionId);
}

// Removing a card changes its availability, never its saved work or membership.
export async function setQuestionBankRemoval(db:D1Database,questionId:string,removed:boolean,removedAt:string){
  await db.batch([removed
    ?db.prepare('INSERT INTO question_bank_removals (question_id,removed_at) VALUES (?,?) ON CONFLICT(question_id) DO NOTHING').bind(questionId,removedAt)
    :db.prepare('DELETE FROM question_bank_removals WHERE question_id=?').bind(questionId)]);
  return readQuestionBankRemovals(db);
}
