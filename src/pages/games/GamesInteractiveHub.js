import React, { useMemo, useRef, useState } from 'react';
import { COUPLE_MICRO_GAMES } from '../../data/coupleGamesData';
import GameModal from './GameModal';
import GamesModalContent from './GamesModalContent';
import './GamesHub.css';

const GAME_CARDS = [
  { id: 'twenty-questions', icon: '❓', title: '20 Questions', sub: '5 random · next' },
  { id: 'truth-dare', icon: '❤️', title: 'Truth Dare Surprise', sub: 'Categories + next' },
  { id: 'role-swap', icon: '🎭', title: 'Role Swap', sub: 'Random scenario' },
  { id: 'love-letter', icon: '📝', title: 'Love Letter Speedrun', sub: '2 min + prompt' },
  { id: 'playlist', icon: '🎵', title: 'Playlist Roulette', sub: 'Random music task' },
  { id: 'compatibility', icon: '🧠', title: 'Compatibility Quiz', sub: '10 Q · match %' },
  { id: 'wyr', icon: '🎯', title: 'Would You Rather', sub: 'Both pick · next' },
  { id: 'rapid-fire', icon: '⚡', title: 'Rapid Fire', sub: '10s timer' },
  { id: 'dare-battle', icon: '🔥', title: 'Dare Battle', sub: 'Random dare' },
  { id: 'roast', icon: '😂', title: 'Roast (kind)', sub: 'Funny only' },
  { id: 'memory-couple', icon: '💞', title: 'Memory Match', sub: 'Both answer' },
  { id: 'emoji-guess', icon: '🎭', title: 'Emoji Guess', sub: 'Guess + reveal' },
  { id: 'quick-tap', icon: '⚡', title: 'Quick Tap', sub: 'Reaction ms' },
  { id: 'love-notes', icon: '💌', title: 'Love Notes', sub: 'Seal & reveal' },
  { id: 'secret', icon: '🤫', title: 'Secret Message', sub: 'Hidden reveal' },
  { id: 'spin-mini', icon: '🎯', title: 'Spin Mini', sub: 'Tiny wheel' },
  { id: 'arcade', icon: '🎲', title: 'Mini Arcade', sub: 'Tic-tac-toe · memory' },
];

export default function GamesInteractiveHub() {
  const [modalId, setModalId] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [session, setSession] = useState(0);
  const closeTimerRef = useRef(null);

  const [ideaItem, setIdeaItem] = useState(null);
  const [ideaVisible, setIdeaVisible] = useState(false);
  const ideaCloseRef = useRef(null);

  const open = id => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setModalId(id);
    setSession(s => s + 1);
    setModalVisible(true);
  };

  const close = () => {
    setModalVisible(false);
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setModalId(null);
      closeTimerRef.current = null;
    }, 380);
  };

  const ideaOpenTimerRef = useRef(null);

  const openIdea = item => {
    if (ideaCloseRef.current) window.clearTimeout(ideaCloseRef.current);
    if (ideaOpenTimerRef.current) window.clearTimeout(ideaOpenTimerRef.current);
    close();
    ideaOpenTimerRef.current = window.setTimeout(() => {
      ideaOpenTimerRef.current = null;
      setIdeaItem(item);
      setIdeaVisible(true);
    }, 420);
  };

  const closeIdea = () => {
    setIdeaVisible(false);
    ideaCloseRef.current = window.setTimeout(() => {
      setIdeaItem(null);
      ideaCloseRef.current = null;
    }, 380);
  };

  const meta = useMemo(() => GAME_CARDS.find(g => g.id === modalId), [modalId]);

  return (
    <>
      <h1 className="gamesHubTitle">Games Hub</h1>
      <p className="gamesHubLead">Tap a card — play in a sparkly modal. Close anytime. 🔮</p>

      <div className="gamesHubGrid">
        {GAME_CARDS.map(c => (
          <button
            key={c.id}
            type="button"
            className="gamesHubCard gamesHubCard--btn"
            style={{ '--gx': '30%', '--gy': '20%' }}
            onClick={() => open(c.id)}
          >
            <span className="gamesHubCardIcon" aria-hidden>
              {c.icon}
            </span>
            <span className="gamesHubCardTitle">{c.title}</span>
            <span className="gamesHubCardSub">{c.sub}</span>
          </button>
        ))}
      </div>

      <section className="gamesHubSection" aria-labelledby="games-ideas-heading">
        <h2 id="games-ideas-heading" className="gamesHubSectionTitle">
          50+ quick two-player ideas
        </h2>
        <div className="gamesHubIdeas">
          {COUPLE_MICRO_GAMES.map((g, i) => (
            <button key={i} type="button" className="gamesHubIdeaRow gamesHubIdeaRow--btn" onClick={() => openIdea(g)}>
              <span className="gamesHubIdeaEmoji" aria-hidden>
                {g.emoji}
              </span>
              <div className="gamesHubIdeaBody">
                <strong>{g.title}</strong>
                <span className="gamesHubIdeaPreview">{g.how}</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      <GameModal open={modalVisible} onClose={close} title={meta?.title ?? 'Game'} emoji={meta?.icon}>
        {modalId ? <GamesModalContent key={session} gameId={modalId} /> : null}
      </GameModal>

      <GameModal className="gamesModalRoot--stack" open={ideaVisible} onClose={closeIdea} title={ideaItem?.title ?? 'Idea'} emoji={ideaItem?.emoji}>
        {ideaItem ? (
          <div className="gamesModalGame">
            <p className="gamesModalHint">How to play</p>
            <p className="gamesModalBig gamesIdeaExplain">{ideaItem.how}</p>
            <p className="gamesHint">Pass the phone, keep it light, laugh a lot 💫</p>
          </div>
        ) : null}
      </GameModal>
    </>
  );
}
