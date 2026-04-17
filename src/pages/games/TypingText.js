import React, { useEffect, useState } from 'react';

export default function TypingText({ text, speed = 26, className = '', as: Tag = 'p' }) {
  const [out, setOut] = useState('');

  useEffect(() => {
    setOut('');
    if (!text) return undefined;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setOut(text);
      return undefined;
    }
    let i = 0;
    const id = window.setInterval(() => {
      i += 1;
      setOut(text.slice(0, i));
      if (i >= text.length) window.clearInterval(id);
    }, speed);
    return () => window.clearInterval(id);
  }, [text, speed]);

  return <Tag className={`gamesTypingText ${className}`.trim()}>{out}</Tag>;
}
