export function parseQuestionBankChange(value:unknown):{questionId:string;removed:boolean}|null{
  if(!value||typeof value!=='object'||Array.isArray(value)||!('questionId' in value)||!('removed' in value))return null;
  const {questionId,removed}=value;
  return typeof questionId==='string'&&questionId.length<=200&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(questionId)
    &&typeof removed==='boolean'?{questionId,removed}:null;
}
