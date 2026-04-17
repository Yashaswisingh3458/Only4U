import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  pickRandomTruthDare,
  COMPATIBILITY_QUIZ,
  compatibilityPercent,
  pickRandomWyr,
  RAPID_FIRE_PROMPTS,
} from '../../data/coupleGamesData';
import {
  TWENTY_QUESTIONS_POOL,
  pickN,
  ROLE_SCENARIOS,
  LOVE_LETTER_PROMPTS,
  PLAYLIST_TASKS,
  DARE_BATTLE_DARES,
  ROASTS_LIGHT,
  MEMORY_COUPLE_PROMPTS,
  EMOJI_GUESSES,
  MINI_WHEEL_SEGMENTS,
  shuffle,
} from '../../data/gamesInteractiveData';
import TypingText from './TypingText';
import RippleButton from './RippleButton';
import './GamesHub.css';

const LOVE_KEY = 'only4u_love_note_sealed_v1';
const LOVE_KEY_LEGACY = 'onlyfu_love_note_sealed_v1';
const SECRET_KEY = 'only4u_secret_msg_v1';
const SECRET_KEY_LEGACY = 'onlyfu_secret_msg_v1';

function btnClass(primary) {
  return `gamesBtn gamesModalBtn ${primary ? 'gamesBtnPrimary' : ''}`.trim();
}

/* —— 20 Questions —— */
function TwentyQuestions() {
  const [qs] = useState(() => pickN(TWENTY_QUESTIONS_POOL, 5));
  const [i, setI] = useState(0);
  const q = qs[i];
  const done = i >= qs.length;

  return (
    <div className="gamesModalGame">
      <p className="gamesModalHint">5 random Qs · one at a time 💬</p>
      {!done && q ? (
        <>
          <p className="gamesModalQIndex">
            {i + 1} / {qs.length}
          </p>
          <TypingText key={`${i}-${q}`} text={q} className="gamesModalBig" speed={22} />
          <div className="gamesBtnRow gamesModalActions">
            <RippleButton
              type="button"
              className={btnClass(true)}
              onClick={() => {
                if (i >= qs.length - 1) setI(qs.length);
                else setI(x => x + 1);
              }}
            >
              {i >= qs.length - 1 ? 'Finish 🎉' : 'Next question →'}
            </RippleButton>
          </div>
        </>
      ) : (
        <p className="gamesModalBig">That’s a wrap! 🎉 Want deeper talk? Open again for 5 new ones.</p>
      )}
    </div>
  );
}

/* —— Truth / Dare —— */
const CATS = [
  { id: 'all', label: 'All' },
  { id: 'funny', label: 'Funny' },
  { id: 'romantic', label: 'Romantic' },
  { id: 'deep', label: 'Deep' },
  { id: 'naughty', label: 'Spicy·light' },
];

function TruthDareModal() {
  const [category, setCategory] = useState('all');
  const [card, setCard] = useState(() => pickRandomTruthDare('all'));
  const draw = () => setCard(pickRandomTruthDare(category));
  const label = card ? (card.type === 'truth' ? 'Truth' : 'Dare') : '';

  return (
    <div className="gamesModalGame">
      <div className="gamesChipRow gamesModalChips">
        {CATS.map(c => (
          <button
            key={c.id}
            type="button"
            className={`gamesChip ${category === c.id ? 'gamesChip--on' : ''}`}
            onClick={() => setCategory(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>
      <p className="gamesModalBadge">{label}</p>
      {card ? <TypingText key={card.text} text={card.text} className="gamesModalBig" speed={20} /> : null}
      <div className="gamesBtnRow gamesModalActions">
        <RippleButton type="button" className={btnClass(true)} onClick={draw}>
          Next ✨
        </RippleButton>
      </div>
    </div>
  );
}

/* —— Role swap —— */
function RoleSwap() {
  const [scenario, setScenario] = useState(() => ROLE_SCENARIOS[Math.floor(Math.random() * ROLE_SCENARIOS.length)]);
  const next = () => setScenario(ROLE_SCENARIOS[Math.floor(Math.random() * ROLE_SCENARIOS.length)]);

  return (
    <div className="gamesModalGame">
      <p className="gamesModalHint">Stay in character. No mercy (playful). 🎭</p>
      <TypingText key={scenario} text={scenario} className="gamesModalBig" speed={18} />
      <div className="gamesBtnRow gamesModalActions">
        <RippleButton type="button" className={btnClass(true)} onClick={next}>
          New scenario 🎲
        </RippleButton>
      </div>
    </div>
  );
}

/* —— Love letter speedrun —— */
function LoveLetterSpeedrun() {
  const [prompt, setPrompt] = useState(() => LOVE_LETTER_PROMPTS[Math.floor(Math.random() * LOVE_LETTER_PROMPTS.length)]);
  const [left, setLeft] = useState(120);
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (!on || left <= 0) return undefined;
    const id = window.setInterval(() => setLeft(s => s - 1), 1000);
    return () => window.clearInterval(id);
  }, [on, left]);

  const start = () => {
    setLeft(120);
    setOn(true);
  };
  const newPrompt = () => {
    setPrompt(LOVE_LETTER_PROMPTS[Math.floor(Math.random() * LOVE_LETTER_PROMPTS.length)]);
    setOn(false);
    setLeft(120);
  };

  const mm = String(Math.floor(left / 60)).padStart(2, '0');
  const ss = String(left % 60).padStart(2, '0');

  return (
    <div className="gamesModalGame">
      <p className="gamesModalTimer">
        {mm}:{ss}
      </p>
      <p className="gamesModalHint">Prompt — write fast, read aloud after ⏱️</p>
      <TypingText key={prompt} text={prompt} className="gamesModalBig" speed={16} />
      <textarea className="gamesTextarea gamesModalTextarea" placeholder="Your letter…" rows={4} />
      <div className="gamesBtnRow gamesModalActions">
        {!on ? (
          <RippleButton type="button" className={btnClass(true)} onClick={start}>
            Start 2:00 🔥
          </RippleButton>
        ) : null}
        <RippleButton type="button" className={btnClass()} onClick={newPrompt}>
          New prompt
        </RippleButton>
      </div>
    </div>
  );
}

/* —— Playlist roulette —— */
function PlaylistRoulette() {
  const [task, setTask] = useState(() => PLAYLIST_TASKS[Math.floor(Math.random() * PLAYLIST_TASKS.length)]);
  return (
    <div className="gamesModalGame">
      <p className="gamesModalHint">Music mission 🎧</p>
      <TypingText key={task} text={task} className="gamesModalBig" speed={14} />
      <div className="gamesBtnRow gamesModalActions">
        <RippleButton type="button" className={btnClass(true)} onClick={() => setTask(PLAYLIST_TASKS[Math.floor(Math.random() * PLAYLIST_TASKS.length)])}>
          Next task →
        </RippleButton>
      </div>
    </div>
  );
}

/* —— Compatibility —— */
function CompatibilityModal() {
  const [phase, setPhase] = useState('intro');
  const [answers1, setAnswers1] = useState(() => Array(COMPATIBILITY_QUIZ.length).fill(null));
  const [answers2, setAnswers2] = useState(() => Array(COMPATIBILITY_QUIZ.length).fill(null));
  const [qIndex, setQIndex] = useState(0);
  const pct = useMemo(() => compatibilityPercent(answers1, answers2), [answers1, answers2]);

  function pick(optionIdx) {
    if (phase !== 'p1' && phase !== 'p2') return;
    const next = [...(phase === 'p1' ? answers1 : answers2)];
    next[qIndex] = optionIdx;
    if (phase === 'p1') setAnswers1(next);
    else setAnswers2(next);

    if (qIndex < COMPATIBILITY_QUIZ.length - 1) setQIndex(qIndex + 1);
    else if (phase === 'p1') {
      setPhase('p2');
      setQIndex(0);
    } else setPhase('result');
  }

  function restart() {
    setPhase('intro');
    setAnswers1(Array(COMPATIBILITY_QUIZ.length).fill(null));
    setAnswers2(Array(COMPATIBILITY_QUIZ.length).fill(null));
    setQIndex(0);
  }

  const q = COMPATIBILITY_QUIZ[qIndex];

  if (phase === 'intro') {
    return (
      <div className="gamesModalGame">
        <p className="gamesModalBig">P1 answers all 10 → then P2 without peeking 👀</p>
        <RippleButton type="button" className={`${btnClass(true)} gamesModalFullBtn`} onClick={() => setPhase('p1')}>
          Start · Partner 1
        </RippleButton>
      </div>
    );
  }

  if (phase === 'result') {
    return (
      <div className="gamesModalGame">
        <p className="gamesModalTimer">{pct}%</p>
        <TypingText
          key={String(pct)}
          text={
            pct >= 80
              ? 'Soul-sync energy! Keep choosing each other.'
              : pct >= 50
                ? 'Solid overlap + fun differences. Chat the gaps.'
                : 'Spicy mismatch? Curiosity > judgment—for fun only!'
          }
          className="gamesModalBig"
          speed={20}
        />
        <RippleButton type="button" className={btnClass(true)} onClick={restart}>
          Again 🔄
        </RippleButton>
      </div>
    );
  }

  return (
    <div className="gamesModalGame">
      <p className="gamesModalHint">
        {phase === 'p1' ? 'P1' : 'P2'} · {qIndex + 1}/{COMPATIBILITY_QUIZ.length}
      </p>
      <p className="gamesModalQTitle">{q.q}</p>
      <div className="gamesModalStack">
        {q.options.map((opt, i) => (
          <RippleButton key={i} type="button" className={btnClass()} onClick={() => pick(i)}>
            {opt}
          </RippleButton>
        ))}
      </div>
    </div>
  );
}

/* —— WYR —— */
function WouldYouRatherModal() {
  const [round, setRound] = useState(() => pickRandomWyr());
  const [p1, setP1] = useState(null);
  const [p2, setP2] = useState(null);
  const next = () => {
    setRound(pickRandomWyr());
    setP1(null);
    setP2(null);
  };

  return (
    <div className="gamesModalGame">
      <p className="gamesModalBig">
        <strong className="gamesModalA">A:</strong> {round.a}
      </p>
      <p className="gamesModalBig">
        <strong className="gamesModalB">B:</strong> {round.b}
      </p>
      <p className="gamesModalHint">P1 picks → P2 picks</p>
      <div className="gamesBtnRow">
        <RippleButton type="button" className={btnClass(p1 === 'a')} onClick={() => setP1('a')}>
          P1: A
        </RippleButton>
        <RippleButton type="button" className={btnClass(p1 === 'b')} onClick={() => setP1('b')}>
          P1: B
        </RippleButton>
      </div>
      <div className="gamesBtnRow">
        <RippleButton type="button" className={btnClass(p2 === 'a')} onClick={() => setP2('a')}>
          P2: A
        </RippleButton>
        <RippleButton type="button" className={btnClass(p2 === 'b')} onClick={() => setP2('b')}>
          P2: B
        </RippleButton>
      </div>
      {p1 && p2 ? (
        <p className="gamesModalResult">{p1 === p2 ? '🎉 Match! Same pick.' : '💫 Different — defend your choice in 10s.'}</p>
      ) : null}
      <RippleButton type="button" className={`${btnClass(true)} gamesModalFullBtn`} onClick={next}>
        Next round →
      </RippleButton>
    </div>
  );
}

/* —— Rapid fire —— */
function shufflePrompts() {
  return shuffle([...RAPID_FIRE_PROMPTS]);
}

function RapidFireModal() {
  const [order] = useState(shufflePrompts);
  const [idx, setIdx] = useState(0);
  const [left, setLeft] = useState(10);
  const [running, setRunning] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!running) return undefined;
    timerRef.current = window.setInterval(() => {
      setLeft(s => {
        if (s <= 1) {
          setIdx(i => (i + 1) % order.length);
          return 10;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(timerRef.current);
  }, [running, order.length]);

  const prompt = order[idx % order.length];

  return (
    <div className="gamesModalGame">
      <p className="gamesModalTimer">{left}s</p>
      <TypingText key={`${idx}-${prompt}`} text={prompt} className="gamesModalBig" speed={12} />
      <div className="gamesBtnRow gamesModalActions">
        {!running ? (
          <RippleButton type="button" className={btnClass(true)} onClick={() => { setLeft(10); setRunning(true); }}>
            Go ⚡
          </RippleButton>
        ) : (
          <RippleButton type="button" className={btnClass()} onClick={() => setRunning(false)}>
            Pause
          </RippleButton>
        )}
        <RippleButton
          type="button"
          className={btnClass()}
          onClick={() => {
            setIdx(i => (i + 1) % order.length);
            setLeft(10);
          }}
        >
          Skip
        </RippleButton>
      </div>
    </div>
  );
}

/* —— Dare battle —— */
function DareBattle() {
  const [dare, setDare] = useState(() => DARE_BATTLE_DARES[Math.floor(Math.random() * DARE_BATTLE_DARES.length)]);
  return (
    <div className="gamesModalGame">
      <p className="gamesModalHint">Double consent always 🔥</p>
      <TypingText key={dare} text={dare} className="gamesModalBig" speed={16} />
      <RippleButton type="button" className={`${btnClass(true)} gamesModalFullBtn`} onClick={() => setDare(DARE_BATTLE_DARES[Math.floor(Math.random() * DARE_BATTLE_DARES.length)])}>
        Next dare →
      </RippleButton>
    </div>
  );
}

/* —— Roast —— */
function RoastPartner() {
  const [roast, setRoast] = useState(() => ROASTS_LIGHT[Math.floor(Math.random() * ROASTS_LIGHT.length)]);
  return (
    <div className="gamesModalGame">
      <p className="gamesModalHint">Friendly only · laugh together 😂</p>
      <TypingText key={roast} text={roast} className="gamesModalBig" speed={14} />
      <RippleButton type="button" className={`${btnClass(true)} gamesModalFullBtn`} onClick={() => setRoast(ROASTS_LIGHT[Math.floor(Math.random() * ROASTS_LIGHT.length)])}>
        New roast
      </RippleButton>
    </div>
  );
}

/* —— Memory match prompts —— */
function MemoryMatchCouple() {
  const [i, setI] = useState(0);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const prompt = MEMORY_COUPLE_PROMPTS[i % MEMORY_COUPLE_PROMPTS.length];

  const next = () => {
    setI(x => x + 1);
    setA('');
    setB('');
  };

  return (
    <div className="gamesModalGame">
      <p className="gamesModalHint">Both answer · compare memories 💞</p>
      <TypingText key={prompt} text={prompt} className="gamesModalBig" speed={18} />
      <label className="gamesModalLabel">Partner 1</label>
      <input className="gamesModalInput" value={a} onChange={e => setA(e.target.value)} placeholder="Your answer…" />
      <label className="gamesModalLabel">Partner 2</label>
      <input className="gamesModalInput" value={b} onChange={e => setB(e.target.value)} placeholder="Your answer…" />
      <RippleButton type="button" className={`${btnClass(true)} gamesModalFullBtn`} onClick={next}>
        Next prompt →
      </RippleButton>
    </div>
  );
}

/* —— Emoji guess —— */
function EmojiGuess() {
  const [item, setItem] = useState(() => EMOJI_GUESSES[Math.floor(Math.random() * EMOJI_GUESSES.length)]);
  const [show, setShow] = useState(false);

  const next = () => {
    setItem(EMOJI_GUESSES[Math.floor(Math.random() * EMOJI_GUESSES.length)]);
    setShow(false);
  };

  return (
    <div className="gamesModalGame">
      <p className="gamesModalEmojiHuge" aria-hidden>
        {item.emojis}
      </p>
      <p className="gamesModalHint">Guess the couple moment 🤔</p>
      {!show ? (
        <RippleButton type="button" className={btnClass(true)} onClick={() => setShow(true)}>
          Reveal answer
        </RippleButton>
      ) : (
        <TypingText key={item.answer} text={item.answer} className="gamesModalBig" speed={15} />
      )}
      <RippleButton type="button" className={`${btnClass()} gamesModalFullBtn`} onClick={next}>
        Next puzzle →
      </RippleButton>
    </div>
  );
}

/* —— Quick tap —— */
function QuickTap() {
  const [phase, setPhase] = useState('idle');
  const [ms, setMs] = useState(null);
  const t0 = useRef(0);
  const armIdRef = useRef(null);

  useEffect(() => {
    return () => {
      if (armIdRef.current) window.clearTimeout(armIdRef.current);
    };
  }, []);

  function startRound() {
    if (armIdRef.current) window.clearTimeout(armIdRef.current);
    setMs(null);
    setPhase('arming');
    const delay = 900 + Math.random() * 2400;
    armIdRef.current = window.setTimeout(() => {
      armIdRef.current = null;
      setPhase('go');
      t0.current = performance.now();
    }, delay);
  }

  function tap() {
    if (phase === 'idle' || phase === 'early' || phase === 'result') {
      startRound();
      return;
    }
    if (phase === 'arming') {
      if (armIdRef.current) window.clearTimeout(armIdRef.current);
      armIdRef.current = null;
      setPhase('early');
      return;
    }
    if (phase === 'go') {
      setMs(Math.round(performance.now() - t0.current));
      setPhase('result');
    }
  }

  let zoneClass = 'gamesReactionZone gamesModalTap';
  let label = 'Tap to start';
  if (phase === 'arming') {
    zoneClass += ' gamesReactionZone--wait';
    label = 'Wait…';
  } else if (phase === 'go') {
    zoneClass += ' gamesReactionZone--go';
    label = 'TAP!';
  } else if (phase === 'early') {
    zoneClass += ' gamesReactionZone--ready';
    label = 'Too early — tap retry';
  } else if (phase === 'result') {
    label = ms != null ? `${ms} ms` : 'Tap';
  }

  return (
    <div className="gamesModalGame">
      <p className="gamesModalHint">Green = tap fast! Compare scores ⚡</p>
      <RippleButton type="button" className={zoneClass} onClick={tap}>
        {label}
      </RippleButton>
    </div>
  );
}

/* —— Love notes & secret —— */
function SealedNoteModal({ storageKey, title }) {
  const [draft, setDraft] = useState('');
  const [sealed, setSealed] = useState(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    try {
      const legacyKey = storageKey === LOVE_KEY ? LOVE_KEY_LEGACY : SECRET_KEY_LEGACY;
      const raw = sessionStorage.getItem(storageKey) || sessionStorage.getItem(legacyKey);
      if (raw) setSealed(raw);
    } catch {
      /* ignore */
    }
  }, [storageKey]);

  function seal() {
    const t = draft.trim();
    if (!t) return;
    try {
      sessionStorage.setItem(storageKey, t);
    } catch {
      /* ignore */
    }
    setSealed(t);
    setDraft('');
    setRevealed(false);
  }

  return (
    <div className="gamesModalGame">
      <p className="gamesModalHint">{title}</p>
      {!sealed && (
        <>
          <textarea className="gamesTextarea gamesModalTextarea" value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write something…" maxLength={2000} />
          <RippleButton type="button" className={`${btnClass(true)} gamesModalFullBtn`} onClick={seal} disabled={!draft.trim()}>
            Seal 🔒
          </RippleButton>
        </>
      )}
      {sealed && !revealed && (
        <>
          <p className="gamesModalBig">Pass the phone… 📲</p>
          <RippleButton type="button" className={`${btnClass(true)} gamesModalFullBtn`} onClick={() => setRevealed(true)}>
            Reveal 💌
          </RippleButton>
        </>
      )}
      {sealed && revealed && (
        <>
          <TypingText key={sealed} text={sealed} className="gamesModalBig" speed={8} />
          <RippleButton
            type="button"
            className={btnClass()}
            onClick={() => {
              try {
                sessionStorage.removeItem(storageKey);
              } catch {
                /* ignore */
              }
              setSealed(null);
              setRevealed(false);
            }}
          >
            Clear
          </RippleButton>
        </>
      )}
    </div>
  );
}

/* —— Spin mini —— */
function SpinMini() {
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState(null);

  const spin = () => {
    if (spinning) return;
    setSpinning(true);
    setWinner(null);
    window.setTimeout(() => {
      setWinner(Math.floor(Math.random() * MINI_WHEEL_SEGMENTS.length));
      setSpinning(false);
    }, 2200);
  };

  const seg = winner != null ? MINI_WHEEL_SEGMENTS[winner] : null;

  return (
    <div className="gamesModalGame gamesModalSpin">
      <div className={`gamesMiniWheelRing ${spinning ? 'gamesMiniWheelRing--spin' : ''}`} aria-hidden>
        {MINI_WHEEL_SEGMENTS.map((s, i) => (
          <span key={s.emoji} className={`gamesMiniWheelItem ${winner === i ? 'gamesMiniWheelItem--win' : ''}`}>
            {s.emoji}
          </span>
        ))}
      </div>
      <RippleButton type="button" className={`${btnClass(true)} gamesModalFullBtn`} onClick={spin} disabled={spinning}>
        {spinning ? 'Spinning…' : 'Spin! 🎯'}
      </RippleButton>
      {seg && !spinning ? (
        <div className="gamesModalSpinResult">
          <span className="gamesModalSpinEmoji">{seg.emoji}</span>
          <TypingText key={seg.label} text={seg.label} className="gamesModalBig" speed={22} />
        </div>
      ) : null}
    </div>
  );
}

/* —— Mini arcade (compact) —— */
const EMOJIS = ['💕', '💖', '💗', '💘', '💝', '💞', '💟', '❤️'];

function linesWinner(cells) {
  const wins = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const [a, b, c] of wins) {
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) return cells[a];
  }
  if (cells.every(Boolean)) return 'draw';
  return null;
}

function TicTacToeMini() {
  const [cells, setCells] = useState(Array(9).fill(null));
  const [xNext, setXNext] = useState(true);
  const win = useMemo(() => linesWinner(cells), [cells]);
  const play = i => {
    if (cells[i] || win) return;
    const next = [...cells];
    next[i] = xNext ? 'X' : 'O';
    setCells(next);
    setXNext(!xNext);
  };
  return (
    <div>
      <p className="gamesModalHint">{win ? (win === 'draw' ? 'Draw!' : `${win} wins`) : `${xNext ? 'X' : 'O'} turn`}</p>
      <div className="gamesTttGrid">
        {cells.map((v, i) => (
          <button key={i} type="button" className="gamesTttCell" onClick={() => play(i)} disabled={Boolean(win)}>
            {v}
          </button>
        ))}
      </div>
      <RippleButton type="button" className={btnClass()} onClick={() => { setCells(Array(9).fill(null)); setXNext(true); }}>
        Reset
      </RippleButton>
    </div>
  );
}

function MemoryMini() {
  const [deck, setDeck] = useState([]);
  const [open, setOpen] = useState([]);
  const [matched, setMatched] = useState(new Set());

  const init = useCallback(() => {
    const pair = [...EMOJIS, ...EMOJIS];
    for (let i = pair.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pair[i], pair[j]] = [pair[j], pair[i]];
    }
    setDeck(pair.map((emoji, id) => ({ id, emoji })));
    setOpen([]);
    setMatched(new Set());
  }, []);

  useEffect(() => {
    init();
  }, [init]);

  const flip = id => {
    if (open.includes(id) || matched.has(id) || open.length >= 2) return;
    const nextOpen = [...open, id];
    setOpen(nextOpen);
    if (nextOpen.length === 2) {
      const [x, y] = nextOpen;
      const ca = deck.find(c => c.id === x);
      const cb = deck.find(c => c.id === y);
      if (ca && cb && ca.emoji === cb.emoji) {
        setMatched(m => new Set([...m, x, y]));
        setOpen([]);
      } else window.setTimeout(() => setOpen([]), 600);
    }
  };

  return (
    <div>
      <div className="gamesMemoryGrid">
        {deck.map(c => {
          const isOpen = open.includes(c.id) || matched.has(c.id);
          return (
            <button
              key={c.id}
              type="button"
              className={`gamesMemCard ${isOpen ? 'gamesMemCard--open' : ''} ${matched.has(c.id) ? 'gamesMemCard--matched' : ''}`}
              onClick={() => flip(c.id)}
              disabled={matched.has(c.id)}
            >
              {isOpen ? c.emoji : '?'}
            </button>
          );
        })}
      </div>
      <RippleButton type="button" className={btnClass(true)} onClick={init}>
        Shuffle
      </RippleButton>
    </div>
  );
}

function MiniArcadeModal() {
  const [tab, setTab] = useState('ttt');
  return (
    <div className="gamesModalGame">
      <div className="gamesArcadeTabs">
        {[
          { id: 'ttt', label: 'Tic-tac-toe' },
          { id: 'mem', label: 'Memory' },
        ].map(t => (
          <button key={t.id} type="button" className={`gamesArcadeTab ${tab === t.id ? 'gamesArcadeTab--active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'ttt' && <TicTacToeMini />}
      {tab === 'mem' && <MemoryMini />}
    </div>
  );
}

const MAP = {
  'twenty-questions': TwentyQuestions,
  'truth-dare': TruthDareModal,
  'role-swap': RoleSwap,
  'love-letter': LoveLetterSpeedrun,
  'playlist': PlaylistRoulette,
  compatibility: CompatibilityModal,
  wyr: WouldYouRatherModal,
  'rapid-fire': RapidFireModal,
  'dare-battle': DareBattle,
  roast: RoastPartner,
  'memory-couple': MemoryMatchCouple,
  'emoji-guess': EmojiGuess,
  'quick-tap': QuickTap,
  'love-notes': () => <SealedNoteModal storageKey={LOVE_KEY} title="Seal a sweet note · pass phone 💌" />,
  secret: () => <SealedNoteModal storageKey={SECRET_KEY} title="Secret message · for their eyes only 🤫" />,
  'spin-mini': SpinMini,
  arcade: MiniArcadeModal,
};

export default function GamesModalContent({ gameId }) {
  const Comp = MAP[gameId];
  if (!Comp) return <p className="gamesModalHint">Pick a game from the hub.</p>;
  return <Comp />;
}
