'use client';

import { PageTitle } from '@/components/app/parts';
import { CVUploadForm } from '@/components/cv/CVUploadForm';
import { useCreateBlankCv } from '@/hooks/useCreateBlankCv';

export default function CVUploadPage() {
  const { createCv, creating } = useCreateBlankCv();
  return (
    <div className="cp-narrow">
      <PageTitle soft="We’ll do the typing." className="mb-11 !justify-center text-center">
        Upload your CV.
      </PageTitle>
      <CVUploadForm />
      <p className="cp-soft mt-7 text-center">
        No file to hand?{' '}
        <button type="button" className="cp-link" disabled={creating} onClick={() => void createCv()}>
          {creating ? 'Opening the editor…' : 'Start a blank CV'}
        </button>
      </p>
    </div>
  );
}
