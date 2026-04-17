import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useAuth } from '../auth/AuthProvider';
import { db } from '../firebase';
import { getCoupleIdFromCouplesCollection } from '../firestore/couple';
import GameModal from './games/GameModal';
import './Moments.css';

function parseYmd(s) {
  if (!s || typeof s !== 'string') return null;
  const [y, m, d] = s.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function todayYmd() {
  const t = new Date();
  const y = t.getFullYear();
  const m = String(t.getMonth() + 1).padStart(2, '0');
  const d = String(t.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function daysFromToday(ymd) {
  const a = parseYmd(ymd);
  if (!a) return null;
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  a.setHours(0, 0, 0, 0);
  return Math.round((a.getTime() - t.getTime()) / 86400000);
}

function formatNice(ymd) {
  const d = parseYmd(ymd);
  if (!d) return ymd;
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const DAY_TOOLTIP = 'Tap to add or view a moment ❤️';

const BURST_PARTICLE_N = 12;
const DAY_MAGIC_MODAL_MS = 140;

let sharedAudioCtx = null;

function playMomentPopSound() {
  if (typeof window === 'undefined') return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AC();
    const ctx = sharedAudioCtx;
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, t0);
    osc.frequency.exponentialRampToValueAtTime(240, t0 + 0.065);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.09, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.14);
  } catch {
    /* ignore */
  }
}

function calendarCells(viewYear, viewMonth) {
  const first = new Date(viewYear, viewMonth, 1);
  const startPad = first.getDay();
  const lastDate = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startPad; i++) cells.push({ type: 'pad', key: `p-${i}` });
  for (let day = 1; day <= lastDate; day++) {
    const y = viewYear;
    const m = String(viewMonth + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    cells.push({ type: 'day', key: `${y}-${m}-${d}`, ymd: `${y}-${m}-${d}`, day });
  }
  return cells;
}

export default function Moments() {
  const { user } = useAuth();
  const uid = user?.uid ?? '';

  const [coupleId, setCoupleId] = useState(null);
  const [resolveErr, setResolveErr] = useState('');
  const [moments, setMoments] = useState([]);
  const [snapErr, setSnapErr] = useState('');

  const [viewYear, setViewYear] = useState(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth());

  const [modalVisible, setModalVisible] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  /** @type {{ mode: 'view'; ymd: string } | { mode: 'add'; dateStr: string } | { mode: 'edit'; momentId: string; ymd: string } | null} */
  const [modalCtx, setModalCtx] = useState(null);

  const [title, setTitle] = useState('');
  const [dateStr, setDateStr] = useState(todayYmd);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [parallaxY, setParallaxY] = useState(0);
  const [burst, setBurst] = useState(null);
  const [pulseYmd, setPulseYmd] = useState(null);
  const shellRef = useRef(null);
  const burstClearRef = useRef(0);
  const pulseClearRef = useRef(0);

  useEffect(() => {
    const el = shellRef.current;
    if (!el) return undefined;
    const onScroll = () => setParallaxY(el.scrollTop * 0.1);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(
    () => () => {
      window.clearTimeout(burstClearRef.current);
      window.clearTimeout(pulseClearRef.current);
    },
    []
  );

  useEffect(() => {
    if (!uid) return undefined;
    let cancelled = false;
    setResolveErr('');
    (async () => {
      try {
        const id = await getCoupleIdFromCouplesCollection(db, uid);
        if (!cancelled) setCoupleId(id);
      } catch (e) {
        if (!cancelled) setResolveErr(e?.message || 'Could not load pair.');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid]);

  useEffect(() => {
    if (!coupleId) {
      setMoments([]);
      return undefined;
    }
    setSnapErr('');
    const q = query(collection(db, 'moments'), where('coupleId', '==', coupleId));
    const unsub = onSnapshot(
      q,
      snap => {
        const rows = snap.docs.map(d => {
          const x = d.data();
          return {
            id: d.id,
            coupleId: x.coupleId,
            title: typeof x.title === 'string' ? x.title : '',
            date: typeof x.date === 'string' ? x.date : '',
            note: typeof x.note === 'string' ? x.note : '',
          };
        });
        rows.sort((a, b) => a.date.localeCompare(b.date));
        setMoments(rows);
      },
      err => {
        console.error('[Moments]', err);
        setSnapErr(err?.message || 'Could not load moments.');
      }
    );
    return () => unsub();
  }, [coupleId]);

  const byDate = useMemo(() => {
    const m = new Map();
    for (const mo of moments) {
      if (!mo.date) continue;
      if (!m.has(mo.date)) m.set(mo.date, []);
      m.get(mo.date).push(mo);
    }
    return m;
  }, [moments]);

  const upcoming = useMemo(() => {
    const t = todayYmd();
    return moments.filter(mo => mo.date && mo.date >= t).slice(0, 12);
  }, [moments]);

  const nextHighlight = useMemo(() => {
    const t = todayYmd();
    const fut = moments.filter(mo => mo.date && mo.date >= t);
    fut.sort((a, b) => a.date.localeCompare(b.date));
    return fut[0] ?? null;
  }, [moments]);

  const nextBannerText = useMemo(() => {
    if (!nextHighlight) return null;
    const n = daysFromToday(nextHighlight.date);
    if (n === 0) return `Next: ${nextHighlight.title} — today ❤️`;
    if (n === 1) return `Next: ${nextHighlight.title} — tomorrow ❤️`;
    if (n != null && n > 1) return `Next: ${nextHighlight.title} in ${n} days ❤️`;
    return `Next: ${nextHighlight.title} ❤️`;
  }, [nextHighlight]);

  const closeModal = useCallback(() => {
    setModalVisible(false);
    window.setTimeout(() => {
      setModalOpen(false);
      setModalCtx(null);
    }, 380);
  }, []);

  const openDayModal = useCallback(
    ymd => {
      const list = byDate.get(ymd);
      if (list?.length) {
        setModalCtx({ mode: 'view', ymd });
      } else {
        setTitle('');
        setNote('');
        setDateStr(ymd);
        setModalCtx({ mode: 'add', dateStr: ymd });
      }
      setModalOpen(true);
      setModalVisible(true);
    },
    [byDate]
  );

  const onDayCellClick = useCallback(
    (e, ymd) => {
      const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const el = e.currentTarget;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;

      if (!reduced) {
        window.clearTimeout(burstClearRef.current);
        setBurst({ cx, cy, id: `${ymd}-${Date.now()}` });
        burstClearRef.current = window.setTimeout(() => setBurst(null), 820);
        playMomentPopSound();
        window.clearTimeout(pulseClearRef.current);
        setPulseYmd(ymd);
        pulseClearRef.current = window.setTimeout(() => setPulseYmd(null), 480);
      }

      window.setTimeout(() => openDayModal(ymd), reduced ? 0 : DAY_MAGIC_MODAL_MS);
    },
    [openDayModal]
  );

  const openFabAdd = useCallback(() => {
    setTitle('');
    setNote('');
    setDateStr(todayYmd());
    setModalCtx({ mode: 'add', dateStr: todayYmd() });
    setModalOpen(true);
    setModalVisible(true);
  }, []);

  const goAddForYmd = useCallback(ymd => {
    setTitle('');
    setNote('');
    setDateStr(ymd);
    setModalCtx({ mode: 'add', dateStr: ymd });
  }, []);

  const startEdit = useCallback(mo => {
    setTitle(mo.title);
    setNote(mo.note);
    setDateStr(mo.date);
    setModalCtx({ mode: 'edit', momentId: mo.id, ymd: mo.date });
  }, []);

  useEffect(() => {
    if (modalCtx?.mode !== 'view' || !modalCtx.ymd) return;
    const list = byDate.get(modalCtx.ymd);
    if (!list?.length) {
      setTitle('');
      setNote('');
      setDateStr(modalCtx.ymd);
      setModalCtx({ mode: 'add', dateStr: modalCtx.ymd });
    }
  }, [moments, modalCtx, byDate]);

  const onSave = async e => {
    e.preventDefault();
    if (!coupleId || !title.trim() || !dateStr) return;
    setSaving(true);
    setSnapErr('');
    try {
      if (modalCtx?.mode === 'edit' && modalCtx.momentId) {
        await updateDoc(doc(db, 'moments', modalCtx.momentId), {
          title: title.trim(),
          date: dateStr,
          note: note.trim(),
        });
        setModalCtx({ mode: 'view', ymd: dateStr });
      } else {
        await addDoc(collection(db, 'moments'), {
          coupleId,
          title: title.trim(),
          date: dateStr,
          note: note.trim(),
          createdAt: serverTimestamp(),
        });
        setModalCtx({ mode: 'view', ymd: dateStr });
      }
    } catch (err) {
      setSnapErr(err?.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async mo => {
    if (!window.confirm(`Remove “${mo.title}”?`)) return;
    setDeletingId(mo.id);
    setSnapErr('');
    try {
      await deleteDoc(doc(db, 'moments', mo.id));
    } catch (err) {
      setSnapErr(err?.message || 'Could not delete.');
    } finally {
      setDeletingId(null);
    }
  };

  const cells = useMemo(() => calendarCells(viewYear, viewMonth), [viewYear, viewMonth]);

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const viewList = modalCtx?.mode === 'view' && modalCtx.ymd ? byDate.get(modalCtx.ymd) ?? [] : [];

  const modalTitle =
    modalCtx?.mode === 'view' ? formatNice(modalCtx.ymd) : modalCtx?.mode === 'edit' ? 'Edit moment' : 'New moment';
  const modalEmoji = modalCtx?.mode === 'view' ? '📅' : modalCtx?.mode === 'edit' ? '✏️' : '➕';

  return (
    <div className="momentsPage">
      <div className="momentsBgParallax" style={{ transform: `translate3d(0, ${parallaxY}px, 0)` }} aria-hidden>
        <div className="momentsBgLayer momentsBgLayer--a" />
        <div className="momentsBgLayer momentsBgLayer--b" />
      </div>
      <div className="momentsVignette" aria-hidden />
      <div className="momentsGradient" aria-hidden />
      <div className="momentsSparkles" aria-hidden>
        {Array.from({ length: 18 }, (_, i) => (
          <span
            key={i}
            className="momentsSpark"
            style={{
              '--d': `${4 + (i % 5)}s`,
              '--x': `${(i * 47) % 100}%`,
              '--y': `${(i * 23) % 88}%`,
              animationDelay: `${i * 0.35}s`,
            }}
          />
        ))}
      </div>
      <div className="momentsHearts" aria-hidden>
        {['💕', '💗', '✨', '💖', '💜', '🤍'].map((h, i) => (
          <span
            key={i}
            className="momentsHeart"
            style={{
              '--f': `${16 + i * 3}s`,
              '--l': `${6 + i * 14}%`,
              animationDelay: `${i * 2.2}s`,
            }}
          >
            {h}
          </span>
        ))}
      </div>

      {burst ? (
        <div className="momentsClickBurst" aria-hidden key={burst.id}>
          <div className="momentsClickBurstOrigin" style={{ left: burst.cx, top: burst.cy }}>
            {Array.from({ length: BURST_PARTICLE_N }, (_, i) => (
              <span
                key={i}
                className="momentsClickParticle"
                style={{
                  '--burst-a': `${(i / BURST_PARTICLE_N) * 360}deg`,
                  '--burst-d': `${26 + (i % 5) * 8}px`,
                  '--i': i,
                }}
              />
            ))}
          </div>
        </div>
      ) : null}

      <div className="momentsShell" ref={shellRef}>
        <Link to="/home" className="momentsBack">
          ← Home
        </Link>

        <header className="momentsHeader">
          <h1 className="momentsTitle">Moments</h1>
          <p className="momentsSub">Your couple calendar — dates that matter 💫</p>
        </header>

        {(resolveErr || snapErr) && <div className="momentsError">{resolveErr || snapErr}</div>}

        {!coupleId && !resolveErr ? <p className="momentsHint">Connecting to your pair…</p> : null}

        <section className="momentsSection momentsAnimIn" style={{ animationDelay: '0.06s' }}>
          <h2 className="momentsSectionTitle">Upcoming</h2>
          {upcoming.length === 0 ? (
            <div className="momentsEmpty momentsCard">No upcoming dates yet — tap a day or ➕ below ✨</div>
          ) : (
            <ul className="momentsUpcoming">
              {upcoming.map(mo => {
                const n = daysFromToday(mo.date);
                return (
                  <li key={mo.id}>
                    <button type="button" className="momentsCard momentsUpCard" onClick={() => openDayModal(mo.date)}>
                      <span className="momentsUpDate">{formatNice(mo.date)}</span>
                      <span className="momentsUpTitle">{mo.title}</span>
                      <span className="momentsUpMeta">
                        {n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 ? `In ${n} days` : 'Past'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="momentsSection momentsCalSection momentsAnimIn" style={{ animationDelay: '0.12s' }}>
          <p className="momentsCalTooltip" role="note">
            {DAY_TOOLTIP}
          </p>
          <div className="momentsCalNav">
            <button
              type="button"
              className="momentsNavBtn"
              onClick={() => {
                if (viewMonth === 0) {
                  setViewMonth(11);
                  setViewYear(y => y - 1);
                } else setViewMonth(m => m - 1);
              }}
            >
              ←
            </button>
            <h2 className="momentsCalTitle">{monthLabel}</h2>
            <button
              type="button"
              className="momentsNavBtn"
              onClick={() => {
                if (viewMonth === 11) {
                  setViewMonth(0);
                  setViewYear(y => y + 1);
                } else setViewMonth(m => m + 1);
              }}
            >
              →
            </button>
          </div>
          <div className="momentsCalGrid">
            {WEEK.map(d => (
              <div key={d} className="momentsCalDow">
                {d}
              </div>
            ))}
            {cells.map(c => {
              if (c.type === 'pad') return <div key={c.key} className="momentsCalCell momentsCalCell--pad" />;
              const has = byDate.has(c.ymd);
              const isToday = c.ymd === todayYmd();
              return (
                <button
                  key={c.key}
                  type="button"
                  title={DAY_TOOLTIP}
                  className={`momentsCalCell momentsCalCell--day ${has ? 'momentsCalCell--mark' : ''} ${isToday ? 'momentsCalCell--today' : ''} ${pulseYmd === c.ymd ? 'momentsCalCell--magicPulse' : ''}`}
                  onClick={e => onDayCellClick(e, c.ymd)}
                >
                  <span className="momentsCalDayNum">{c.day}</span>
                  {has ? (
                    <span className="momentsCalHeart" aria-hidden>
                      ❤️
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </section>

        {nextBannerText ? (
          <div className="momentsNextBanner momentsCard momentsCard--glow momentsAnimIn" style={{ animationDelay: '0.18s' }}>
            <p className="momentsNextBannerText">{nextBannerText}</p>
          </div>
        ) : null}

        <button type="button" className="momentsFab" onClick={openFabAdd}>
          <span className="momentsFabPlus" aria-hidden>
            +
          </span>
          Add Special Moment
        </button>
      </div>

      <GameModal
        className="gamesModalRoot--moments"
        open={modalVisible}
        onClose={closeModal}
        title={modalTitle}
        emoji={modalEmoji}
      >
        {modalOpen && modalCtx ? (
          <>
            {modalCtx.mode === 'view' && (
              <div className="momentsModalView">
                <p className="momentsModalDateLine">{formatNice(modalCtx.ymd)}</p>
                <ul className="momentsDetailList">
                  {viewList.map(mo => (
                    <li key={mo.id} className="momentsDetailCard">
                      <strong>{mo.title}</strong>
                      {mo.note ? <p>{mo.note}</p> : <p className="momentsDetailEmpty">No note — tap Edit to add 💭</p>}
                      <div className="momentsDetailActions">
                        <button type="button" className="momentsBtnSm momentsBtnSmGhost" onClick={() => startEdit(mo)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="momentsBtnSm momentsBtnSmDanger"
                          disabled={deletingId === mo.id}
                          onClick={() => onDelete(mo)}
                        >
                          {deletingId === mo.id ? '…' : 'Delete'}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                <button type="button" className="momentsBtn momentsBtnSecondary momentsModalAddAnother" onClick={() => goAddForYmd(modalCtx.ymd)}>
                  + Add another for this day
                </button>
              </div>
            )}

            {(modalCtx.mode === 'add' || modalCtx.mode === 'edit') && (
              <form className="momentsForm" onSubmit={onSave}>
                <label className="momentsLabel">Title</label>
                <input
                  className="momentsInput"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Anniversary, birthday, first date…"
                  required
                  maxLength={120}
                />
                <label className="momentsLabel">Date</label>
                <input className="momentsInput" type="date" value={dateStr} onChange={e => setDateStr(e.target.value)} required />
                <label className="momentsLabel">Note</label>
                <textarea
                  className="momentsTextarea"
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="A sweet detail to remember…"
                  rows={4}
                  maxLength={2000}
                />
                <div className="momentsFormActions">
                  <button type="button" className="momentsBtn momentsBtnGhost" onClick={closeModal}>
                    Close
                  </button>
                  {modalCtx.mode === 'edit' ? (
                    <button type="button" className="momentsBtn momentsBtnGhost" onClick={() => setModalCtx({ mode: 'view', ymd: modalCtx.ymd })}>
                      Cancel
                    </button>
                  ) : null}
                  <button type="submit" className="momentsBtn momentsBtnPrimary" disabled={saving || !coupleId}>
                    {saving ? 'Saving…' : 'Save 💖'}
                  </button>
                </div>
              </form>
            )}
          </>
        ) : null}
      </GameModal>
    </div>
  );
}
