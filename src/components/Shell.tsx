import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, ScrollRestoration, useLocation, useOutlet } from 'react-router';
import { campaign, hosts } from '../data';
import { useApp, type ComposerKind } from '../state';
import { Avatar, Toast } from './ui';
import { AuthModal } from './AuthModal';
import { Icon, type IconName } from './icons';

type NavItem = { to: string; label: string; icon: IconName; end?: boolean };

const mainNav: NavItem[] = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/canvas', label: 'Community Q&A', icon: 'canvas' },
  { to: '/events', label: 'Events', icon: 'events' },
  { to: '/library', label: 'Library', icon: 'library' },
];

const editNav: NavItem[] = [
  { to: '/', label: 'Go Home', icon: 'home', end: true },
  { to: '/edit#basics', label: 'Basics & Description', icon: 'edit' },
  { to: '/edit#moderation', label: 'Q&A Moderation', icon: 'shield' },
  { to: '/events', label: 'Events', icon: 'events' },
  { to: '/library', label: 'Library', icon: 'library' },
];

/**
 * On desktop the sidebar can be collapsed to an icon strip (any page; remembered). Its links skip
 * the page crossfade while in the share flow, where the panel's own slide is what you see.
 */
function Sidebar({ edit, immersive, collapsed, onToggle, open, onClose }: {
  edit: boolean; immersive: boolean; collapsed: boolean; onToggle(): void; open: boolean; onClose(): void;
}) {
  const nav = edit ? editNav : mainNav;
  return (
    <>
      <div className={`scrim ${open ? 'show' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <button className="side-toggle" onClick={onToggle} aria-pressed={collapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          <Icon name="sidebar" />
        </button>
        <div className="side-inner">
        <div className="side-label">{campaign.title}</div>
        <nav className="side-nav">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} viewTransition={!immersive} title={n.label} className={edit && n.to.includes('#') ? 'no-active' : ''}>
              <Icon name={n.icon} />
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="side-divider" />
        <div className="side-label">
          Hosts {edit && <button className="mini-pill">Add</button>}
        </div>
        <div className="side-nav side-hosts">
          {hosts.map((h) => (
            <Link key={h.name} to="/#hosts">
              <span className="host-dot" />
              <span>{h.name}</span>
            </Link>
          ))}
        </div>
        <div className="side-divider" />
        <div className="side-label">{edit ? 'Places & People' : 'Taking place in…'}</div>
        <div className="place-chips">
          {campaign.places.map((p) => (
            <span key={p} className="place-chip">{p}</span>
          ))}
        </div>
        <div className="map" aria-label="Map placeholder">
          <svg viewBox="0 0 320 190" preserveAspectRatio="none">
            <path d="M-10 140 C 60 120, 110 160, 180 120 S 290 60, 340 80" />
            <path d="M40 -10 C 60 60, 90 110, 70 200" />
            <path d="M200 -10 C 190 50, 230 120, 260 200" />
          </svg>
          <span className="map-pin" />
        </div>
        </div>
      </aside>
    </>
  );
}

function YouMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const { account, userColor, signOut } = useApp();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [open]);
  return (
    <div className="you" ref={ref}>
      <button className="you-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Avatar color={userColor} size={20} />
        <span className="you-label">You</span>
      </button>
      {open && (
        <div className="menu">
          <div className="menu-head">
            <Avatar color={userColor} size={36} />
            <div>
              <b>You</b>
              <span>{account?.email ?? campaign.location}</span>
            </div>
          </div>
          <Link to="/edit" viewTransition>Edit campaign <small>Host view</small></Link>
          <button onClick={() => setOpen(false)}>Settings</button>
          {account && <button onClick={() => { signOut(); setOpen(false); }}>Sign out <small>Demo reset</small></button>}
        </div>
      )}
    </div>
  );
}

/** Subpages show their own name and a back button instead of the campaign title. */
function subpageFor(pathname: string): { name: string; back: string } | null {
  if (pathname.startsWith('/edit')) return { name: 'Edit Campaign', back: '/' };
  if (pathname === '/events/new') return { name: 'New Event', back: '/events' };
  if (/^\/events\/./.test(pathname)) return { name: 'Event', back: '/events' };
  if (/^\/canvas\/./.test(pathname)) return { name: 'Question', back: '/canvas' };
  return null;
}

function TopBar({ onMenu, immersive }: { onMenu(): void; immersive: boolean }) {
  const { pathname } = useLocation();
  const { following, toggleFollowing } = useApp();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 8);
    h();
    window.addEventListener('scroll', h, { passive: true });
    return () => window.removeEventListener('scroll', h);
  }, []);

  const sub = subpageFor(pathname);
  const hosting = pathname.startsWith('/edit');

  return (
    <header className={`topbar ${scrolled ? 'scrolled' : ''}`}>
      <button className="menu-btn" onClick={onMenu} aria-label="Open navigation">
        <svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>
      <div className="tb-left">
        {sub ? (
          <>
            <Link to={sub.back} viewTransition className="tb-back" aria-label="Back">
              <svg viewBox="0 0 16 16"><path d="M10 3 5 8l5 5" /></svg>
            </Link>
            <span className="tb-title">{sub.name}</span>
            {hosting && <span className="tb-url">bloomproject.us/{campaign.slug}</span>}
          </>
        ) : (
          <>
            <Link to="/" viewTransition={!immersive} className="tb-title">
              <span className="tb-mark" aria-hidden />
              {campaign.title}
            </Link>
            <button className={`follow-pill ${following ? 'on' : ''}`} onClick={toggleFollowing} aria-pressed={following}>
              {following ? 'Following' : 'Follow'}
            </button>
          </>
        )}
      </div>
      {hosting && <Link to="/" viewTransition className="btn btn-sm btn-pink">Hosting</Link>}
      <YouMenu />
    </header>
  );
}

const composerCopy: Record<ComposerKind, { title: string; sub: string; placeholder: string; cta: string; tone: string }> = {
  thought: {
    title: 'Share your thoughts.',
    sub: 'With neighbors who are thinking about this issue.',
    placeholder: 'What’s on your mind about AI in Central Oregon?',
    cta: 'Share',
    tone: 'green',
  },
  resource: {
    title: 'Share a resource.',
    sub: 'Articles, videos, documents — anything that helps people understand.',
    placeholder: 'Paste a link, or tell us what it is',
    cta: 'Send to hosts',
    tone: 'green',
  },
};

function Composer() {
  const { composer, closeComposer, submitComposer, userColor } = useApp();
  const [text, setText] = useState('');
  useEffect(() => {
    setText('');
    if (!composer) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && closeComposer();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [composer, closeComposer]);
  if (!composer) return null;
  const c = composerCopy[composer];
  const submit = (e: FormEvent) => {
    e.preventDefault();
    submitComposer(text.trim() || 'Something something');
  };
  return (
    <div className="modal-scrim" onClick={closeComposer}>
      <form className={`modal tone-${c.tone}`} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head">
          <h2>{c.title}</h2>
          <p>{c.sub}</p>
        </div>
        <div className="modal-body">
          <div className="modal-author">
            <Avatar color={userColor} size={24} /> <b>You</b>
          </div>
          <textarea autoFocus rows={4} placeholder={c.placeholder} value={text} onChange={(e) => setText(e.target.value)} />
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={closeComposer}>Cancel</button>
            <button type="submit" className={`btn btn-${c.tone}`}>{c.cta}</button>
          </div>
        </div>
      </form>
    </div>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <span className="site-footer-mark" aria-hidden />
      <span>
        Powered by <b>Bloom</b>
      </span>
    </footer>
  );
}

/** Matches --morph in styles.css. */
const MORPH_MS = 500;

export function Shell() {
  const { pathname } = useLocation();
  const edit = pathname.startsWith('/edit');
  // The share flow takes over the page: navy backdrop, and its own panel over the site card.
  const immersive = pathname === '/share';
  const [drawer, setDrawer] = useState(false);
  // Desktop sidebar collapsed to an icon strip; the user's choice, kept across visits.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sidebar-collapsed') === '1');
  useEffect(() => localStorage.setItem('sidebar-collapsed', collapsed ? '1' : '0'), [collapsed]);
  useEffect(() => setDrawer(false), [pathname]);

  // The share flow is its own panel that slides up over the site card (and back down on the way
  // out); its contents fade in once it has landed.
  const outlet = useOutlet();
  const [settled, setSettled] = useState(immersive); // which side has finished arriving
  const lastSite = useRef(immersive ? null : outlet);
  const lastFlow = useRef(immersive ? outlet : null);
  const morphing = immersive !== settled;
  if (immersive) lastFlow.current = outlet;
  else lastSite.current = outlet;
  useEffect(() => {
    if (!morphing) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = window.setTimeout(() => setSettled(immersive), reduce ? 0 : MORPH_MS);
    return () => window.clearTimeout(t);
  }, [morphing, immersive]);

  // Entering the flow, the page stays where it was scrolled: the panel rises over it from there
  // (undoing the router's scroll-to-top, which runs just before this). Once the panel has landed
  // and the page under it is gone, the panel becomes the page, at the top.
  const lastY = useRef(0);
  useEffect(() => {
    const h = () => { lastY.current = window.scrollY; };
    window.addEventListener('scroll', h, { passive: true });
    return () => window.removeEventListener('scroll', h);
  }, []);
  useLayoutEffect(() => {
    if (immersive && morphing) window.scrollTo(0, lastY.current);
    if (immersive && settled) window.scrollTo(0, 0);
  }, [immersive, settled]); // eslint-disable-line react-hooks/exhaustive-deps

  const showSite = !immersive || morphing;
  const showPanel = immersive || morphing;
  const motion = morphing ? (immersive ? 'rising' : 'falling') : '';

  return (
    <div className={`app ${immersive ? 'immersive' : ''} ${collapsed ? 'collapsed' : ''} ${pathname === '/' ? 'is-home' : ''}`}>
      {/* Navy backdrop for the share flow; fades in under everything else. */}
      <div className="backdrop" aria-hidden />
      <Sidebar edit={edit} immersive={immersive} collapsed={collapsed} onToggle={() => setCollapsed((c) => !c)}
        open={drawer} onClose={() => setDrawer(false)} />
      <div className="main">
        <TopBar onMenu={() => setDrawer(true)} immersive={immersive} />
        <div className="stage-wrap">
          {showPanel && (
            <div className={`flow-panel ${motion}`} role={settled ? 'main' : undefined}>
              {/* Rising: empty until it lands. Falling: keeps the flow it is taking away. */}
              {immersive ? !morphing && <div className="flow-panel-content">{outlet}</div>
                : <div className="flow-panel-content">{lastFlow.current}</div>}
            </div>
          )}
          {showSite && (
            <main className="stage">
              <div className="stage-content">{immersive ? lastSite.current : outlet}</div>
            </main>
          )}
        </div>
        {showSite && <SiteFooter />}
      </div>
      <Composer />
      <AuthModal />
      <Toast />
      <ScrollRestoration />
    </div>
  );
}
