import Link from 'next/link';
import { Ring } from '@/components/app/parts';
import { TemplateThumbnail } from '@/components/cv/TemplateThumbnail';
import { TEMPLATE_CONFIGS, VISIBLE_TEMPLATE_IDS } from '@/src/config/templateConfig';
import type { TemplateId } from '@/src/types/cv.types';

const LOOKS: [TemplateId, string][] = [
  ['classic', '#2563EB'],
  ['midnight-pro', '#4F8EF7'],
  ['creative', '#A8264E'],
  ['executive', '#20242C'],
  ['ocean-slate', '#00C9A7'],
  ['minimal', '#0F766E'],
  ['golden-hour', '#F0B429'],
  ['academic', '#6D3FD1'],
  ['technical', '#2563EB'],
];

const JOBS = [
  { name: 'Fernhill', role: 'Senior product designer', stage: 'Interview Thursday', tone: 'dark' },
  { name: 'Halden Studio', role: 'Design lead', stage: 'Offer', tone: 'green' },
  { name: 'Parcelwise', role: 'Product designer', stage: 'Applied' },
  { name: 'Tidemark', role: 'Product designer', stage: 'Saved' },
];

const ASKS = [
  ['Tell me about a time you disagreed with an engineer.', 'Working with others'],
  ['How would you make a hard form easier?', 'Your craft'],
  ['How do you know a design worked?', 'Results'],
];

export function Landing() {
  return (
    <main>
      <section className="site-wrap land-hero">
        <div className="cp-rise">
          <h1>
            Get the interview.
            <span>Then get the job.</span>
          </h1>
          <p className="land-hero-lead">
            Paste a job. CareerPulse shapes your CV to fit it and helps you prepare.
          </p>
          <Link href="/register" className="cp-btn" data-kind="blue" data-size="big">
            Start free
          </Link>
          <p className="cp-small mt-3.5">No card needed. 50 AI credits to start.</p>
        </div>
        <div className="land-stage" aria-hidden>
          <div className="land-stage-page">
            <div className="cp-sheet">
              <TemplateThumbnail templateId="modern" accent="#2563EB" name="Sample CV" className="shadow-none" />
            </div>
          </div>
          <div className="land-score">
            <Ring value={88} size={110} track="#eceef2" />
            <p>Great match</p>
          </div>
        </div>
      </section>

      <section className="site-section" id="features">
        <div className="site-wrap">
          <h2 className="site-h2 cp-scroll-in">
            It reads the job.
            <span>So your CV speaks to it.</span>
          </h2>
          <div className="land-pair">
            <div className="cp-panel">
              <h3>The job advert</h3>
              <blockquote>
                We’re looking for someone to <mark>lead a small design team</mark>, work closely with{' '}
                <mark>engineers</mark> and make <mark>complex care</mark> simple for patients.
              </blockquote>
            </div>
            <div className="cp-panel" data-tone="dark">
              <h3>Your CV</h3>
              <ul>
                <li className="cp-scroll-in">Led a team of three designers at Oakline Bank.</li>
                <li className="cp-scroll-in">Built a component library with engineers.</li>
                <li className="cp-scroll-in">Designed the booking app for Medley Health clinics.</li>
              </ul>
            </div>
          </div>
          <p className="cp-lead mt-6">
            It only uses what’s in your own history. You see every change, and you can undo any of them.
          </p>
        </div>
      </section>

      <section className="site-section" id="templates">
        <div className="site-wrap">
          <h2 className="site-h2 cp-scroll-in">
            {VISIBLE_TEMPLATE_IDS.length} looks.
            <span>One set of words.</span>
          </h2>
        </div>
        <ul className="land-strip">
          {LOOKS.map(([id, accent]) => (
            <li key={id}>
              <div className="cp-sheet">
                <TemplateThumbnail
                  templateId={id}
                  accent={accent}
                  name={TEMPLATE_CONFIGS[id].label}
                  className="shadow-none"
                />
              </div>
              <p>{TEMPLATE_CONFIGS[id].label}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="site-wrap site-section" style={{ paddingTop: 110 }}>
        <h2 className="site-h2 cp-scroll-in">
          Know where you stand.
          <span>With every job.</span>
        </h2>
        <ul className="land-jobs">
          {JOBS.map((job) => (
            <li key={job.name} className="cp-scroll-in">
              <div>
                <h3>{job.name}</h3>
                <p className="cp-soft">{job.role}</p>
              </div>
              <span className="land-stage-pill" data-tone={job.tone}>
                {job.stage}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="site-section px-4" id="interview">
        <div className="land-practise">
          <h2 className="site-h2">
            Practise out loud.
            <span>Walk in calm.</span>
          </h2>
          <p>
            Likely questions for that exact job, quick quizzes, and a mock interview that tells you what to
            polish.
          </p>
          <ul className="land-asks">
            {ASKS.map(([question, kind]) => (
              <li key={question} className="cp-scroll-in">
                <h3>{question}</h3>
                <span>{kind}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="site-wrap land-end">
        <h2 className="site-h2 cp-scroll-in" data-size="big">
          Your next job
          <span>starts with one paste.</span>
        </h2>
        <div>
          <Link href="/register" className="cp-btn" data-kind="blue" data-size="big">
            Start free
          </Link>
          <Link href="/pricing" className="cp-btn" data-size="big">
            See prices
          </Link>
        </div>
      </section>
    </main>
  );
}
