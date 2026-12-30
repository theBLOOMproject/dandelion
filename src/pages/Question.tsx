import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { C, questions, type Answer } from '../data';
import { useApp } from '../state';
import { Avatar, ScrollStrip } from '../components/ui';
import { StatementCard, type CardGroup } from '../components/InsightCard';
import { authorOf, insightPhrase, type Direction, type Insight, type InsightStatement } from '../content/insights';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Theme tiles cycle through the campaign colors. */
const THEME_TONES = ['green', 'orange', 'orange-light', 'navy', 'pink', 'blue'];

/** Common ground first, then divided, then mixed. */
const directionOrder: Direction[] = ['agree', 'divided', 'mixed'];


function SectionHead({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="qp-head">
      <h2>{title}</h2>
      <p>{sub}</p>
    </div>
  );
}

const insightGroups = (s: InsightStatement): CardGroup[] =>
  Object.entries(s.votes.groups).map(([g, t]) => ({
    label: `Group ${g}`,
    pct: t.agreePct,
    title: `${t.agree} agree, ${t.disagree} disagree, ${t.pass} pass (${t.total} votes)`,
  }));

const answerGroups = (a: Answer): CardGroup[] => a.groups.map((g) => ({ label: g.label, pct: g.pct }));

function InsightBlock({ insight }: { insight: Insight }) {
  const { lead, word, rest } = insightPhrase(insight);
  return (
    <div className="qp-insight" id={`insight-${insight.id}`}>
      <h3>
        {lead} <span className={`qp-word-${insight.direction}`}>{word}</span> {rest}
      </h3>
      <ScrollStrip label={`Statements behind: ${insight.claim}`} className="qp-cards">
        {insight.statements.map((s) => {
          const who = authorOf(s);
          return <StatementCard key={s.id} text={s.text} author={who.name} color={who.color} votes={s.votes.total} groups={insightGroups(s)} />;
        })}
      </ScrollStrip>
    </div>
  );
}

export function Question() {
  const { qid } = useParams();
  const index = Math.max(0, questions.findIndex((x) => x.id === qid));
  const q = questions[index];
  const next = questions[(index + 1) % questions.length];
  const { showToast } = useApp();
  const [filter, setFilter] = useState<string | null>(null);
  useEffect(() => setFilter(null), [q.id]);

  // Links like /canvas/education#insight-education-2 land on that insight.
  const { hash, pathname } = useLocation();
  useEffect(() => {
    if (!hash.startsWith('#insight-')) return;
    const t = window.setTimeout(() => {
      const el = document.getElementById(hash.slice(1));
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el?.classList.add('flash');
    }, 350);
    return () => window.clearTimeout(t);
  }, [hash]);

  const pickTheme = (name: string) => {
    setFilter(name);
    document.getElementById('all-statements')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href.split('#')[0]);
      showToast('Link copied.');
    } catch {
      showToast('Couldn’t copy the link.');
    }
  };

  const shown = useMemo(() => {
    const theme = q.themes.find((t) => t.name === filter);
    return theme ? q.answers.filter((a) => theme.statements.includes(a.id)) : q.answers;
  }, [q, filter]);

  // The most agreed-with participant statements scroll under the title.
  const ticker = useMemo(() => [...q.answers].sort((a, b) => b.agreePct - a.agreePct).slice(0, 6), [q]);

  return (
    <div className="qp">
      <header className="qp-top">
        <div className="qp-bar">
          <Link to="/canvas" viewTransition className="qp-back">
            <svg viewBox="0 0 16 16" aria-hidden><path d="M10 3 5 8l5 5" /></svg>
            Back
          </Link>
          <button className="qp-share" onClick={share}>Share</button>
        </div>
        <h1>{q.text}</h1>
        <div className="qp-actions">
          <Link to="/share" state={{ from: pathname }} className="btn btn-orange qp-join">Join the Conversation</Link>
          <span className="qp-count">
            <span className="qp-stack" aria-hidden>
              {[C.green, C.navy, C.orange].map((c) => <Avatar key={c} color={c} size={18} />)}
            </span>
            {q.participants.toLocaleString()} participants
          </span>
        </div>
      </header>

      <div className="ticker qp-ticker" aria-label="Statements">
        <div className="ticker-track">
          {[...ticker, ...ticker].map((a, i) => (
            <span className="ticker-item" key={i} aria-hidden={i >= ticker.length}>
              <Avatar color={a.color} size={18} />
              <span>“{a.text}”</span>
            </span>
          ))}
        </div>
      </div>

      <div className="qp-body">
        {q.themes.length > 0 && (
          <section className="qp-section">
            <SectionHead title="What are people talking about?" sub={`${plural(q.themes.length, 'Theme')} – click to see statements.`} />
            <ScrollStrip label="Themes" className="qp-themes">
              {q.themes.map((t, i) => (
                <button key={t.name} className={`qp-theme tone-${THEME_TONES[i % THEME_TONES.length]}`} onClick={() => pickTheme(t.name)}>
                  <span className="qp-theme-name">{t.name}</span>
                  <span className="qp-theme-count">
                    {plural(t.statements.length, 'statement')} <span className="strip-go">→</span>
                  </span>
                </button>
              ))}
            </ScrollStrip>
          </section>
        )}

        {q.insights.length > 0 && (
          <section className="qp-section">
            <SectionHead title="What have we learned?" sub={plural(q.insights.length, 'Insight')} />
            {directionOrder.flatMap((d) => q.insights.filter((i) => i.direction === d)).map((i) => (
              <InsightBlock key={i.id} insight={i} />
            ))}
          </section>
        )}

        <section className="qp-section" id="all-statements">
          <SectionHead title="All Statements" sub={plural(q.answers.length, 'Statement')} />
          {q.themes.length > 0 && (
            <div className="qp-pills" role="group" aria-label="Filter by theme">
              <button className={`qp-pill ${filter === null ? 'on' : ''}`} aria-pressed={filter === null} onClick={() => setFilter(null)}>
                All <span>{q.answers.length}</span>
              </button>
              {q.themes.map((t) => (
                <button key={t.name} className={`qp-pill ${filter === t.name ? 'on' : ''}`} aria-pressed={filter === t.name} onClick={() => setFilter(t.name)}>
                  {t.name} <span>{t.statements.length}</span>
                </button>
              ))}
            </div>
          )}
          <div className="qp-grid">
            {shown.map((a) => (
              <StatementCard key={a.id} text={a.text} author={a.author} color={a.color} votes={a.votes} groups={answerGroups(a)} />
            ))}
          </div>
        </section>
      </div>

      <section className="home-cta qp-cta">
        <h2>Add your voice.</h2>
        <p>Share what you think about this question, or keep exploring what your neighbors are saying.</p>
        <div className="qp-cta-actions">
          <Link to="/share" state={{ from: pathname }} className="btn btn-lg btn-orange">Share your thoughts</Link>
          {next.id !== q.id && (
            <Link to={`/canvas/${next.id}`} viewTransition className="btn btn-lg btn-outline-white">Next question →</Link>
          )}
        </div>
      </section>
    </div>
  );
}
