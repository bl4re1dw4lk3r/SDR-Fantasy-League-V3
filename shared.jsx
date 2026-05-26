import { CAT_STYLE } from '../constants';

export function CatBadge({ category }) {
  const s = CAT_STYLE[category] || {};
  return (
    <span className="badge" style={{ background: s.bg, color: s.col }}>
      <span className="dot" style={{ background: s.dot }} />
      {category}
    </span>
  );
}

export function DotBadge({ category }) {
  const s = CAT_STYLE[category] || {};
  return <span className="dot" style={{ background: s.dot, width: 7, height: 7 }} />;
}

export function Chip({ children, style }) {
  return <span className="chip" style={style}>{children}</span>;
}

export function RepFirstName({ name }) {
  return name.split(' ')[0];
}
