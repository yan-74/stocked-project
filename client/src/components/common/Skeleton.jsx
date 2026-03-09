import './Skeleton.css';

function toCssSize(value) {
  if (value === undefined || value === null) return undefined;
  return typeof value === 'number' ? `${value}px` : value;
}

export default function Skeleton({
  className = '',
  width,
  height,
  rounded,
  inline = false
}) {
  const style = {
    width: toCssSize(width),
    height: toCssSize(height),
    borderRadius: toCssSize(rounded)
  };

  const classes = [
    'dashboard-skeleton',
    inline ? 'dashboard-skeleton-inline' : 'dashboard-skeleton-block',
    className
  ]
    .filter(Boolean)
    .join(' ');

  return <span className={classes} aria-hidden="true" style={style} />;
}
