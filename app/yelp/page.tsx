import type {Metadata} from 'next';
import YelpPractice from './yelp-practice';
import '../google-top-50/google-top50.css';

export const metadata:Metadata={
  title:'Yelp | Coding Practice',
  description:'Yelp-tagged LeetCode questions with clear source windows, difficulty, and shared practice tracking.',
};

export default function Page(){return <YelpPractice/>;}
