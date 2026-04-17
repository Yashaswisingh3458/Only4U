import {
  doc,
  // eslint-disable-next-line
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';

const TASK_POOL = [
  // Connection
  'Send a sweet voice note',
  'Do a 60-second eye contact challenge',
  'Have a 2-minute no-distraction call',
  'Send each other a 10-second video hello',
  'Do a one-minute gratitude voice call',
  'Ask: what do you need from me today?',
  'Ask: what made you feel loved recently?',
  'Send a supportive message before sleep',
  'Do a synchronized deep-breathing minute',
  'Tell each other a tiny secret wish',

  // Fun & Playful
  'Play a quick quiz together',
  'Mimic each other for 2 minutes',
  'Play rock-paper-scissors best of 5',
  'Send a random funny sticker battle',
  'Do a playful tongue twister challenge',
  'Do a quick dance challenge on call',
  'Play a quick this-or-that round',
  'Do a tiny roleplay scene together',
  'Do a mirror smile challenge for 30 seconds',
  'Draw a heart and show it on camera',
  'Play 20 questions about each other',
  'Do a lip sync battle on call',
  'Challenge each other to a typing speed test',
  'Play would you rather — 5 rounds',
  'Do an impression of each other',

  // Memories & Reflection
  'Share a random childhood memory',
  'Recreate your first chat message',
  'Talk about your first impression of each other',
  'Send your favorite couple selfie',
  'Take a screenshot and save this moment',
  'Share the story of your favorite date',
  'Remember the first song you shared together',
  'Talk about a goal you achieved together',
  'Share your most embarrassing moment together',
  'Describe the moment you knew you liked each other',

  // Gratitude & Appreciation
  'Share one thing you are grateful for today',
  'Compliment your partner in 5 words',
  'Talk about one thing you admire in each other',
  'Tell each other one proud moment this week',
  'Do a compliment relay — 3 each',
  'Write a two-line love note',
  'Say I love you in a creative way',
  'Say three cute nicknames for each other',
  'Tell your partner what made you smile today',
  'Send a cute good-luck message',

  // Dreams & Future
  'Plan a mini future trip together',
  'Create a tiny bucket-list item together',
  'Describe your perfect date night in 30 seconds',
  'Share your dream home vibe',
  'Pick one thing to do together this weekend',
  'Imagine your next reunion and describe it',
  'Plan one surprise text for later tonight',
  'Talk about a goal for this week',
  'Design your dream vacation in 60 seconds',
  'Describe where you see yourselves in 5 years',

  // Creative & Expressive
  'Ask each other a meaningful question',
  'Read a short poem to each other',
  'Exchange your top 3 songs of the day',
  'Choose a couple theme song for today',
  'Pick a matching profile status for today',
  'Describe your partner in one color',
  'Send your current mood with only emojis',
  'Describe your partner using only movie titles',
  'Write a haiku about your partner',
  'Create a secret handshake on video call',

  // Knowledge & Learning
  'Teach each other one new word',
  'Share your most used emoji and why',
  'Exchange one promise for tomorrow',
  'Pick a movie and watch the trailer together',
  'Share your current desktop or room vibe',
  'Guess each other favorite snack right now',
  'Share one thing you are excited for',
  'Answer: what makes us strong as a team?',
  'Ask one deep relationship question',
  'Tell each other a fun fact you learned today',
  'Share a book or show recommendation',
  'Swap your Spotify on repeat songs',

  // Challenges
  'Send a random memory from your gallery',
  'Share your favorite comfort food memory',
  'Talk about one thing you admire in each other',
  'Do a 30-second kindness challenge for each other',
  'Send a voice message only using rhymes',
  'Describe your morning in exactly 10 words',
  'List 5 things you love about each other simultaneously',
  'Send a photo of what you are looking at right now',
  'Describe your partner as a superhero',
  'Talk about one habit you want to build together',

  // Romantic
  'Share your dream home vibe',
  'Plan a virtual candle-lit dinner date',
  'Write each other a 3-sentence love letter',
  'Pick a star and name it after your relationship',
  'Talk about a moment that made your heart skip',
  'Share what outfit you think looks best on your partner',
  'Plan a surprise for your partner this week',
  'Describe your ideal lazy Sunday together',
  'Tell your partner one thing they do that melts your heart',
  'Pick a couple challenge from YouTube to try together',
];
export function generateDailyTasks() {
  const uniquePool = Array.from(
    new Set(TASK_POOL.map(task => task.trim()).filter(Boolean))
  );
  if (uniquePool.length < 10) {
    throw new Error('Task pool must contain at least 10 unique tasks.');
  }
  const shuffled = [...uniquePool].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, 10);
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function getDailyTaskDocId(coupleId, date) {
  return `${coupleId}_${date}`;
}

function sanitizeTasks(tasks) {
  const clean = Array.isArray(tasks)
    ? tasks.map(task => String(task || '').trim()).filter(Boolean)
    : [];
  const unique = Array.from(new Set(clean));
  return unique.slice(0, 10);
}

export function getTodayDateKey() {
  return getTodayKey();
}

export function getDailyTasksDocRef(coupleId, date = getTodayKey()) {
  const trimmedCoupleId = typeof coupleId === 'string' ? coupleId.trim() : '';
  if (!trimmedCoupleId) {
    throw new Error('coupleId is required.');
  }
  return doc(db, 'dailyTasks', getDailyTaskDocId(trimmedCoupleId, date));
}

// ✅ FIXED: Uses getDoc directly by document ID instead of a compound
// query — no composite Firestore index required, and no extra reads.
export async function getOrCreateDailyTasks(coupleId, date = getTodayKey()) {
  const trimmedCoupleId = typeof coupleId === 'string' ? coupleId.trim() : '';
  if (!trimmedCoupleId) {
    throw new Error('coupleId is required.');
  }

  const docRef = getDailyTasksDocRef(trimmedCoupleId, date);

  // Use a transaction so only one partner creates the doc if both open simultaneously
  await runTransaction(db, async tx => {
    const snap = await tx.get(docRef);
    if (snap.exists()) {
      const existing = sanitizeTasks(snap.data()?.tasks);
      if (existing.length === 10) return; // already good, nothing to do
    }
    // Create (or recreate if corrupted)
    tx.set(docRef, {
      coupleId: trimmedCoupleId,
      date,
      tasks: generateDailyTasks(),
      completedTasks: [],
      createdAt: serverTimestamp(),
    });
  });

  // Doc was created — the onSnapshot subscription in SpinWheel
  // will pick up the data automatically, no need to read back here.
  return [];
}

export function subscribeDailyTasks(coupleId, date, onChange, onError) {
  const ref = getDailyTasksDocRef(coupleId, date);
  return onSnapshot(
    ref,
    snap => {
      const data = snap.exists() ? snap.data() : null;
      const tasks = sanitizeTasks(data?.tasks);
      const completedTasks = Array.isArray(data?.completedTasks)
        ? data.completedTasks
            .filter(index => Number.isInteger(index) && index >= 0 && index < 10)
            .sort((a, b) => a - b)
        : [];
      onChange({
        exists: snap.exists(),
        tasks,
        completedTasks,
      });
    },
    err => {
      if (typeof onError === 'function') onError(err);
    }
  );
}