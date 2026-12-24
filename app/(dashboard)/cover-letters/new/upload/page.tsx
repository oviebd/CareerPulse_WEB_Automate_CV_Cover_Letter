import Link from 'next/link';
import { PageTitle } from '@/components/app/parts';
import { CoverLetterUploadForm } from '@/components/cover-letter/CoverLetterUploadForm';

export default function CoverLetterUploadPage() {
  return (
    <div className="cp-narrow">
      <PageTitle soft="Then make it look its best." className="mb-11 !justify-center text-center">
        Upload your letter.
      </PageTitle>
      <CoverLetterUploadForm />
      <p className="cp-soft mt-7 text-center">
        No file to hand?{' '}
        <Link href="/cover-letters/new" className="cp-link">
          Write a new letter
        </Link>
      </p>
    </div>
  );
}
