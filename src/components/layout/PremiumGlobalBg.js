import React, { useMemo } from 'react';
import './PremiumGlobalBg.css';

/** Fixed ambient layer: breathing gradient, soft blobs, subtle sparks (behind app content). */
export default function PremiumGlobalBg() {
  const sparks = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        id: i,
        left: `${((i * 47) % 100) + (i % 3) * 0.7}%`,
        top: `${((i * 31) % 100) + ((i * 7) % 5) * 0.5}%`,
        delay: `${((i * 0.19) % 4.5).toFixed(2)}s`,
        duration: `${10 + (i % 8)}s`,
        size: 1 + (i % 3),
      })),
    []
  );

  return (
    <div className="premiumGlobalBg" aria-hidden>
      <div className="premiumGlobalBg__gradient" />
      <div className="premiumGlobalBg__blobs">
        <span className="premiumGlobalBg__blob premiumGlobalBg__blob--1" />
        <span className="premiumGlobalBg__blob premiumGlobalBg__blob--2" />
        <span className="premiumGlobalBg__blob premiumGlobalBg__blob--3" />
        <span className="premiumGlobalBg__blob premiumGlobalBg__blob--4" />
      </div>
      <div className="premiumGlobalBg__particles">
        {sparks.map(s => (
          <span
            key={s.id}
            className="premiumGlobalBg__spark"
            style={{
              left: s.left,
              top: s.top,
              animationDelay: s.delay,
              animationDuration: s.duration,
              width: s.size,
              height: s.size,
            }}
          />
        ))}
      </div>
    </div>
  );
}
