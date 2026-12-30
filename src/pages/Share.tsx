import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router';
import { campaign, identityQuestions, questions } from '../data';
import { useApp, type Vote } from '../state';
import { Icon } from '../components/icons';

/** Statements to vote on in one pass through the flow. */
const VOTE_COUNT = 7;
const OPEN_COUNT = 3;

const participants = campaign.stats.find((s) => s.label === 'participants')?.value ?? 0;

/** Neighbors' statements to react to: interleave answers across questions so topics vary. */
function buildStatements() {
  const out: { text: string; author: string; color: string; question: string }[] = [];
  const longest = Math.max(...questions.map((q) => q.answers.length));
  for (let i = 0; i < longest; i++) {
    for (const q of questions) {
      const a = q.answers[i];
      if (a) out.push({ ...a, question: q.text });
    }
  }
  return out;
}

type Phase = { kind: 'intro' } | { kind: 'open'; index: number } | { kind: 'vote' } | { kind: 'about' } | { kind: 'done' };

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

/**
 * "Share your thoughts": a landing card with a Start button, then (after joining with
 * email + zip) short responses, votes on neighbors' statements, and optional demographics.
 */
export function Share() {
  const { completeTask, showToast, identityOn, requireAuth } = useApp();
  const hasAbout = identityOn.length > 0;
  const nav = useNavigate();
  const statements = useMemo(buildStatements, []);
  const [phase, setPhase] = useState<Phase>({ kind: 'intro' });
  const [answers, setAnswers] = useState<string[]>(Array(OPEN_COUNT).fill(''));
  const [votes, setVotes] = useState<Vote[]>([]);
  // Statements skipped by reporting them; they don't count as votes.
  const [skipped, setSkipped] = useState(0);

  const close = () => {
    if ((window.history.state?.idx ?? 0) > 0) nav(-1);
    else nav('/');
  };

  useEffect(() => {
    // Escape leaves the flow, unless an overlay is open (it handles its own Escape).
    const h = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.demo-modal, .auth-modal') && close();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [phase.kind]);

  const openQs = questions.slice(0, OPEN_COUNT);
  const voteTotal = Math.min(VOTE_COUNT, statements.length);
  const current = statements[Math.min(votes.length + skipped, statements.length - 1)];

  const start = () =>
    requireAuth({
      fields: ['email', 'zip'],
      title: 'Join the conversation.',
      sub: 'Your email is never shared publicly, and you can delete any data you enter here at any time.',
      cta: 'Join the Conversation',
      onDone: () => setPhase({ kind: 'open', index: 0 }),
    });

  const finish = () => {
    completeTask('share');
    setPhase({ kind: 'done' });
  };

  const afterVotes = () => (hasAbout ? setPhase({ kind: 'about' }) : finish());

  const nextOpen = () => {
    if (phase.kind !== 'open') return;
    if (phase.index < openQs.length - 1) setPhase({ kind: 'open', index: phase.index + 1 });
    else setPhase({ kind: 'vote' });
  };

  const vote = (v: Vote) => {
    const next = [...votes, v];
    setVotes(next);
    if (next.length >= voteTotal || next.length + skipped >= statements.length) afterVotes();
  };

  const report = () => {
    showToast('Thanks — the hosts will review this statement.');
    if (votes.length + skipped + 1 >= statements.length) afterVotes();
    else setSkipped((n) => n + 1);
  };

  // Progress across short responses, votes, and about-you.
  const totalSteps = openQs.length + voteTotal + (hasAbout ? 1 : 0);
  const doneSteps =
    phase.kind === 'open'
      ? phase.index
      : phase.kind === 'vote'
        ? openQs.length + votes.length
        : phase.kind === 'about'
          ? openQs.length + voteTotal
          : totalSteps;

  const label =
    phase.kind === 'open'
      ? `Short response (${phase.index + 1} of ${openQs.length})`
      : phase.kind === 'vote'
        ? `Vote (${voteTotal - votes.length} left)`
        : phase.kind === 'about'
          ? 'About you'
          : 'Thank you';

  const answered = answers.filter((a) => a.trim()).length;

  return (
    <div className="flow-card">
      {phase.kind === 'intro' ? (
        <Intro onStart={start} />
      ) : (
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
            <span className="flow-label">{label}</span>
            <button className="flow-exit" onClick={close}>Exit</button>
          </div>

          <div className="flow-body">
            {phase.kind === 'open' && (
              <section className="flow-step" key={`open-${phase.index}`}>
                <h1 className="flow-q">{openQs[phase.index].text}</h1>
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
                    value={answers[phase.index]}
                    onChange={(e) => setAnswers((a) => a.map((x, i) => (i === phase.index ? e.target.value : x)))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && answers[phase.index].trim()) nextOpen();
                    }}
                  />
                  <div className="flow-input-foot">
                    <button type="button" className="flow-skip" onClick={nextOpen}>Skip</button>
                    <button type="submit" className="btn btn-green" disabled={!answers[phase.index].trim()}>Submit</button>
                  </div>
                </form>
              </section>
            )}

            {phase.kind === 'vote' && (
              <section className="flow-step flow-vote" key={`vote-${votes.length + skipped}`}>
                <div className={`flow-statement ${current.text.length > 150 ? 'long' : current.text.length > 90 ? 'mid' : ''}`}>
                  <h1>“{current.text}”</h1>
                  <div className="flow-author">
                    – <span className="flow-author-dot" style={{ background: current.color }} /> {current.author}
                  </div>
                </div>
                <div className="vote-box">
                  <div className="vote-box-head">
                    <span className="vote-box-label">
                      <span className="vote-box-dot" /> Your response
                    </span>
                    <button className="vote-report" onClick={report}>Report statement</button>
                  </div>
                  <div className="vote-box-btns">
                    {VOTE_BUTTONS.map((v) => (
                      <button key={v.id} className={`vbtn vbtn-${v.id}`} onClick={() => vote(v.id)}>
                        <span className="vbtn-dot" /> {v.label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {phase.kind === 'about' && <AboutYou onNext={finish} />}

            {phase.kind === 'done' && (
              <section className="flow-step flow-done">
                <h1 className="flow-q">Thank you!</h1>
                <p className="flow-note">
                  {answered > 0 ? `You answered ${answered} question${answered === 1 ? '' : 's'} and` : 'You'} voted on{' '}
                  {votes.length} of your neighbors’ statements.
                </p>
                <div className="flow-actions center">
                  <Link to="/canvas" className="btn btn-navy">See the Community Q&amp;A</Link>
                  <Link to="/" className="btn btn-ghost">Back home</Link>
                </div>
              </section>
            )}
          </div>

          <button className="flow-help" onClick={() => showToast('Need a hand? Reply to your confirmation email and a host will help.')}>
            Need Help?
          </button>
        </div>
      )}
    </div>
  );
}
