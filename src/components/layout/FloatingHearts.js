import React, { useMemo } from 'react';
import './FloatingHearts.css';

const GLYPHS = ['♥', '♡', '💕', '✦', '♥'];

export default function FloatingHearts() {
  const items = useMemo(() => {
    return Array.from({ length: 22 }, (_, i) => ({
      id: i,
      glyph: GLYPHS[i % GLYPHS.length],
      left: `${(i * 37 + 11) % 100}%`,
      delay: `${(i * 0.7) % 12}s`,
      duration: `${14 + (i % 9)}s`,
    }));
  }, []);

  return (
    <div className="premiumHearts" aria-hidden>
      {items.map(h => (
        <span
          key={h.id}
          className="premiumHeart"
          style={{
            left: h.left,
            animationDelay: h.delay,
            animationDuration: h.duration,
          }}
        >
          {h.glyph}
        </span>
      ))}
    </div>
  );
}
