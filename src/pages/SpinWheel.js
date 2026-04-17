import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { arrayRemove, arrayUnion, updateDoc } from 'firebase/firestore';
import { useAuth } from '../auth/AuthProvider';
import { db } from '../firebase';
import { getCoupleIdFromCouplesCollection } from '../firestore/couple';
import {
  getDailyTasksDocRef,
  getOrCreateDailyTasks,
  getTodayDateKey,
  subscribeDailyTasks,
} from '../utils/dailyTasks';
import './SpinWheel.css';

const SEGMENT_THEME = [
  { emoji: '❤️', from: '#fce7f3', to: '#f9a8d4' },
  { emoji: '🎙️', from: '#fde68a', to: '#fb7185' },
  { emoji: '🎮', from: '#cffafe', to: '#a5f3fc' },
  { emoji: '📞', from: '#fecdd3', to: '#fda4af' },
  { emoji: '🫶', from: '#ddd6fe', to: '#c4b5fd' },
  { emoji: '🥰', from: '#ffedd5', to: '#fdba74' },
  { emoji: '🎁', from: '#fbcfe8', to: '#f472b6' },
  { emoji: '🍿', from: '#e0e7ff', to: '#a5b4fc' },
  { emoji: '✨', from: '#ede9fe', to: '#c084fc' },
  { emoji: '💌', from: '#fee2e2', to: '#fb7185' },
];

function playTick(audioCtxRef) {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    let ctx = audioCtxRef.current;
    if (!ctx) {
      ctx = new Ctx();
      audioCtxRef.current = ctx;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(920, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.055, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.045);
  } catch {
    /* ignore */
  }
}

function polarDeg(deg, r) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [r * Math.cos(rad), r * Math.sin(rad)];
}

const SPIN_MS = 5200;
const PARTICLE_COUNT = 28;

/** Degrees of wheel rotation (CSS rotate CW). Pointer at top sees local angle (-deg mod 360). */
function sectorAtPointer(rotationDeg, sectorCount, sectorSlice) {
  if (!sectorCount || !sectorSlice) return 0;
  const d = ((-rotationDeg % 360) + 360) % 360;
  return Math.min(sectorCount - 1, Math.floor(d / sectorSlice));
}

export default function SpinWheel() {
  const { user, profile } = useAuth();
  const uid = user?.uid ?? '';
  const partnerId = typeof profile?.partnerId === 'string' ? profile.partnerId.trim() : '';
  const ptrUid = useId().replace(/:/g, '');
  const [dateKey, setDateKey] = useState(() => getTodayDateKey());
  const [coupleId, setCoupleId] = useState('');
  const [tasks, setTasks] = useState([]);
  const [completedTasks, setCompletedTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(true);
  const [updatingTaskIndex, setUpdatingTaskIndex] = useState(null);
  const [taskError, setTaskError] = useState('');
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winnerIndex, setWinnerIndex] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(null);
  const [resultLandBurst, setResultLandBurst] = useState(false);
  const audioCtxRef = useRef(null);
  const lastTickSectorRef = useRef(0);
  const rafRef = useRef(null);
  const transitionEndRef = useRef(null);
  const spinStartRotationRef = useRef(0);
  const spinTotalDeltaRef = useRef(0);
  const spinT0Ref = useRef(0);
  const spinMsRef = useRef(SPIN_MS);

  const segments = useMemo(
    () =>
      tasks.map((label, i) => ({
        label,
        ...SEGMENT_THEME[i % SEGMENT_THEME.length],
      })),
    [tasks]
  );

  const N = segments.length;
  const SLICE = N ? 360 / N : 0;

  useEffect(() => {
    const scheduleNextDateRollover = () => {
      const now = new Date();
      const next = new Date(now);
      next.setHours(24, 0, 1, 0);
      const delay = Math.max(1000, next.getTime() - now.getTime());
      return window.setTimeout(() => {
        setDateKey(getTodayDateKey());
      }, delay);
    };

    const timer = scheduleNextDateRollover();
    return () => window.clearTimeout(timer);
  }, [dateKey]);

  useEffect(() => {
    if (!uid) {
      setLoadingTasks(false);
      setTaskError('Please log in to load today\'s tasks.');
      setTasks([]);
      setCompletedTasks([]);
      setCoupleId('');
      return;
    }

    let cancelled = false;
    setLoadingTasks(true);
    setTaskError('');

    (async () => {
      try {
        const coupleId = await getCoupleIdFromCouplesCollection(db, uid, partnerId);
        if (cancelled) return;
        if (!coupleId) {
          setTaskError('Pair with your partner to unlock your daily wheel.');
          setTasks([]);
          setCompletedTasks([]);
          setCoupleId('');
          return;
        }

        setCoupleId(coupleId);
        await getOrCreateDailyTasks(coupleId, dateKey);
      } catch (err) {
        if (!cancelled) {
          setTaskError(err?.message || 'Could not load today\'s tasks.');
          setTasks([]);
          setCompletedTasks([]);
          setCoupleId('');
        }
      } finally {
        if (!cancelled) setLoadingTasks(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [uid, partnerId, dateKey]);

  useEffect(() => {
    if (!coupleId) return undefined;
    let mounted = true;
    const unsubscribe = subscribeDailyTasks(
      coupleId,
      dateKey,
      payload => {
        if (!mounted) return;
        if (payload.exists) {
          setTasks(payload.tasks);
          setCompletedTasks(payload.completedTasks);
        }
      },
      err => {
        if (!mounted) return;
        setTaskError(err?.message || 'Could not sync daily tasks.');
      }
    );
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [coupleId, dateKey]);

  const segmentPaths = useMemo(() => {
    const R = 100;
    return segments.map((_, i) => {
      const a0 = i * SLICE;
      const a1 = (i + 1) * SLICE;
      const [x0, y0] = polarDeg(a0, R);
      const [x1, y1] = polarDeg(a1, R);
      const largeArc = SLICE > 180 ? 1 : 0;
      return `M 0 0 L ${x0.toFixed(4)} ${y0.toFixed(4)} A ${R} ${R} 0 ${largeArc} 1 ${x1.toFixed(4)} ${y1.toFixed(4)} Z`;
    });
  }, [segments, SLICE]);

  const labelPositions = useMemo(() => {
    const r = 62;
    return segments.map((_, i) => {
      const mid = i * SLICE + SLICE / 2;
      const [x, y] = polarDeg(mid, r);
      return { x, y };
    });
  }, [segments, SLICE]);

  const stopRaf = useCallback(() => {
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const tickLoop = useCallback(() => {
    if (!spinning) return;
    const now = performance.now();
    const t = Math.min(1, (now - spinT0Ref.current) / spinMsRef.current);
    const eased = 1 - (1 - t) ** 4;
    const currentAngle = spinStartRotationRef.current + spinTotalDeltaRef.current * eased;
    const sec = sectorAtPointer(currentAngle, N, SLICE);
    if (sec !== lastTickSectorRef.current) {
      lastTickSectorRef.current = sec;
      playTick(audioCtxRef);
    }
    rafRef.current = requestAnimationFrame(tickLoop);
  }, [spinning, N, SLICE]);

  useEffect(() => {
    if (spinning) {
      lastTickSectorRef.current = sectorAtPointer(spinStartRotationRef.current, N, SLICE);
      rafRef.current = requestAnimationFrame(tickLoop);
    } else {
      stopRaf();
    }
    return stopRaf;
  }, [spinning, tickLoop, stopRaf, N, SLICE]);

  const onSpin = useCallback(() => {
    if (spinning || !N) return;
    setShowModal(false);
    setHighlightIndex(null);
    setWinnerIndex(null);

    const targetIndex = Math.floor(Math.random() * N);
    const jitter = (Math.random() - 0.5) * (SLICE * 0.45);
    const landingAngle = targetIndex * SLICE + SLICE / 2 + jitter;
    const rTarget = (360 - landingAngle + 360) % 360;
    const rotNorm = ((rotation % 360) + 360) % 360;
    const deltaPhase = (rTarget - rotNorm + 360) % 360;
    const spins = 6 + Math.floor(Math.random() * 3);
    const totalDelta = spins * 360 + deltaPhase;
    spinMsRef.current = 3000 + Math.floor(Math.random() * 2001);

    spinStartRotationRef.current = rotation;
    spinTotalDeltaRef.current = totalDelta;
    spinT0Ref.current = performance.now();
    transitionEndRef.current = { targetIndex };
    setSpinning(true);
    setRotation(r => r + totalDelta);
  }, [rotation, spinning, N, SLICE]);

  const handleTransitionEnd = useCallback(e => {
    if (e.target !== e.currentTarget || e.propertyName !== 'transform') return;
    const payload = transitionEndRef.current;
    transitionEndRef.current = null;
    if (!payload) return;
    setSpinning(false);
    setWinnerIndex(payload.targetIndex);
    setHighlightIndex(payload.targetIndex);
    setResultLandBurst(true);
    window.setTimeout(() => setResultLandBurst(false), 1100);
    try {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        navigator.vibrate([12, 35, 18, 40, 14]);
      }
    } catch {
      /* ignore */
    }
    setShowModal(true);
  }, []);

  const winner = winnerIndex != null ? segments[winnerIndex] : null;
  const completedSet = useMemo(() => new Set(completedTasks), [completedTasks]);

  const toggleTaskDone = useCallback(
    async index => {
      if (!coupleId || !Number.isInteger(index) || index < 0 || index >= 10 || updatingTaskIndex != null) return;
      setUpdatingTaskIndex(index);
      setTaskError('');
      try {
        const ref = getDailyTasksDocRef(coupleId, dateKey);
        const isCompleted = completedSet.has(index);
        await updateDoc(ref, {
          completedTasks: isCompleted ? arrayRemove(index) : arrayUnion(index),
        });
      } catch (err) {
        setTaskError(err?.message || 'Could not update task completion.');
      } finally {
        setUpdatingTaskIndex(null);
      }
    },
    [coupleId, dateKey, completedSet, updatingTaskIndex]
  );

  return (
    <div className="spinWheelPage">
      <header className="spinWheelHeader">
        <Link to="/home" className="spinWheelBack" aria-label="Back to home">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6" />
          </svg>
          Home
        </Link>
        <h2 className="spinWheelTitle"> Spin the wheel</h2>
        <p className="spinWheelSub">One spin, one moment — for both of you 💑</p>
      </header>

      {loadingTasks ? <p className="spinWheelHint">Preparing your daily love tasks...</p> : null}
      {!loadingTasks && taskError ? <p className="spinWheelError">{taskError}</p> : null}

      <div className="spinWheelStage">
        <div className="spinWheelRim" aria-hidden />

        <div className={`spinWheelPointer ${spinning ? 'spinWheelPointer--tense' : ''}`} aria-hidden>
          <svg className="spinWheelPointerSvg" viewBox="0 0 48 56" width="48" height="56">
            <defs>
              <linearGradient id={`spinPtrGrad-${ptrUid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fff5fb" />
                <stop offset="45%" stopColor="#fbcfe8" />
                <stop offset="100%" stopColor="#e879f9" />
              </linearGradient>
              <filter id={`spinPtrGlow-${ptrUid}`} x="-50%" y="-50%" width="200%" height="200%">
                <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#f472b6" floodOpacity="0.85" />
                <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#fff" floodOpacity="0.4" />
              </filter>
            </defs>
            <path
              filter={`url(#spinPtrGlow-${ptrUid})`}
              fill={`url(#spinPtrGrad-${ptrUid})`}
              stroke="rgba(255,255,255,0.65)"
              strokeWidth="1.2"
              d="M24 4 L44 44 Q24 52 24 52 Q24 52 4 44 Z"
            />
            <ellipse cx="24" cy="38" rx="5" ry="3" fill="rgba(255,255,255,0.35)" />
          </svg>
        </div>

        {spinning ? (
          <div className="spinWheelParticles" aria-hidden>
            {Array.from({ length: PARTICLE_COUNT }, (_, i) => (
              <span
                key={i}
                className="spinWheelParticle"
                style={{
                  '--sw-delay': `${(i * 0.045) % 0.9}s`,
                  '--sw-angle': `${(i * 137.5) % 360}deg`,
                  '--sw-dist': `${42 + (i % 5) * 8}%`,
                }}
              />
            ))}
          </div>
        ) : null}

        <div className={`spinWheelGlow ${spinning ? 'spinWheelGlow--active' : ''}`} aria-hidden />

        <div
          className="spinWheelRotor"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning
              ? `transform ${spinMsRef.current}ms cubic-bezier(0.12, 0.85, 0.15, 1)`
              : 'none',
          }}
          onTransitionEnd={handleTransitionEnd}
        >
          <svg className="spinWheelSvg" viewBox="-105 -105 210 210" aria-hidden>
            <defs>
              {segments.map((s, i) => (
                <linearGradient key={i} id={`spinGrad${i}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={s.from} />
                  <stop offset="100%" stopColor={s.to} />
                </linearGradient>
              ))}
              <filter id="spinWheelShadow" x="-40%" y="-40%" width="180%" height="180%">
                <feDropShadow dx="0" dy="10" stdDeviation="12" floodOpacity="0.28" />
                <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#ec4899" floodOpacity="0.2" />
              </filter>
            </defs>
            <g filter="url(#spinWheelShadow)">
              {segmentPaths.map((d, i) => (
                <path
                  key={i}
                  d={d}
                  fill={`url(#spinGrad${i})`}
                  stroke={highlightIndex === i ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.38)'}
                  strokeWidth={highlightIndex === i ? 3.2 : 1.15}
                  className={highlightIndex === i ? 'spinWheelSeg spinWheelSeg--win' : 'spinWheelSeg'}
                />
              ))}
            </g>
            {labelPositions.map((p, i) => (
              <text
                key={i}
                className="spinWheelEmoji"
                x={p.x}
                y={p.y}
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {segments[i].emoji}
              </text>
            ))}
            {labelPositions.map((p, i) => (
              <text
                key={`slot-${i}`}
                className="spinWheelSlot"
                x={p.x}
                y={p.y + 18}
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {i + 1}
              </text>
            ))}
          </svg>
        </div>

        <button
          type="button"
          className="spinWheelCenterBtn"
          onClick={onSpin}
          disabled={spinning || loadingTasks || !N}
          aria-busy={spinning}
        >
          <span className="spinWheelCenterBtnRing spinWheelCenterBtnRing--a" aria-hidden />
          <span className="spinWheelCenterBtnRing spinWheelCenterBtnRing--b" aria-hidden />
          <span className="spinWheelCenterBtnGlow" aria-hidden />
          <span className="spinWheelCenterBtnInner">{spinning ? '…' : 'Spin the Wheel 🎡'}</span>
        </button>
      </div>

      <p className="spinWheelHint">Together you choose the vibe — tap the wheel and let love decide ✨</p>


      {winner ? (
        <section key={winnerIndex} className="spinWheelResultDock" aria-live="polite">
          <p className="spinWheelResultEyebrow">Today&apos;s task for both of you ❤️</p>
          <div className="spinWheelResultCard">
            <span className="spinWheelResultFloat" aria-hidden />
            <span className="spinWheelResultEmoji" aria-hidden>
              {winner.emoji}
            </span>
            <p className="spinWheelResultText">{winner.label}</p>
            <p className="spinWheelResultHint">Do it now ❤️</p>
          </div>
        </section>
      ) : null}

      {showModal && winner ? (
        <div className="spinWheelModalRoot" role="dialog" aria-modal="true" aria-labelledby="spinWheelModalTitle">
          <button type="button" className="spinWheelModalBackdrop" aria-label="Close" onClick={() => setShowModal(false)} />
          <div className={`spinWheelModalCard ${resultLandBurst ? 'spinWheelModalCard--vibrate' : ''}`}>
            <p className="spinWheelModalEyebrow" id="spinWheelModalTitle">
              Today&apos;s task for both of you ❤️
            </p>
            <p className="spinWheelModalEmoji" aria-hidden>
              {winner.emoji}
            </p>
            <p className="spinWheelModalTask">{winner.label}</p>
            <p className="spinWheelModalDoNow">Do it now ❤️</p>
            {resultLandBurst ? (
              <div className="spinWheelHeartBurst" aria-hidden>
                {Array.from({ length: 16 }, (_, i) => (
                  <span
                    key={i}
                    className="spinWheelHeartBurstItem"
                    style={{
                      '--hb-angle': `${(i * 360) / 16}deg`,
                      '--hb-delay': `${i * 0.015}s`,
                    }}
                  >
                    ❤
                  </span>
                ))}
              </div>
            ) : null}
            <div className="spinWheelModalActions">
              <button type="button" className="spinWheelModalBtn spinWheelModalBtn--ghost" onClick={() => setShowModal(false)}>
                Close
              </button>
              <button
                type="button"
                className="spinWheelModalBtn spinWheelModalBtn--primary"
                onClick={() => {
                  if (winnerIndex != null) {
                    void toggleTaskDone(winnerIndex);
                  }
                  setShowModal(false);
                }}
              >
                Mark as done
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
