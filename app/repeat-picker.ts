import type {Progress} from './progress-state';

export function pickLeastRecentlyDone<T extends {slug:string}>(
  questions:readonly T[],progress:Record<string,Progress>,
):T|undefined {
  let oldest:T|undefined;
  let oldestCompletion='';

  for(const question of questions){
    const attempt=progress[question.slug];
    // Undated history goes first. Within one day, use the timestamp if known.
    const completion=(attempt?.lastCompletedDay??'')+' '+(attempt?.lastCompletedAt??'');
    if(!oldest||completion<oldestCompletion){
      oldest=question;
      oldestCompletion=completion;
    }
  }

  return oldest;
}
