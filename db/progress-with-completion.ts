// Rank by the actual New York completion day before comparing timestamps.
// Imported LeetCode history and older reconciliations may only have a date.
export const progressWithCompletion = `
  WITH completion_history AS (
    SELECT question_id, completed_day,
      CASE WHEN length(completed_at) > 10 THEN completed_at END AS completed_at
    FROM completion_events
    UNION ALL
    SELECT question_id, completed_day, NULL AS completed_at
    FROM leetcode_daily_completions
  ), ranked_completions AS (
    SELECT question_id, completed_day, completed_at,
      ROW_NUMBER() OVER (
        PARTITION BY question_id ORDER BY completed_day DESC, completed_at DESC
      ) AS completion_rank
    FROM completion_history
  )
  SELECT p.id, p.notes, p.completions, p.tries, p.repeat, p.submitted, p.retained,
    c.completed_day AS lastCompletedDay, c.completed_at AS lastCompletedAt
  FROM progress p
  LEFT JOIN ranked_completions c ON c.question_id = p.id AND c.completion_rank = 1
`;
