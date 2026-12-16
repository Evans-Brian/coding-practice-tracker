type Notice={questionId:string;name:string;removed:boolean};
type Snapshot={removed:ReadonlySet<string>;busy:ReadonlySet<string>;ready:boolean;error:string;notice:Notice|null};

// Resolve the browser transport when called, after hosted startup wrappers load.
export function createQuestionBank(request:typeof fetch=(input,init)=>globalThis.fetch(input,init)){
  let state:Snapshot={removed:new Set(),busy:new Set(),ready:false,error:'',notice:null};
  let loading:Promise<void>|null=null;
  const pending=new Map<string,Promise<void>>(),listeners=new Set<()=>void>();
  const publish=(next:Partial<Snapshot>)=>{state={...state,...next};listeners.forEach(listener=>listener());};
  async function load(){
    if(loading)return loading;
    loading=Promise.resolve().then(async()=>{
      try{
        const response=await request('/api/question-bank',{cache:'no-store'});
        if(!response.ok)throw Error();
        const body=await response.json() as {removedQuestionIds?:unknown};
        if(!body||!Array.isArray(body.removedQuestionIds)||body.removedQuestionIds.some((id:unknown)=>typeof id!=='string'))throw Error();
        publish({removed:new Set<string>(body.removedQuestionIds),ready:true,error:''});
      }catch(error){console.error('Question bank request failed',error);publish({error:'Your question bank couldn’t load. Try again.'});}
      finally{loading=null;}
    });
    return loading;
  }
  function change(questionId:string,name:string,removed:boolean){
    const existing=pending.get(questionId);if(existing)return existing;
    publish({busy:new Set([...state.busy,questionId]),error:''});
    const task=Promise.resolve().then(async()=>{
      try{
        const response=await request('/api/question-bank',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({questionId,removed})});
        if(!response.ok)throw Error();
        const body=await response.json() as {removedQuestionIds?:unknown};
        if(!body||!Array.isArray(body.removedQuestionIds)||body.removedQuestionIds.some((id:unknown)=>typeof id!=='string')||body.removedQuestionIds.includes(questionId)!==removed)throw Error();
        // Merge this action alone so concurrent removals cannot erase each other.
        const next=new Set(state.removed);if(removed)next.add(questionId);else next.delete(questionId);
        publish({removed:next,notice:{questionId,name,removed}});
      }catch{publish({error:removed?'Could not remove the question. Try the × again.':'Could not restore the question. Try Undo again.'});}
      finally{const busy=new Set(state.busy);busy.delete(questionId);publish({busy});pending.delete(questionId);}
    });
    pending.set(questionId,task);return task;
  }
  return {getSnapshot:()=>state,subscribe:(listener:()=>void)=>{listeners.add(listener);return ()=>{listeners.delete(listener);};},load,change};
}
