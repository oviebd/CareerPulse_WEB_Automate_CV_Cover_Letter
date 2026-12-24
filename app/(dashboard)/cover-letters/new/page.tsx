import { NewLetter } from '@/components/cover-letter/NewLetter';

export default async function NewCoverLetterPage({ searchParams }: { searchParams: Promise<{ source?: string }> }) {
  const { source } = await searchParams;
  return <NewLetter start={source === 'scratch' ? 'blank' : 'job'} />;
}
