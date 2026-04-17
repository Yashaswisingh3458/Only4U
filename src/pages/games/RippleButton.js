import React, { useRef } from 'react';

export default function RippleButton({ className = '', children, onClick, type = 'button', disabled, ...rest }) {
  const ref = useRef(null);

  function handleClick(e) {
    const el = ref.current;
    if (el && !disabled) {
      const r = document.createElement('span');
      r.className = 'gamesRipple';
      const rect = el.getBoundingClientRect();
      r.style.left = `${e.clientX - rect.left}px`;
      r.style.top = `${e.clientY - rect.top}px`;
      el.appendChild(r);
      window.setTimeout(() => r.remove(), 650);
    }
    onClick?.(e);
  }

  return (
    <button
      ref={ref}
      type={type}
      className={`gamesRippleHost ${className}`.trim()}
      onClick={handleClick}
      disabled={disabled}
      {...rest}
    >
      {children}
    </button>
  );
}
