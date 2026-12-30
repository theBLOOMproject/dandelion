import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router';
import { campaign, identityQuestions, questions, type Answer } from '../data';
import { useApp, type Vote } from '../state';
import { Icon } from '../components/icons';
import { VoteGlyph } from '../components/ui';
import { ShareReport } from './ShareReport';

/** Statements to vote on in one pass through the flow. */
const VOTE_COUNT = 7;
const OPEN_COUNT = 3;

const participants = campaign.stats.find((s) => s.label === 'participants')?.value ?? 0;

/** Neighbors' statements to react to: interleave answers across questions so topics vary. */
function buildStatements() {
  const out: (Answer & { question: string })[] = [];
  const longest = Math.max(...questions.map((q) => q.answers.length));
  for (let i = 0; i < longest; i++) {
    for (const q of questions) {
      const a = q.answers[i];
      if (a) out.push({ ...a, question: q.text });
    }
  }
  return out;
}

function Check() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden>
      <path d="M2.5 6.2l2.3 2.3 4.7-5" />
    </svg>
  );
}

/** Landing card: what this is, a Start button, and the campaign description below the fold. */
function Intro({ onStart }: { onStart(): void }) {
  const aboutRef = useRef<HTMLElement>(null);
  const nav = useNavigate();
  // Opened from a question page ("Join the Conversation"): offer the way back there instead of home.
  const from = (useLocation().state as { from?: string } | null)?.from;
  const goBack = (e: MouseEvent) => {
    if ((window.history.state?.idx ?? 0) > 0) {
      e.preventDefault();
      nav(-1);
    }
  };
  return (
    <div className="flow-intro">
      {/* The fold: title, Start and the "Learn more" globe fill exactly one screen. */}
      <div className="flow-fold">
      <div className="flow-hero">
        <h1>{campaign.title}</h1>
        <p>
          See how your thoughts compare with that of <b>{participants.toLocaleString()} others</b> in {campaign.location},
          and shape the future of this issue.
        </p>
        <button className="btn btn-green flow-start" onClick={onStart}>Start</button>
        {from ? (
          <Link to={from} className="flow-home" onClick={goBack}>Go Back</Link>
        ) : (
          <Link to="/" className="flow-home">Go Home</Link>
        )}
      </div>
      <button className="flow-arc" onClick={() => aboutRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
        <span>Learn more</span>
        <svg viewBox="0 0 56 28" aria-hidden>
          <path d="M2 4l26 12L54 4" />
          <path d="M2 14l26 12 26-12" />
        </svg>
      </button>
      </div>
      <section className="flow-about" ref={aboutRef}>
        <h2>What is this campaign about?</h2>
        {[campaign.about, ...campaign.aboutMore].map((p) => (
          <p key={p}>{p}</p>
        ))}
      </section>
    </div>
  );
}

/** Demographic questions the host selected. All visible at once; each optional; options open in an overlay. */
function AboutYou({ onNext }: { onNext(): void }) {
  const { identityOn, demographics, setDemographic } = useApp();
  const qs = identityQuestions.filter((q) => identityOn.includes(q.id));
  const [open, setOpen] = useState<string | null>(null);
  const q = qs.find((x) => x.id === open);

  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open]);

  const pick = (value: string | null) => {
    if (q) setDemographic(q.id, value);
    setOpen(null);
  };

  return (
    <section className="flow-step">
      <h1 className="flow-q">Tell us a bit more about you.</h1>
      <p className="flow-note">
        This information helps make sure this conversation represents everyone in the region. Nothing you share can be
        seen by the public or the hosts.
      </p>
      <div className="demo-grid">
        {qs.map((x) => {
          const a = demographics[x.id];
          return (
            <button key={x.id} className={`demo-card ${a ? 'on' : ''}`} onClick={() => setOpen(x.id)}>
              <span className="demo-icon"><Icon name={x.icon ?? 'person'} size={22} /></span>
              <span className="demo-text">
                <b>{a ?? x.title}</b>
                <small>{a ? 'Click to change' : 'Not declared'}</small>
              </span>
            </button>
          );
        })}
      </div>
      <div className="flow-actions">
        <button className="btn btn-green" onClick={onNext}>Finish</button>
      </div>

      {q &&
        createPortal(
          <div className="modal-scrim demo-scrim" onClick={() => setOpen(null)}>
            <div className="modal demo-modal" role="dialog" aria-label={q.title} onClick={(e) => e.stopPropagation()}>
              <div className="demo-modal-head">
                <Icon name={q.icon ?? 'person'} size={24} />
                <h2>{q.title}</h2>
                <button className="demo-close" onClick={() => setOpen(null)} aria-label="Close">
                  <svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" /></svg>
                </button>
              </div>
              <div className="demo-options">
                {q.options.map((o) => (
                  <button key={o} className={`demo-opt ${demographics[q.id] === o ? 'on' : ''}`} onClick={() => pick(o)}>
                    {o}
                    {demographics[q.id] === o && <Check />}
                  </button>
                ))}
              </div>
              {demographics[q.id] && (
                <button className="demo-clear" onClick={() => pick(null)}>Clear my answer</button>
              )}
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}

const VOTE_BUTTONS: { id: Vote; label: string }[] = [
  { id: 'agree', label: 'Agree' },
  { id: 'disagree', label: 'Disagree' },
  { id: 'unsure', label: 'Unsure' },
];

/** How long the vote split stays up before the next statement. */
const REVEAL_MS = 1800;

type VoteStatement = ReturnType<typeof buildStatements>[number];
export type VoteRecord = { statement: VoteStatement; vote: Vote };

function RespondIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden>
      <path d="M10 3.2c4.3 0 7.4 2.7 7.4 6s-3.1 6-7.4 6c-.9 0-1.8-.1-2.6-.4L3.6 16.4l1.1-3.3C3.4 12 2.6 10.7 2.6 9.2c0-3.3 3.1-6 7.4-6z" />
    </svg>
  );
}

function VoteIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden>
      <circle cx="10" cy="10" r="7.6" />
      <path className="tab-check" d="M6.8 10.2l2.2 2.2 4.3-4.6" />
    </svg>
  );
}

/** The buttons, then the same three containers resized to how everyone else voted. */
function VoteBox({ statement, picked, onVote, onReport }: {
  statement: VoteStatement; picked: Vote | null; onVote(v: Vote): void; onReport(): void;
}) {
  const pct: Record<Vote, number> = { agree: statement.agreePct, disagree: statement.disagreePct, unsure: statement.passPct };
  return (
    <div className={`vote-box ${picked ? 'revealed' : ''}`}>
      <div className="vote-box-head">
        <span className="vote-box-label">
          <span className="vote-box-dot" /> {picked ? 'All responses' : 'Your response'}
        </span>
        <button className="vote-report" onClick={onReport} disabled={!!picked}>Report statement</button>
      </div>
      <div className="vote-box-btns" aria-live="polite">
        {VOTE_BUTTONS.map((v) => (
          <button
            key={v.id}
            className={`vbtn vbtn-${v.id} ${picked === v.id ? 'picked' : picked ? 'other' : ''}`}
            style={picked ? { flexGrow: Math.max(pct[v.id], 1) } : undefined}
            onClick={() => onVote(v.id)}
            disabled={!!picked}
            aria-label={picked ? `${v.label}: ${pct[v.id]}%` : v.label}
          >
            <VoteGlyph vote={v.id} /> {picked ? `${pct[v.id]}%` : v.label}
          </button>
        ))}
      </div>
    </div>
  );
}

type Step = 'respond' | 'vote' | 'about' | 'report';

/**
 * "Share your thoughts": a landing card with a Start button, then (after joining with
 * email + zip) short responses and votes on neighbors' statements, which you can flip
 * between, optional demographics, and a personal report at the end.
 */
export function Share() {
  const { completeTask, showToast, identityOn, requireAuth } = useApp();
  const hasAbout = identityOn.length > 0;
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const statements = useMemo(buildStatements, []);
  const [step, setStep] = useState<Step | null>(null);
  const [openIndex, setOpenIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>(Array(OPEN_COUNT).fill(''));
  const [records, setRecords] = useState<VoteRecord[]>([]);
  const [picked, setPicked] = useState<Vote | null>(null);
  const [aboutSeen, setAboutSeen] = useState(false);
  // Statements skipped by reporting them; they don't count as votes.
  const [skipped, setSkipped] = useState(0);

  const close = () => {
    if ((window.history.state?.idx ?? 0) > 0) nav(-1);
    else nav(from ?? '/');
  };

  useEffect(() => {
    // Escape leaves the flow, unless an overlay is open (it handles its own Escape).
    const h = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.demo-modal, .auth-modal') && close();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step]);

  const openQs = questions.slice(0, OPEN_COUNT);
  const voteTotal = Math.min(VOTE_COUNT, statements.length);
  const seen = records.length + skipped;
  const current = statements[Math.min(seen, statements.length - 1)];
  const respondDone = openIndex >= openQs.length;
  const voteDone = records.length >= voteTotal || seen >= statements.length;

  const start = () =>
    requireAuth({
      fields: ['email', 'zip'],
      title: 'Join the conversation.',
      sub: 'Your email is never shared publicly, and you can delete any data you enter here at any time.',
      cta: 'Join the Conversation',
      onDone: () => setStep('respond'),
    });

  const toReport = () => {
    completeTask('share');
    setStep('report');
  };

  /** "Done", or running out of both: about-you once (if the host asks it), then the report. */
  const done = () => {
    setPicked(null); // a vote still showing its split doesn't pull you back to voting
    if (hasAbout && !aboutSeen) {
      setAboutSeen(true);
      setStep('about');
    } else toReport();
  };

  const nextOpen = () => {
    const n = openIndex + 1;
    setOpenIndex(n);
    if (n >= openQs.length) voteDone ? done() : setStep('vote');
  };

  // A vote shows the split for a moment, then counts and moves on.
  useEffect(() => {
    if (!picked) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => {
      const next = [...records, { statement: current, vote: picked }];
      setRecords(next);
      setPicked(null);
      const out = next.length >= voteTotal || next.length + skipped >= statements.length;
      if (out) respondDone ? done() : setStep('respond');
    }, reduce ? REVEAL_MS / 2 : REVEAL_MS);
    return () => window.clearTimeout(t);
  }, [picked]); // eslint-disable-line react-hooks/exhaustive-deps

  const report = () => {
    showToast('Thanks — the hosts will review this statement.');
    setSkipped((n) => n + 1);
    if (seen + 1 >= statements.length) respondDone ? done() : setStep('respond');
  };

  // Progress across short responses, votes, and about-you.
  const totalSteps = openQs.length + voteTotal + (hasAbout ? 1 : 0);
  const doneSteps =
    step === 'report' ? totalSteps : Math.min(openIndex, openQs.length) + records.length + (aboutSeen && step !== 'about' ? 1 : 0);

  if (!step) {
    return (
      <div className="flow-card">
        <Intro onStart={start} />
      </div>
    );
  }

  return (
    <div className="flow-card">
      <div className="flow">
        <div
          className="flow-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={totalSteps}
          aria-valuenow={doneSteps}
          style={{ ['--p' as string]: Math.max(0.04, doneSteps / totalSteps) }}
        />
        <div className="flow-head">
          {step === 'report' ? (
            <>
              <span className="flow-label">Summary</span>
              <button className="flow-exit" onClick={close}>{from ? 'Go Back' : 'Back Home'}</button>
            </>
          ) : step === 'about' ? (
            // Past responding and voting: no way back to them, just finish.
            <>
              <span className="flow-label">About you</span>
              <button className="flow-done-btn" onClick={toReport}>Finish</button>
            </>
          ) : (
            <>
              <div className="flow-tabs" role="tablist">
                <button role="tab" aria-selected={step === 'respond'} className={`flow-tab ${step === 'respond' ? 'on' : ''}`} onClick={() => setStep('respond')}>
                  <RespondIcon /> Respond
                </button>
                <button role="tab" aria-selected={step === 'vote'} className={`flow-tab ${step === 'vote' ? 'on' : ''}`} onClick={() => setStep('vote')}>
                  <VoteIcon /> Vote
                </button>
              </div>
              <button className="flow-done-btn" onClick={done}>Done</button>
            </>
          )}
        </div>

        <div className="flow-body">
          {step === 'respond' && !respondDone && (
            <section className="flow-step" key={`open-${openIndex}`}>
              <h1 className="flow-q">{openQs[openIndex].text}</h1>
              <form
                className="flow-input"
                onSubmit={(e) => {
                  e.preventDefault();
                  nextOpen();
                }}
              >
                <textarea
                  autoFocus
                  rows={3}
                  placeholder="Share an opinion, statement, or other perspective."
                  value={answers[openIndex]}
                  onChange={(e) => setAnswers((a) => a.map((x, i) => (i === openIndex ? e.target.value : x)))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && answers[openIndex].trim()) nextOpen();
                  }}
                />
                <div className="flow-input-foot">
                  <button type="button" className="flow-skip" onClick={nextOpen}>Skip</button>
                  <button type="submit" className="btn btn-green" disabled={!answers[openIndex].trim()}>Submit</button>
                </div>
              </form>
            </section>
          )}

          {step === 'respond' && respondDone && (
            <CaughtUp
              title="You’ve answered every question."
              note={voteDone ? 'Tap Done to see your results.' : 'Vote on your neighbors’ statements next.'}
              action={voteDone ? { label: 'See your results', onClick: done } : { label: 'Start voting', onClick: () => setStep('vote') }}
            />
          )}

          {step === 'vote' && !voteDone && (
            <section className="flow-step flow-vote" key={`vote-${seen}`}>
              <div className={`flow-statement ${current.text.length > 150 ? 'long' : current.text.length > 90 ? 'mid' : ''}`}>
                <h1>“{current.text}”</h1>
                <div className="flow-author">
                  – <span className="flow-author-dot" style={{ background: current.color }} /> {current.author}
                </div>
              </div>
              <VoteBox statement={current} picked={picked} onVote={(v) => !picked && setPicked(v)} onReport={report} />
            </section>
          )}

          {step === 'vote' && voteDone && (
            <CaughtUp
              title="You’ve voted on every statement."
              note={respondDone ? 'Tap Done to see your results.' : 'Add your own thoughts next.'}
              action={respondDone ? { label: 'See your results', onClick: done } : { label: 'Start responding', onClick: () => setStep('respond') }}
            />
          )}

          {step === 'about' && <AboutYou onNext={toReport} />}

          {step === 'report' && <ShareReport records={records} answers={answers} questions={openQs.map((q) => q.text)} />}
        </div>

        <button className="flow-help" onClick={() => showToast('Need a hand? Reply to your confirmation email and a host will help.')}>
          Need Help?
        </button>
      </div>
    </div>
  );
}

function CaughtUp({ title, note, action }: { title: string; note: string; action: { label: string; onClick(): void } }) {
  return (
    <section className="flow-step flow-done">
      <h1 className="flow-q">{title}</h1>
      <p className="flow-note">{note}</p>
      <div className="flow-actions center">
        <button className="btn btn-green" onClick={action.onClick}>{action.label}</button>
      </div>
    </section>
  );
}
