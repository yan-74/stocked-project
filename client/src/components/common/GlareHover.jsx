import { useMemo } from 'react';
import './GlareHover.css';

export default function GlareHover({
  children,
  glareColor = '#ffffff',
  glareOpacity = 0.3,
  glareAngle = -30,
  glareSize = 300,
  transitionDuration = 800,
  playOnce = false,
  width = '100%',
  height = '100%',
  backgroundColor = 'transparent',
  borderRadius = '0',
  border = 'none',
}) {
  const rgba = useMemo(() => {
    // Convert hex to rgba with opacity
    const hex = glareColor.replace('#', '');
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${glareOpacity})`;
  }, [glareColor, glareOpacity]);

  const style = {
    '--gh-width': width,
    '--gh-height': height,
    '--gh-bg': backgroundColor,
    '--gh-br': borderRadius,
    '--gh-border': border,
    '--gh-angle': `${glareAngle}deg`,
    '--gh-rgba': rgba,
    '--gh-duration': `${transitionDuration}ms`,
    '--gh-size': `${glareSize}px`,
  };

  return (
    <div
      className={`glare-hover ${playOnce ? 'glare-hover--play-once' : ''}`}
      style={style}
    >
      {children}
    </div>
  );
}
