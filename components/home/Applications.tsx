'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { useToast } from '@/components/ui/toast';
import { useUpdateApplicationStatus } from '@/hooks/useTracker';
import { STAGES, documentsLine, nextStep, stageOf, type StageId } from '@/lib/home';
import type { Job, JobStatus } from '@/types/database';

type Move = (job: Job, stage: StageId) => void;

const VIEW_KEY = 'home-applications-view';

const stageLabel = (id: StageId) => STAGES.find((s) => s.id === id)!.label;

function StageOptions() {
  return STAGES.map((s) => (
    <option key={s.id} value={s.id}>
      {s.label}
    </option>
  ));
}

function List({ jobs, onMove, onOpen }: { jobs: Job[]; onMove: Move; onOpen: (job: Job) => void }) {
  const [filter, setFilter] = useState<StageId | 'all'>('all');
  const now = new Date();
  const shown = filter === 'all' ? jobs : jobs.filter((j) => stageOf(j.status) === filter);
  const filters: { id: StageId | 'all'; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: jobs.length },
    ...STAGES.map(({ id, label }) => ({
      id,
      label,
      count: jobs.filter((j) => stageOf(j.status) === id).length,
    })),
  ];
  return (
    <>
      <div className="home-filters" role="group" aria-label="Filter by stage">
        {filters.map((f) => (
          <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
            {f.label} {f.count}
          </button>
        ))}
      </div>
      <ul className="home-list">
        {shown.map((job) => {
          const stage = stageOf(job.status);
          return (
            <li key={job.id} className="home-row">
              <span className="home-mono" aria-hidden>
                {job.company_name.trim()[0] ?? '?'}
              </span>
              <button type="button" className="home-job" onClick={() => onOpen(job)}>
                <b>{job.job_title}</b>
                <span>{job.company_name}</span>
              </button>
              <span className="home-next">{nextStep(job, now)}</span>
              <span className="home-docs">{documentsLine(job)}</span>
              <label className="home-stage">
                <span className="home-dot" data-stage={stage} aria-hidden />
                <select
                  aria-label={`Stage of ${job.job_title}, ${job.company_name}`}
                  value={stage}
                  onChange={(e) => onMove(job, e.target.value as StageId)}
                >
                  <StageOptions />
                </select>
              </label>
            </li>
          );
        })}
        {shown.length === 0 ? <li className="home-none">Nothing at this stage yet.</li> : null}
      </ul>
    </>
  );
}

function CardText({ job }: { job: Job }) {
  return (
    <>
      <b>{job.job_title}</b>
      <span>{job.company_name}</span>
    </>
  );
}

function BoardCard({ job, onMove, onOpen }: { job: Job; onMove: Move; onOpen: (job: Job) => void }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: job.id });
  return (
    <div ref={setNodeRef} className="home-card" data-dragging={isDragging || undefined}>
      <button
        type="button"
        className="home-card-name"
        {...listeners}
        {...attributes}
        onClick={() => onOpen(job)}
      >
        <CardText job={job} />
      </button>
      <select
        aria-label={`Move ${job.job_title}, ${job.company_name}`}
        value=""
        onChange={(e) => onMove(job, e.target.value as StageId)}
      >
        <option value="">Move to…</option>
        <StageOptions />
      </select>
    </div>
  );
}

function BoardColumn({
  id,
  jobs,
  onMove,
  onOpen,
}: {
  id: StageId;
  jobs: Job[];
  onMove: Move;
  onOpen: (job: Job) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <section ref={setNodeRef} className="home-column" data-over={isOver || undefined}>
      <h3>
        <span className="home-dot" data-stage={id} aria-hidden />
        {stageLabel(id)} <span>{jobs.length}</span>
      </h3>
      {jobs.map((job) => (
        <BoardCard key={job.id} job={job} onMove={onMove} onOpen={onOpen} />
      ))}
    </section>
  );
}

function Board({ jobs, onMove, onOpen }: { jobs: Job[]; onMove: Move; onOpen: (job: Job) => void }) {
  const [dragged, setDragged] = useState<Job | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 5 } }),
    // Enter opens the job, Space picks the card up.
    useSensor(KeyboardSensor, { keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] } })
  );
  return (
    <DndContext
      sensors={sensors}
      onDragStart={({ active }) => setDragged(jobs.find((j) => j.id === active.id) ?? null)}
      onDragCancel={() => setDragged(null)}
      onDragEnd={({ over }) => {
        if (dragged && over) onMove(dragged, over.id as StageId);
        setDragged(null);
      }}
    >
      <div className="home-board-scroll">
        <div className="home-board">
          {STAGES.map((s) => (
            <BoardColumn
              key={s.id}
              id={s.id}
              jobs={jobs.filter((j) => stageOf(j.status) === s.id)}
              onMove={onMove}
              onOpen={onOpen}
            />
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={{ duration: 260, easing: 'cubic-bezier(.22,1,.36,1)' }}>
        {dragged ? (
          <div className="home-card" data-lifted>
            <div className="home-card-name">
              <CardText job={dragged} />
            </div>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

/** Every job someone is after, as a list or a board. */
export function Applications({
  jobs,
  loading,
  failed,
  onRetry,
  onAdd,
}: {
  jobs: Job[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onAdd: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { mutate } = useUpdateApplicationStatus();
  const [view, setView] = useState<'list' | 'board'>('list');
  const open = (job: Job) => router.push(`/applications/${job.id}`);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(VIEW_KEY) === 'board') setView('board');
    } catch {
      /* storage is blocked: start with the list */
    }
  }, []);
  const pickView = (next: 'list' | 'board') => {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* the choice lasts until the page is closed */
    }
  };

  const setStatus = (id: string, status: JobStatus, done?: () => void) =>
    mutate(
      { id, status },
      {
        onSuccess: done,
        onError: () => toast('That move wasn’t saved. Please try again.', 'error'),
      }
    );
  const move: Move = (job, stage) => {
    if (stageOf(job.status) === stage) return;
    const target = STAGES.find((s) => s.id === stage)!;
    setStatus(job.id, target.status, () =>
      toast(`Moved to ${target.label}`, 'success', {
        label: 'Undo',
        onClick: () => setStatus(job.id, job.status),
      })
    );
  };

  const active = useMemo(() => jobs.filter((j) => stageOf(j.status) !== 'closed').length, [jobs]);
  const summary = loading
    ? 'One moment…'
    : failed
      ? 'We couldn’t load them.'
      : jobs.length === 0
        ? 'They’ll all live here.'
        : active === 0
          ? 'None in progress.'
          : `${active} in progress.`;

  return (
    <section className="home-apps" aria-labelledby="home-apps-title">
      <div className="home-apps-in">
        <div className="home-apps-head cp-scroll-in">
          <h2 id="home-apps-title">
            Your applications.
            <br />
            <span>{summary}</span>
          </h2>
          {jobs.length > 0 ? (
            <div className="cp-seg" role="group" aria-label="View">
              <button type="button" aria-pressed={view === 'list'} onClick={() => pickView('list')}>
                List
              </button>
              <button type="button" aria-pressed={view === 'board'} onClick={() => pickView('board')}>
                Board
              </button>
            </div>
          ) : null}
        </div>

        {jobs.length > 0 ? (
          view === 'list' ? (
            <List jobs={jobs} onMove={move} onOpen={open} />
          ) : (
            <Board jobs={jobs} onMove={move} onOpen={open} />
          )
        ) : loading ? (
          <div className="home-list" aria-hidden>
            {[0, 1, 2].map((i) => (
              <div key={i} className="home-row-loading" />
            ))}
          </div>
        ) : (
          <div className="home-list home-empty">
            <p>
              {failed
                ? 'Check your connection, then try again.'
                : 'Create an application above, or add a job you’ve already applied to.'}
            </p>
            <button type="button" className="cp-btn" onClick={failed ? onRetry : onAdd}>
              {failed ? 'Try again' : 'Add a job'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
