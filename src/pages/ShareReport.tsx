import { useState } from 'react';
import { Link } from 'react-router';
import { useApp, type Vote } from '../state';
import { ScrollStrip, VoteGlyph } from '../components/ui';
import { level } from '../components/InsightCard';
import type { VoteRecord } from './Share';

/** What most voters did on a statement, if more than half went one way. */
function majorityOf(r: VoteRecord): Vote | null {
  if (r.statement.agreePct > 50) return 'agree';
  if (r.statement.disagreePct > 50) return 'disagree';
  return null;
}

const voteWord: Record<Vote, string> = { agree: 'Agree', disagree: 'Disagree', unsure: 'Unsure' };

function ResultCard({ r }: { r: VoteRecord }) {
  const pct = r.statement.agreePct;
  return (
    <article className="rcard">
      <p>“{r.statement.text}”</p>
      <div className={`rcard-band lvl-${level(pct)}`}>
        {pct}% agree
      </div>
    </article>
  );
}

function VoteDot({ vote, label }: { vote: Vote | null; label: string }) {
  return (
    <span className={`rdot ${vote ? `rdot-${vote}` : 'rdot-none'}`} title={label} role="img" aria-label={label}>
      {vote && <VoteGlyph vote={vote} className="rdot-icon" />}
    </span>
  );
}

/** The personal report at the end of the share flow: how your votes compare, then everything you added. */
export function ShareReport({ records, answers, questions }: { records: VoteRecord[]; answers: string[]; questions: string[] }) {
  const { showToast } = useApp();
  const decided = records.filter((r) => r.vote !== 'unsure' && majorityOf(r));
  const aligned = decided.filter((r) => r.vote === majorityOf(r));
  const standout = decided.filter((r) => r.vote !== majorityOf(r));
  const responses = answers.map((a, i) => ({ q: questions[i], a: a.trim() })).filter((x) => x.a);
  const [tab, setTab] = useState<'responses' | 'votes'>(records.length || !responses.length ? 'votes' : 'responses');

  const invite = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/`);
      showToast('Link copied. Send it to a friend!');
    } catch {
      showToast('Couldn’t copy the link.');
    }
  };

  return (
    <section className="flow-step report">
      <div className="report-hero">
        <div className="report-art" aria-hidden>
          <span className="report-sun" />
          {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className={`report-moon m${i}`} />)}
        </div>
        <h1>Your Results</h1>
        <p>Invite your friends to see how they compare!</p>
        <div className="report-ctas">
          <button className="btn btn-green" onClick={invite}>Invite your friends</button>
          <Link to="/events" className="btn btn-navy">Join an Event</Link>
        </div>
      </div>

      {decided.length > 0 && (
        <div className="report-block">
          <h2>
            <em>{aligned.length} of your {decided.length} votes</em> aligned with the consensus view.
          </h2>
          <p>Statements where your vote went the same way as most of your neighbors’.</p>
          {aligned.length > 0 && (
            <ScrollStrip label="Votes with the consensus" className="report-strip">
              {aligned.map((r) => <ResultCard key={r.statement.id} r={r} />)}
            </ScrollStrip>
          )}
        </div>
      )}

      {standout.length > 0 && (
        <div className="report-block">
          <h2>Here’s where you <em>stand out:</em></h2>
          <p>
            {standout.length} statement{standout.length === 1 ? '' : 's'} where your vote went against the majority opinion.
            Good areas for further conversation!
          </p>
          <ScrollStrip label="Votes against the majority" className="report-strip">
            {standout.map((r) => <ResultCard key={r.statement.id} r={r} />)}
          </ScrollStrip>
        </div>
      )}

      <div className="report-all">
        <h2>All Contributions</h2>
        <div className="report-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'responses'} className={tab === 'responses' ? 'on' : ''} onClick={() => setTab('responses')}>
            Responses <span>{responses.length}</span>
          </button>
          <button role="tab" aria-selected={tab === 'votes'} className={tab === 'votes' ? 'on' : ''} onClick={() => setTab('votes')}>
            Votes <span>{records.length}</span>
          </button>
        </div>

        {tab === 'votes' &&
          (records.length ? (
            <ul className="report-list">
              <li className="report-legend" aria-hidden>
                <span />
                <span>You</span>
                <span>Most people</span>
              </li>
              {records.map((r) => {
                const m = majorityOf(r);
                return (
                  <li key={r.statement.id}>
                    <p>“{r.statement.text}”</p>
                    <VoteDot vote={r.vote} label={`You: ${voteWord[r.vote]}`} />
                    <VoteDot vote={m} label={m ? `Most people: ${voteWord[m]}` : 'No clear majority'} />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="report-empty">You didn’t vote on any statements this time.</p>
          ))}

        {tab === 'responses' &&
          (responses.length ? (
            <ul className="report-list report-responses">
              {responses.map((x) => (
                <li key={x.q}>
                  <small>{x.q}</small>
                  <p>“{x.a}”</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="report-empty">You didn’t write any responses this time.</p>
          ))}
      </div>
    </section>
  );
}
