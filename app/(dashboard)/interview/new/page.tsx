import { NewPrep } from '@/components/interview/NewPrep';

export default async function InterviewNewPage({ searchParams }: { searchParams: Promise<{ job?: string }> }) {
  const { job } = await searchParams;
  return <NewPrep kind="job" jobId={job} />;
}
