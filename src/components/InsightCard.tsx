import type { Direction } from '../content/insights';
import { Avatar } from './ui';

export const directionLabel: Record<Direction, string> = {
  agree: 'Common ground',
  divided: 'Divided',
  mixed: 'Mixed',
};

/** Shape + color per direction, so the type never relies on color alone. */
export function DirectionIcon({ direction, size = 20 }: { direction: Direction; size?: number }) {
  const path = {
    agree: 'M6 10.4l2.6 2.6L14 7.5', // check
    divided: 'M10 4.5v11M5.5 8 3 10.5 5.5 13M14.5 8l2.5 2.5-2.5 2.5', // split apart
    mixed: 'M4.5 11.5c1.8-3 3.6-3 5.5 0s3.7 3 5.5 0', // wave
  }[direction];
  return (
    <svg className={`dir-icon dir-${direction}`} width={size} height={size} viewBox="0 0 20 20" role="img" aria-label={directionLabel[direction]}>
      <circle cx="10" cy="10" r="10" />
      <path d={path} />
    </svg>
  );
}

/** Agree level: green > 66%, red < 33%, yellow between. */
export const level = (pct: number) => (pct > 66 ? 'high' : pct < 33 ? 'low' : 'mid');

export type CardGroup = { label: string; pct: number; title?: string };

/** One statement as its own card: the quote, who wrote it, and each opinion group's agree %. */
export function StatementCard({ text, author, color, votes, groups }: {
  text: string; author: string; color: string; votes: number; groups: CardGroup[];
}) {
  return (
    <article className="scard">
      <p className="scard-text">“{text}”</p>
      <div className="scard-by">
        <Avatar color={color} size={18} />
        <span>{author} · {votes} votes</span>
      </div>
      <ul className="scard-groups" aria-label="Agreement by opinion group">
        {groups.map((g) => (
          <li key={g.label} className={`scard-group lvl-${level(g.pct)}`} title={g.title}>
            <span>{g.label}</span>
            <b>{g.pct}%</b>
          </li>
        ))}
      </ul>
    </article>
  );
}
