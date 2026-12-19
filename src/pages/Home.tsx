import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { C, campaign, hosts, posts, ticker, type Post } from '../data';
import { useApp } from '../state';
import { Avatar, Hero } from '../components/ui';
import { Icon } from '../components/icons';
import { insights, type Insight } from '../content/insights';
import { DirectionIcon, directionLabel } from '../components/InsightCard';

function Ticker() {
  const items = [...ticker, ...ticker];
  return (
    <div className="ticker" aria-label="Recent statements">
      <div className="ticker-track">
        {items.map((t, i) => (
          <Link to="/canvas" viewTransition className="ticker-item" key={i} aria-hidden={i >= ticker.length}>
            <Avatar color={t.color} size={18} />
            <span>“{t.text}”</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function WhatYouCanDo() {
  const { following, follow, lastThought } = useApp();
  const nav = useNavigate();
  const steps = [
    { label: 'Sign up for updates.', done: following, act: follow, color: C.orangeLight },
    { label: 'Share your thoughts and questions.', done: !!lastThought, act: () => nav('/canvas', { viewTransition: true }), color: C.green },
    { label: 'Join a facilitated conversation.', done: false, act: () => nav('/events', { viewTransition: true }), color: C.navy },
  ];
  const active = Math.max(0, steps.findIndex((s) => !s.done));
  return (
    <section className="wycd">
      <div className="wycd-art">
        <span className="wycd-blob" style={{ background: steps[active].color }} />
      </div>
      <div className="wycd-body">
        <div className="label">What you can do</div>
        <ol className="steps">
          {steps.map((s, i) => (
            <li key={s.label}>
              <button
                className={`step ${i === active ? 'active' : s.done ? 'done' : 'todo'}`}
                onClick={s.act}
                style={{ ['--step' as string]: s.color }}
              >
                <span className="step-dot">{s.done && <svg viewBox="0 0 12 12"><path d="M2.5 6.2l2.3 2.3 4.7-5" /></svg>}</span>
                {s.label}
              </button>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

type FeedItem = { kind: 'insight'; insight: Insight } | { kind: 'post'; post: Post };

/** Insights in report order, with host posts dropped in at uneven intervals. */
function buildFeed(): FeedItem[] {
  const feed: FeedItem[] = insights.map((insight) => ({ kind: 'insight', insight }));
  const slots = [1, 5, 10];
  posts.forEach((post, i) => feed.splice(Math.min(slots[i] ?? feed.length, feed.length), 0, { kind: 'post', post }));
  return feed;
}

const participants = campaign.stats.find((s) => s.label === 'participants')?.value ?? 0;

function HostedBy() {
  const lead = hosts[0];
  return (
    <div className="hosted-by">
      <span className="hosted-label">Hosted by</span>
      <Link to="#hosts" className="hosted-chip">
        <span className="hosted-dot" />
        {lead.name}
        {hosts.length > 1 && <span className="hosted-more">+{hosts.length - 1}</span>}
      </Link>
    </div>
  );
}

function JoinLine() {
  return (
    <p className="hero-join">
      Join {participants.toLocaleString()} people in {campaign.location} to figure out this issue.
    </p>
  );
}

function InsightTile({ insight }: { insight: Insight }) {
  const n = insight.statements.length;
  return (
    <Link to={`/canvas/${insight.question}#insight-${insight.id}`} viewTransition className={`strip-tile strip-${insight.direction}`}>
      <span className="strip-kicker">
        <DirectionIcon direction={insight.direction} size={18} />
        {directionLabel[insight.direction]}
      </span>
      <h3>{insight.claim}</h3>
      <span className="strip-foot">
        {n} statement{n === 1 ? '' : 's'} <span className="strip-go">→</span>
      </span>
    </Link>
  );
}

function PostTile({ post }: { post: Post }) {
  return (
    <a href="#" className={`strip-tile strip-post tone-${post.tone}`} onClick={(e) => e.preventDefault()}>
      <span className="strip-kicker">{post.kicker}</span>
      <h3>{post.title}</h3>
      <span className="strip-foot">
        {post.author} · {post.date}
      </span>
    </a>
  );
}

/** Learnings and host updates as one horizontal strip that runs off the card's right edge. */
function FeedStrip() {
  const feed = buildFeed();
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const update = () => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };
  useEffect(() => {
    update();
  }, []);
  const page = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <section className="strip-wrap" aria-label="Learnings and updates">
      <div className="strip" ref={ref} onScroll={update}>
        {feed.map((item, i) =>
          item.kind === 'insight' ? <InsightTile key={i} insight={item.insight} /> : <PostTile key={i} post={item.post} />,
        )}
      </div>
      {!edges.start && (
        <button className="strip-nav prev" onClick={() => page(-1)} aria-label="Scroll back">
          <Icon name="arrow" size={20} />
        </button>
      )}
      {!edges.end && (
        <button className="strip-nav next" onClick={() => page(1)} aria-label="Scroll for more">
          <Icon name="arrow" size={20} />
        </button>
      )}
    </section>
  );
}

export function Home() {
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <>
      <div className="home-card">
        <Hero
          title={campaign.title}
          sub={<JoinLine />}
          top={<HostedBy />}
          big
          photo
          action={<Link to="/share" className="btn btn-lg btn-orange">Share your thoughts</Link>}
        />
        <Ticker />
        <div className="home-body">
          <p className="home-lede">
            {campaign.summary}{' '}
            <button className="link-orange" onClick={() => scrollTo('about')}>Learn more →</button>
          </p>

          <FeedStrip />

          <section id="hosts" className="home-section">
            <h2 className="home-h2">Your Hosts</h2>
            <div className="host-chips">
              {hosts.map((h) => (
                <span key={h.name} className="host-chip">
                  <span className="host-dot" /> {h.name}
                </span>
              ))}
            </div>
          </section>

          <section id="about" className="home-section">
            <h2 className="home-h2">What is this campaign about?</h2>
            {[campaign.about, ...campaign.aboutMore].map((p) => (
              <p className="home-prose" key={p}>{p}</p>
            ))}
          </section>
        </div>

        <section className="home-cta">
          <h2>Add your voice.</h2>
          <p>
            See how your thoughts compare with {participants.toLocaleString()} others in {campaign.location}, and shape
            where this goes next.
          </p>
          <Link to="/share" className="btn btn-lg btn-orange">Share your thoughts</Link>
        </section>
      </div>
    </>
  );
}
