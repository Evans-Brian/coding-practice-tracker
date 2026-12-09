import type {StudyQuestion} from './study-catalog';
import {retiredPracticeSlugs} from './practice-exclusions';

export type StudyTier = 'prioritized' | 'medium' | 'not-prioritized';

// The three highest 2-D DP scores in the existing relevance index, selected
// November 7, 2026. Moving tiers does not change their underlying scores.
export const prioritized2DDpSlugs:ReadonlySet<string>=new Set([
  'unique-paths', 'distinct-subsequences', 'burst-balloons',
]);

export const studyTiers = [
  {id: 'prioritized', title: 'Prioritized', description: 'Build fluency in these core topics first.'},
  {id: 'medium', title: 'Medium Priority', description: 'Add these after the core patterns are comfortable.'},
  {id: 'not-prioritized', title: 'Not Prioritized', description: 'Later practice after the higher-priority topics are solid.'},
] as const satisfies readonly {id: StudyTier; title: string; description: string}[];

export type DisplaySection = {
  id: string;
  title: string;
  theme: string;
  tier: StudyTier;
  relevance?: number;
  description?: string;
  matches: (question: StudyQuestion) => boolean;
};

export type NeetcodeSection = DisplaySection & {relevance: number};

export const prefixPracticeTitle = 'Prefix Sums & Prefix Techniques';
export const prefixPracticeSlugs: ReadonlySet<string> = new Set([
  'product-of-array-except-self', 'maximum-subarray', 'meeting-rooms-ii',
]);

function section(
  id: string,
  theme: string,
  tier: StudyTier,
  relevance: number,
  options: {title?: string; matches?: NeetcodeSection['matches']} = {},
): NeetcodeSection {
  return {
    id,
    title: options.title ?? theme,
    theme,
    tier,
    relevance,
    matches: options.matches ?? (question => question.theme === theme),
  };
}

// Section relevance is an interview-preparation judgment, not an observed
// percentage of interviews. Display order is independent of catalog buckets,
// so question IDs, saved progress and the official NeetCode membership stay stable.
const prefixPracticeSection = section('prefix-techniques', prefixPracticeTitle, 'prioritized', 90, {
  matches: question => prefixPracticeSlugs.has(question.slug),
});

export const neetcodeSections: readonly NeetcodeSection[] = [
  section('bucket-0', 'Arrays & Hashing', 'prioritized', 95, {
    matches: question => question.theme === 'Arrays & Hashing' && !prefixPracticeSlugs.has(question.slug),
  }),
  prefixPracticeSection,
  section('bucket-1', 'Two Pointers', 'prioritized', 90),
  section('bucket-2', 'Sliding Window', 'prioritized', 90),
  section('bucket-3', 'Stack', 'prioritized', 85),
  section('bucket-4', 'Binary Search', 'prioritized', 90),
  section('bucket-6', 'Trees', 'prioritized', 95, {
    matches: question => question.theme === 'Trees' && question.difficulty !== 'Hard',
  }),
  section('bucket-10', 'Graphs', 'prioritized', 94),
  section('bucket-11', 'Advanced Graphs', 'prioritized', 52),
  section('bucket-7', 'Heap / Priority Queue', 'prioritized', 89),
  section('bucket-15', 'Intervals', 'prioritized', 88, {
    matches: question => question.theme === 'Intervals' && !prefixPracticeSlugs.has(question.slug),
  }),
  section('bucket-12', '1-D Dynamic Programming', 'prioritized', 78),
  section('bucket-13', '2-D Dynamic Programming', 'prioritized', 59, {
    matches: question => question.theme === '2-D Dynamic Programming' && prioritized2DDpSlugs.has(question.slug),
  }),
  section('bucket-14', 'Greedy', 'prioritized', 77, {
    matches: question => question.theme === 'Greedy' && !retiredPracticeSlugs.has(question.slug)
      && !prefixPracticeSlugs.has(question.slug),
  }),
  section('bucket-5', 'Linked List', 'prioritized', 75, {
    matches: question => question.theme === 'Linked List'
      && question.difficulty !== 'Hard' && question.slug !== 'lru-cache',
  }),
  section('bucket-8', 'Backtracking', 'prioritized', 72),

  // LRU Cache is intentionally first in this tier at the user's request.
  section('bucket-5-lru-cache', 'Linked List', 'medium', 90, {
    title: 'LRU Cache',
    matches: question => question.slug === 'lru-cache',
  }),
  section('bucket-13-medium-priority', '2-D Dynamic Programming', 'medium', 59, {
    title: '2-D Dynamic Programming · More practice',
    matches: question => question.theme === '2-D Dynamic Programming' && !prioritized2DDpSlugs.has(question.slug),
  }),
  section('bucket-6-medium-priority', 'Trees', 'medium', 54, {
    title: 'Trees · Hard',
    matches: question => question.theme === 'Trees' && question.difficulty === 'Hard',
  }),

  section('bucket-16', 'Math & Geometry', 'not-prioritized', 49),
  section('bucket-9', 'Tries', 'not-prioritized', 40),
  section('bucket-17', 'Bit Manipulation', 'not-prioritized', 35),
  section('bucket-5-not-prioritized', 'Linked List', 'not-prioritized', 30, {
    title: 'Linked List · Hard',
    matches: question => question.theme === 'Linked List' && question.difficulty === 'Hard',
  }),
];

export function sectionForQuestion(question: StudyQuestion): NeetcodeSection | undefined {
  return neetcodeSections.find(candidate => candidate.matches(question));
}

export function classifyQuestionTier(question: StudyQuestion): StudyTier | undefined {
  return sectionForQuestion(question)?.tier;
}

export type PracticePage='main'|'not-prioritized';
export function sectionsForPracticePage(page:PracticePage):readonly NeetcodeSection[]{
  return neetcodeSections.filter(section=>page==='not-prioritized'?section.tier==='not-prioritized':section.tier!=='not-prioritized');
}

// Repeat and Done use the full catalog without study tiers. Share the new
// presentation group while keeping every canonical bucket and question ID intact.
export function sectionsForAllTopics(groups: readonly {title: string; description: string}[]): readonly DisplaySection[] {
  const {relevance: _relevance, ...prefixTopicSection} = prefixPracticeSection;
  return groups.flatMap((group, index) => {
    const topic: DisplaySection = {
      id: 'bucket-' + index, title: group.title, theme: group.title,
      tier: 'prioritized', description: group.description,
      matches: question => question.bucket === index && !prefixPracticeSlugs.has(question.slug),
    };
    return group.title === 'Arrays & Hashing' ? [topic, prefixTopicSection] : [topic];
  });
}
