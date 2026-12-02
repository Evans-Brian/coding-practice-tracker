// Public problem metadata only. Saved progress uses each canonical LeetCode slug.
export const stackPracticeDefinitions=[
  {leetcodeId:946,name:'Validate Stack Sequences',slug:'validate-stack-sequences',difficulty:'Medium',sourceUrl:'https://leetcode.com/problems/validate-stack-sequences/'},
  {leetcodeId:402,name:'Remove K Digits',slug:'remove-k-digits',difficulty:'Medium',sourceUrl:'https://leetcode.com/problems/remove-k-digits/'},
  {leetcodeId:636,name:'Exclusive Time of Functions',slug:'exclusive-time-of-functions',difficulty:'Medium',sourceUrl:'https://leetcode.com/problems/exclusive-time-of-functions/'},
] as const;

export const stackPracticeSlugs:ReadonlySet<string>=new Set(stackPracticeDefinitions.map(question=>question.slug));
