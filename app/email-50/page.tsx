import type {Metadata} from 'next';
import CommonPractice from '../common-50/common-practice';
import '../common-50/common-practice.css';

export const metadata:Metadata={
  title:'Email 50 | Coding Practice',
  description:'Your emailed Common 50 practice list, with completed questions hidden and shared progress tracking.',
};

export default function Page(){return <CommonPractice variant="email"/>;}
