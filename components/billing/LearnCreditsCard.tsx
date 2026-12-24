import { CREDIT_OPERATION_ESTIMATES, JOB_SPECIFIC_CV_RESERVATION_NOTE_CREDITS } from '@/lib/credits/operation-estimates';
import { plainCredits } from '@/lib/plain-usage';

/** Roughly what each thing uses. */
export function LearnCreditsCard() {
  return (
    <section className="px-2 pt-5">
      <h2 className="cp-h2">What things use</h2>
      <p className="cp-soft mb-4 mt-1">About this much. A longer CV or job description uses a little more.</p>
      <ul className="cp-list">
        {CREDIT_OPERATION_ESTIMATES.map((op) => (
          <li key={op.id} className="cp-row">
            <span className="cp-grow">
              <b>{op.label}</b>
              {op.detail ? <span className="cp-small block">{op.detail}</span> : null}
            </span>
            <b className="flex-none">{plainCredits(op.typicalCredits)}</b>
          </li>
        ))}
      </ul>
      <p className="cp-small mt-3 px-1">
        You need about {plainCredits(JOB_SPECIFIC_CV_RESERVATION_NOTE_CREDITS)} credits to start a CV for a job. You only pay for what it
        uses.
      </p>
    </section>
  );
}
