import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { C, isLight } from '../data';
import { useApp, type Vote } from '../state';
import { Icon } from './icons';

/** User avatar placeholder: colored circle with a simple person glyph. */
export function Avatar({ color = C.orange, size = 20, className = '' }: { color?: string; size?: number; className?: string }) {
  return (
    <span className={`avatar ${className}`} style={{ width: size, height: size, background: color }} aria-hidden>
      {size >= 16 && (
        <svg viewBox="0 0 20 20">
          <circle cx="10" cy="8.2" r="3.3" />
          <path d="M3.6 19c.9-3.7 3.5-5.6 6.4-5.6s5.5 1.9 6.4 5.6z" />
        </svg>
      )}
    </span>
  );
}

/** Icon placeholder: a plain dot. */
export function Dot({ color = C.navy, size = 20, style }: { color?: string; size?: number; style?: CSSProperties }) {
  return <span className="dot" style={{ width: size, height: size, background: color, ...style }} aria-hidden />;
}

export function AvatarStack({ colors = [C.orange, C.orangeLight, C.green] }: { colors?: string[] }) {
  return (
    <span className="avatar-stack">
      {colors.map((c, i) => (
        <Avatar key={i} color={c} size={12} />
      ))}
    </span>
  );
}

type Stat = { value: number; label: string };

/** 999 → "999", 2431 → "2.4k" */
export function formatStat(n: number) {
  return n > 999 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

type HeaderProps = {
  eyebrow?: string;
  title: string;
  stats?: Stat[];
  top?: ReactNode;
  /** Content pinned to the bottom of the header, under the title row. */
  bottom?: ReactNode;
  /** Short line under the title. */
  sub?: ReactNode;
  /** A call to action at the bottom right, level with the title (stats sit above it). */
  action?: ReactNode;
  small?: boolean;
  /** Keep the stats visible on mobile (hidden by default). */
  keepStatsMobile?: boolean;
  /** Oversized hero (home page only). */
  big?: boolean;
  /** Show the campaign photo, tinted to the header color. */
  photo?: boolean;
};

/** The colored header card. `vt` marks it as the persistent page hero for view transitions. */
function Header({ eyebrow, title, sub, stats, top, bottom, action, small, keepStatsMobile, photo, color, vt, className = '' }: HeaderProps & { color: string; vt?: boolean; className?: string }) {
  const { heroPhoto } = useApp();
  const fg = isLight(color) ? C.navy : '#fff';
  const shot = photo ? heroPhoto : null;
  const statsEl = stats && (
    <div className="stats">
      {stats.map((s) => (
        <div className="stat" key={s.label}>
          <b>{formatStat(s.value)}</b>
          <span>{s.label}</span>
        </div>
      ))}
    </div>
  );
  return (
    <div className={`header ${className} ${keepStatsMobile ? 'keep-stats' : ''} ${fg === C.navy ? 'header-light' : ''}`} style={{ background: color, color: fg, ['--hero-c' as string]: color }}>
      {shot && (
        <>
          {/* Any photo works: it's desaturated and blended by luminosity, so the header color supplies the hue. */}
          <div className="header-photo" aria-hidden>
            <img src={shot.src} alt="" />
          </div>
          <div className="header-fade" aria-hidden />
          {shot.credit && (
            <a className="header-credit" href={shot.creditUrl} target="_blank" rel="noreferrer">{shot.credit}</a>
          )}
        </>
      )}
      {top && <div className="header-top">{top}</div>}
      <div className="header-row">
        <div className="header-text" style={vt ? { viewTransitionName: 'hero-text' } : undefined}>
          {eyebrow && <div className="eyebrow">{eyebrow}</div>}
          <h1 className={small ? 'small' : ''}>{title}</h1>
          {sub && <div className="header-sub">{sub}</div>}
        </div>
        {action ? (
          <div className="header-aside">
            {statsEl}
            <div className="header-action">{action}</div>
          </div>
        ) : (
          statsEl
        )}
      </div>
      {bottom && <div className="header-bottom">{bottom}</div>}
    </div>
  );
}

export function Hero({ big, ...props }: HeaderProps) {
  const { heroColor } = useApp();
  return <Header {...props} color={heroColor} vt className={big ? 'hero hero-big' : 'hero'} />;
}

/** A subpage card that slides up over the (slightly shrunk) page hero. */
export function Sheet({ color, children, ...head }: Partial<HeaderProps> & { color: string; children: ReactNode }) {
  const { heroColor } = useApp();
  // Without a title the sheet has no header card: the whole panel takes the color instead.
  const bare = !head.title;
  const fg = isLight(color) ? C.navy : '#fff';
  return (
    <div className="sheet-wrap">
      <div className="sheet-peek" style={{ background: heroColor }} />
      <div className={`sheet ${bare ? 'sheet-bare' : ''}`} style={bare ? { background: color, color: fg } : undefined}>
        {!bare && <Header {...(head as HeaderProps)} color={color} />}
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function Toast() {
  const { toast } = useApp();
  return (
    <div className={`toast ${toast ? 'show' : ''}`} role="status">
      {toast}
    </div>
  );
}

/** A horizontal row of tiles that runs off the card's right edge, with paging arrows on hover. */
export function ScrollStrip({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const update = () => {
    const el = ref.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  };
  useEffect(() => {
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  const page = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <section className={`strip-wrap ${className}`} aria-label={label}>
      <div className="strip" ref={ref} onScroll={update}>
        {children}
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

/** Check, cross, question mark: each vote reads by shape as well as color. */
export function VoteGlyph({ vote, className = 'vbtn-icon' }: { vote: Vote; className?: string }) {
  const d = {
    agree: 'M4.5 10.4l3.6 3.6 7.4-8',
    disagree: 'M5.5 5.5l9 9M14.5 5.5l-9 9',
    unsure: 'M7.2 7.4a2.9 2.9 0 1 1 4.1 2.6c-.8.4-1.3 1-1.3 1.9v.5M10 15.2v.1',
  }[vote];
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden>
      <path d={d} />
    </svg>
  );
}

