import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { db } from '../firebase';
import { getCoupleIdFromCouplesCollection } from '../firestore/couple';
import CallOverlay from '../components/call/CallOverlay';
import VideoCallOverlay from '../components/call/VideoCallOverlay';
import IncomingCallOverlay from '../components/call/IncomingCallOverlay';
import CallEndedOverlay from '../components/call/CallEndedOverlay';
import ChatHeader from '../components/chat/ChatHeader';
import { useCallSession, CALL_PHASE } from '../hooks/useCallSession';
import './Chat.css';

function formatTime(ts) {
  if (!ts) return '';
  const d = typeof ts.toDate === 'function' ? ts.toDate() : new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function tsToMs(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return 0;
}

function normalizeMessageType(raw, mediaUrl) {
  if (raw === 'image' || raw === 'video') return raw;
  if (typeof mediaUrl === 'string' && mediaUrl.trim()) return 'image';
  return 'text';
}

function messagePreviewLine(m) {
  const t = (m.text ?? '').trim().replace(/\s+/g, ' ');
  if (t) return t;
  if (m.type === 'image') return '[Image]';
  if (m.type === 'video') return '[Video]';
  return '';
}

function copyPayloadForMessage(m) {
  const t = (m.text ?? '').trim();
  if (t) return t;
  if (typeof m.mediaUrl === 'string' && m.mediaUrl.trim()) return m.mediaUrl.trim();
  return '';
}

/** Clipboard / OS sometimes omits `type`; infer from MIME or filename. */
function formatFirebaseError(err) {
  if (err == null) return 'Unknown error';
  if (typeof err !== 'object') return String(err);
  const code = typeof err.code === 'string' ? err.code : '';
  const name = typeof err.name === 'string' ? err.name : '';
  const message = typeof err.message === 'string' ? err.message : String(err);
  const custom = err.customData;
  let extra = '';
  if (custom && typeof custom === 'object') {
    try {
      extra = JSON.stringify(custom);
    } catch {
      extra = String(custom);
    }
  }
  const head = [code || name, message].filter(Boolean).join(' — ');
  return extra ? `${head} (${extra})` : head || message;
}

const LONG_PRESS_MS = 520;

function scrollMessagesEnd(el, behavior) {
  el?.scrollIntoView({ behavior, block: 'end' });
}

const CHAT_MSG_MENU_W = 200;

function getChatMessageMenuLayout(menu, uid) {
  const pad = 8;
  const estH = menu.message.senderId === uid ? 178 : 136;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 400;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 600;
  let left;
  let top;
  let transformOrigin = 'top left';

  if (menu.anchorRect) {
    const r = menu.anchorRect;
    const mine = menu.message.senderId === uid;
    if (mine) {
      left = r.right - CHAT_MSG_MENU_W;
      top = r.bottom + 8;
      transformOrigin = 'top right';
    } else {
      left = r.left;
      top = r.bottom + 8;
      transformOrigin = 'top left';
    }
  } else {
    left = menu.clientX ?? pad;
    top = (menu.clientY ?? pad) + 6;
    transformOrigin = 'top left';
  }

  left = Math.max(pad, Math.min(left, vw - CHAT_MSG_MENU_W - pad));
  top = Math.max(pad, Math.min(top, vh - estH - pad));

  return { left, top, transformOrigin };
}

export default function Chat() {
  const { user, profile } = useAuth();
  const uid = user?.uid ?? '';
  const partnerId = typeof profile?.partnerId === 'string' ? profile.partnerId.trim() : '';
  const [resolvedPartnerId, setResolvedPartnerId] = useState('');
  const effectivePartnerId = partnerId || resolvedPartnerId;
  const [partnerName, setPartnerName] = useState('');
  const [partnerEmail, setPartnerEmail] = useState('');
  const [coupleId, setCoupleId] = useState(null);
  const [resolveError, setResolveError] = useState('');
  const [resolving, setResolving] = useState(true);
  const {
    phase,
    startVoice,
    startVideo,
    acceptIncoming,
    rejectIncoming,
    endCall,
    setMicMuted,
    setCameraEnabled,
    localStream,
    remoteStream,
    callError,
    showVoiceUi,
    showVideoUi,
    showIncomingUi,
    showEndedUi,
  } = useCallSession({ uid, coupleId, partnerId: effectivePartnerId });
  const partnerOnlineDummy = true;

  const [messages, setMessages] = useState([]);
  const [snapError, setSnapError] = useState('');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const [pinnedMessageId, setPinnedMessageId] = useState(null);
  const [menu, setMenu] = useState(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);

  const messagesEndRef = useRef(null);
  const messagesScrollRef = useRef(null);
  const coupleIdRef = useRef(null);
  const textRef = useRef('');
  const longPressTimerRef = useRef(null);
  const menuRef = useRef(null);
  const markReadDoneRef = useRef(new Set());
  const preferInstantScrollRef = useRef(false);

  useEffect(() => {
    coupleIdRef.current = coupleId;
  }, [coupleId]);

  useEffect(() => {
    textRef.current = text;
  }, [text]);

  useEffect(() => {
    if (!partnerId && !resolvedPartnerId) {
      setPartnerName('');
      setPartnerEmail('');
    }
    let cancelled = false;
    const resolveId = async id => {
      try {
        const snap = await getDoc(doc(db, 'users', id));
        if (cancelled) return;
        const d = snap.exists() ? snap.data() : null;
        setPartnerName(typeof d?.displayName === 'string' ? d.displayName : typeof d?.name === 'string' ? d.name : '');
        setPartnerEmail(typeof d?.email === 'string' ? d.email : '');
      } catch {
        if (!cancelled) {
          setPartnerName('');
          setPartnerEmail('');
        }
      }
    };

    if (partnerId) {
      resolveId(partnerId);
    } else if (resolvedPartnerId) {
      resolveId(resolvedPartnerId);
    }

    return () => {
      cancelled = true;
    };
  }, [partnerId, resolvedPartnerId]);

  useEffect(() => {
    if (!coupleId || partnerId || !uid) {
      if (partnerId) setResolvedPartnerId('');
      return undefined;
    }

    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'couples', coupleId));
        if (cancelled || !snap.exists()) return;
        const data = snap.data();
        const fallbackId = data?.user1 === uid ? data?.user2 : data?.user2 === uid ? data?.user1 : '';
        if (typeof fallbackId === 'string' && fallbackId.trim()) {
          setResolvedPartnerId(fallbackId.trim());
        }
      } catch (err) {
        console.warn('[Chat] fallback partnerId resolution failed', err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [coupleId, partnerId, uid]);

  useEffect(() => {
    if (!uid) {
      setCoupleId(null);
      setResolving(false);
      return;
    }
    let cancelled = false;
    setResolving(true);
    setResolveError('');
    console.log('[Chat] resolving couple for uid:', uid);
    (async () => {
      try {
        const id = await getCoupleIdFromCouplesCollection(db, uid, partnerId);
        if (cancelled) return;
        console.log('[Chat] couple resolution result:', { uid, coupleId: id });
        if (!id) {
          console.warn('[Chat] no couple found for user');
          setResolveError('No active pairing. Invite or join a partner first.');
        }
        setCoupleId(id);
      } catch (e) {
        if (!cancelled) {
          console.error('[Chat] couple resolution error:', e);
          setResolveError(e?.message || 'Could not load pair. Please refresh.');
        }
      } finally {
        if (!cancelled) setResolving(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [uid, partnerId]);

  useEffect(() => {
    if (!coupleId) {
      setPinnedMessageId(null);
      return undefined;
    }
    const unsub = onSnapshot(
      doc(db, 'couples', coupleId),
      snap => {
        if (!snap.exists()) {
          setPinnedMessageId(null);
          return;
        }
        const pid = snap.data()?.pinnedMessageId;
        setPinnedMessageId(typeof pid === 'string' && pid.trim() ? pid.trim() : null);
      },
      () => setPinnedMessageId(null)
    );
    return () => unsub();
  }, [coupleId]);

  useEffect(() => {
    if (!coupleId) {
      setMessages([]);
      return undefined;
    }
    setSnapError('');
    console.log('[Chat] setting up message listener for coupleId:', coupleId);
    const q = query(collection(db, 'messages'), where('coupleId', '==', coupleId));
    const unsub = onSnapshot(
      q,
      snap => {
        try {
          console.log('[Chat] message snapshot received, docs:', snap.docs.length);
          const rows = snap.docs.map(d => {
            const data = d.data();
            if (!data) return null;
            const readBy = Array.isArray(data.readBy) ? data.readBy.filter(Boolean) : [];
            const mediaUrl = typeof data.mediaUrl === 'string' ? data.mediaUrl : '';
            const type = normalizeMessageType(data.type, mediaUrl);
            const msg = {
              id: d.id,
              senderId: data.senderId,
              coupleId: data.coupleId,
              text: typeof data.text === 'string' ? data.text : '',
              mediaUrl,
              type,
              timestamp: data.timestamp,
              readBy,
              highlighted: Boolean(data.highlighted),
            };
            console.log('[Chat] mapped message:', { id: msg.id, senderId: msg.senderId, text: msg.text?.slice(0, 20) });
            return msg;
          }).filter(Boolean);
          rows.sort((a, b) => tsToMs(a.timestamp) - tsToMs(b.timestamp));
          console.log('[Chat] final message count:', rows.length);
          setMessages(rows);
        } catch (err) {
          console.error('[Chat] message mapping error:', err);
          setSnapError('Failed to process messages.');
        }
      },
      err => {
        console.error('[Chat] onSnapshot error:', { code: err?.code, message: err?.message });
        setSnapError(err?.message || 'Failed to listen to messages.');
      }
    );
    return () => unsub();
  }, [coupleId]);

  const scrollToBottom = useCallback((instant = false) => {
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const behavior = instant || reduced ? 'auto' : 'smooth';
    const apply = () => {
      const sc = messagesScrollRef.current;
      if (sc) {
        sc.scrollTo({ top: sc.scrollHeight, behavior });
      } else {
        scrollMessagesEnd(messagesEndRef.current, behavior);
      }
    };
    requestAnimationFrame(() => {
      requestAnimationFrame(apply);
    });
    if (instant || reduced) {
      window.setTimeout(() => {
        const sc = messagesScrollRef.current;
        if (sc) sc.scrollTop = sc.scrollHeight;
      }, 0);
      window.setTimeout(() => {
        const sc = messagesScrollRef.current;
        if (sc) sc.scrollTop = sc.scrollHeight;
      }, 48);
    }
  }, []);

  useEffect(() => {
    if (!coupleId) return undefined;
    let cancelled = false;
    const instant = preferInstantScrollRef.current;
    preferInstantScrollRef.current = false;
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (cancelled) return;
        scrollToBottom(instant);
      });
    });
    const catchupMs = instant ? 0 : 240;
    const catchupId =
      catchupMs > 0
        ? window.setTimeout(() => {
            if (cancelled) return;
            const sc = messagesScrollRef.current;
            if (sc) sc.scrollTop = sc.scrollHeight;
          }, catchupMs)
        : 0;
    return () => {
      cancelled = true;
      cancelAnimationFrame(id);
      if (catchupId) window.clearTimeout(catchupId);
    };
  }, [coupleId, messages, scrollToBottom]);

  useEffect(() => {
    if (!coupleId || !uid || !partnerId || document.visibilityState !== 'visible') return;
    const unread = messages.filter(m => m.senderId && m.senderId !== uid && !m.readBy.includes(uid));
    if (!unread.length) return;
    const key = unread.map(m => m.id).join(',');
    if (markReadDoneRef.current.has(key)) return;
    markReadDoneRef.current.add(key);
    const batch = writeBatch(db);
    unread.slice(0, 400).forEach(m => {
      batch.update(doc(db, 'messages', m.id), { readBy: arrayUnion(uid) });
    });
    batch.commit().catch(() => {
      markReadDoneRef.current.delete(key);
    });
  }, [coupleId, uid, partnerId, messages]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible') markReadDoneRef.current.clear();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  useEffect(() => {
    if (!menu) return undefined;
    const close = e => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenu(null);
    };
    window.addEventListener('pointerdown', close, true);
    return () => window.removeEventListener('pointerdown', close, true);
  }, [menu]);

  const pinnedMessage = useMemo(
    () => (pinnedMessageId ? messages.find(m => m.id === pinnedMessageId) : null),
    [messages, pinnedMessageId]
  );

  const canSend = useMemo(() => text.trim().length > 0 && !sending && Boolean(coupleId) && Boolean(uid), [
    text,
    sending,
    coupleId,
    uid,
  ]);

  const messageMenuLayout = useMemo(() => (menu ? getChatMessageMenuLayout(menu, uid) : null), [menu, uid]);

  const exitSelection = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds([]);
  }, []);

  const toggleSelected = useCallback(id => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }, []);

  const enterSelectionWith = useCallback(id => {
    setSelectionMode(true);
    setSelectedIds([id]);
    setMenu(null);
  }, []);

  const clearLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  const onSend = async e => {
    e.preventDefault();
    const trimmed = text.trim();
    const cid = coupleIdRef.current;
    if (!trimmed || !cid || !uid) {
      if (!cid) setSnapError('Waiting for pairing...');
      return;
    }
    setSending(true);
    setSnapError('');
    try {
      preferInstantScrollRef.current = true;
      await addDoc(collection(db, 'messages'), {
        coupleId: cid,
        senderId: uid,
        type: 'text',
        text: trimmed,
        timestamp: serverTimestamp(),
        readBy: [uid],
      });
      setText('');
      scrollToBottom(true);
    } catch (err) {
      console.error('[Chat] send error:', err);
      setSnapError(formatFirebaseError(err));
    } finally {
      setSending(false);
    }
  };

  async function setPin(messageId) {
    if (!coupleId) return;
    try {
      const next = pinnedMessageId === messageId ? null : messageId;
      await updateDoc(doc(db, 'couples', coupleId), { pinnedMessageId: next });
    } catch (err) {
      setSnapError(err?.message || 'Could not update pin.');
    }
    setMenu(null);
  }

  async function removeMessage(messageId) {
    if (!window.confirm('Delete this message?')) return;
    try {
      await deleteDoc(doc(db, 'messages', messageId));
      if (pinnedMessageId === messageId && coupleId) {
        await updateDoc(doc(db, 'couples', coupleId), { pinnedMessageId: null });
      }
    } catch (err) {
      setSnapError(err?.message || 'Could not delete.');
    }
    setMenu(null);
    setSelectedIds(prev => prev.filter(x => x !== messageId));
  }

  async function copyText(t) {
    try {
      await navigator.clipboard.writeText(t);
    } catch {
      setSnapError('Copy not supported in this browser.');
    }
    setMenu(null);
  }

  async function bulkDelete() {
    const deletable = selectedIds.filter(id => {
      const m = messages.find(x => x.id === id);
      return m && m.senderId === uid;
    });
    if (!deletable.length) {
      setSnapError('You can only delete your own messages.');
      return;
    }
    if (!window.confirm(`Delete ${deletable.length} message(s)?`)) return;
    try {
      await Promise.all(deletable.map(id => deleteDoc(doc(db, 'messages', id))));
      if (pinnedMessageId && deletable.includes(pinnedMessageId) && coupleId) {
        await updateDoc(doc(db, 'couples', coupleId), { pinnedMessageId: null });
      }
    } catch (err) {
      setSnapError(err?.message || 'Could not delete.');
    }
    exitSelection();
  }

  async function bulkCopy() {
    const texts = selectedIds
      .map(id => messages.find(m => m.id === id))
      .filter(Boolean)
      .map(m => copyPayloadForMessage(m))
      .filter(Boolean);
    if (!texts.length) return;
    try {
      await navigator.clipboard.writeText(texts.join('\n'));
    } catch {
      setSnapError('Copy failed.');
    }
  }

  if (resolving) {
    return (
      <div className="chatPageShell">
        <div className="chatEmptyState">Loading chat…</div>
      </div>
    );
  }

  if (!coupleId) {
    return (
      <div className="chatPageShell">
        <header className="chatEmptyBar">
          <Link to="/home" className="chatBackToHome" aria-label="Back to home">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6" />
            </svg>
            Home
          </Link>
          <div>
            <h1 className="chatEmptyTitle">Chat</h1>
            <p className="chatEmptyHint">Messages</p>
          </div>
        </header>
        <div className="chatEmptyState">
          <div>
            <p className="chatEmptyLead">No partner yet</p>
            <p className="chatEmptyBody">
              Chat is only available when you are paired with someone. Invite or join with a code first.
            </p>
            <p className="chatEmptyLink">
              <Link to="/mode-selection">Set up pairing</Link>
            </p>
          </div>
        </div>
      </div>
    );
  }

  const mediaPhase = phase === CALL_PHASE.CONNECTED ? 'connected' : 'calling';

  return (
    <div className="chatPageShell chatPageShell--conversation">
      <ChatHeader
        partnerName={partnerName}
        partnerEmail={partnerEmail}
        partnerOnline={partnerOnlineDummy}
        onVoiceCall={startVoice}
        onVideoCall={startVideo}
      />

      {selectionMode && (
        <div className="chatSelectionBar" role="toolbar" aria-label="Selected messages">
          <button type="button" className="chatSelectionBtn" onClick={exitSelection}>
            Cancel
          </button>
          <span className="chatSelectionCount">{selectedIds.length} selected</span>
          <button type="button" className="chatSelectionBtn chatSelectionBtn--primary" onClick={bulkCopy}>
            Copy
          </button>
          <button type="button" className="chatSelectionBtn chatSelectionBtn--danger" onClick={bulkDelete}>
            Delete
          </button>
        </div>
      )}

      <IncomingCallOverlay
        open={showIncomingUi}
        partnerName={partnerName}
        partnerEmail={partnerEmail}
        onAcceptVideo={() => acceptIncoming('video')}
        onAcceptVoice={() => acceptIncoming('voice')}
        onReject={rejectIncoming}
      />

      <CallOverlay
        open={showVoiceUi}
        callPhase={mediaPhase}
        partnerName={partnerName}
        partnerEmail={partnerEmail}
        remoteStream={remoteStream}
        onMicToggle={setMicMuted}
        onClose={endCall}
      />

      <VideoCallOverlay
        open={showVideoUi}
        callPhase={mediaPhase}
        partnerName={partnerName}
        partnerEmail={partnerEmail}
        selfUserId={uid}
        localStream={localStream}
        remoteStream={remoteStream}
        onMicToggle={setMicMuted}
        onCameraToggle={setCameraEnabled}
        onClose={endCall}
      />

      <CallEndedOverlay open={showEndedUi} partnerName={partnerName} partnerEmail={partnerEmail} />

      <div className="chatMainColumn">
        {(resolveError || snapError || callError) && (
          <div className="chatInlineError" role="alert">
            <span>{resolveError || snapError || callError}</span>
            <button
              type="button"
              className="chatInlineErrorClose"
              onClick={() => {
                setResolveError('');
                setSnapError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  setResolveError('');
                  setSnapError('');
                }
              }}
              aria-label="Dismiss error message"
              title="Click to dismiss"
            >
              ✕
            </button>
          </div>
        )}

        {/* Debug info for development */}
        {typeof process !== 'undefined' && process.env.NODE_ENV === 'development' && (
          <div style={{ fontSize: '10px', color: '#888', padding: '4px', textAlign: 'center' }}>
            User: {uid?.slice(-4)} | Couple: {coupleId?.slice(-6)} | Partner: {partnerId?.slice(-4)}
          </div>
        )}

        {pinnedMessage && (
          <button
            type="button"
            className="chatPinnedBanner"
            onClick={() => {
              document.querySelector(`[data-chat-message-id="${pinnedMessage.id}"]`)?.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
              });
            }}
          >
            <span className="chatPinnedLabel">📌 Pinned Message</span>
            <span className="chatPinnedPreview">
              {(() => {
                const line = messagePreviewLine(pinnedMessage);
                const short = line.slice(0, 72);
                return (
                  <>
                    {short}
                    {line.length > 72 ? '…' : ''}
                  </>
                );
              })()}
            </span>
          </button>
        )}

        <div className="chatMessagesScroll" ref={messagesScrollRef}>
          {messages.length === 0 ? (
            <div className="chatEmptyState chatEmptyState--compact">No messages yet. Say hi.</div>
          ) : (
            messages.map((m, index) => {
              const mine = m.senderId === uid;
              const appearDelay = Math.min(index * 36, 320);
              const seenByPartner = mine && partnerId && m.readBy.includes(partnerId);
              const selected = selectedIds.includes(m.id);
              return (
                <div
                  key={m.id}
                  data-chat-message-id={m.id}
                  className={`chatRow ${mine ? 'chatRow--mine' : 'chatRow--theirs'} ${selected ? 'chatRow--selected' : ''}`}
                  style={{ animationDelay: `${appearDelay}ms` }}
                >
                  <div
                    className={`chatBubbleWrap ${mine ? 'chatBubbleWrap--mine' : 'chatBubbleWrap--theirs'}`}
                    onPointerDown={e => {
                      if (selectionMode) return;
                      if (e.button !== 0) return;
                      longPressTimerRef.current = window.setTimeout(() => {
                        longPressTimerRef.current = null;
                        enterSelectionWith(m.id);
                      }, LONG_PRESS_MS);
                    }}
                    onPointerUp={clearLongPress}
                    onPointerLeave={clearLongPress}
                    onPointerCancel={clearLongPress}
                    onClick={() => {
                      if (selectionMode) toggleSelected(m.id);
                    }}
                  >
                    <div
                      className={`chatBubble ${mine ? 'chatBubble--mine' : 'chatBubble--theirs'} ${m.highlighted ? 'chatBubble--highlighted' : ''}`}
                      onContextMenu={e => {
                        e.preventDefault();
                        if (selectionMode) return;
                        setMenu({ message: m, clientX: e.clientX, clientY: e.clientY, anchorRect: null });
                      }}
                    >
                      <div className="chatBubbleTop">
                        <div className="chatBubbleBody">
                          {m.type === 'image' && m.mediaUrl && (
                            <a
                              href={m.mediaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="chatBubbleMediaLink"
                              onClick={e => e.stopPropagation()}
                            >
                              <img src={m.mediaUrl} alt="" className="chatBubbleImage" loading="lazy" />
                            </a>
                          )}
                          {m.type === 'image' && !m.mediaUrl && (
                            <div className="chatBubbleText chatBubbleText--muted">Image unavailable</div>
                          )}
                          {m.type === 'video' && m.mediaUrl && (
                            <video
                              className="chatBubbleVideo"
                              src={m.mediaUrl}
                              controls
                              playsInline
                              preload="metadata"
                              onClick={e => e.stopPropagation()}
                            />
                          )}
                          {m.type === 'video' && !m.mediaUrl && (
                            <div className="chatBubbleText chatBubbleText--muted">Video unavailable</div>
                          )}
                          {m.type === 'text' && <div className="chatBubbleText">{m.text}</div>}
                          {(m.type === 'image' || m.type === 'video') && (m.text ?? '').trim() ? (
                            <div className="chatBubbleText chatBubbleText--caption">{(m.text ?? '').trim()}</div>
                          ) : null}
                        </div>
                        {!selectionMode && (
                          <button
                            type="button"
                            className="chatBubbleMenuTrigger"
                            aria-label="Message actions"
                            onClick={e => {
                              e.stopPropagation();
                              setMenu({ message: m, anchorRect: e.currentTarget.getBoundingClientRect() });
                            }}
                          >
                            ⋮
                          </button>
                        )}
                      </div>
                      <div className={`chatBubbleMeta ${mine ? '' : 'chatBubbleMeta--theirs'}`}>
                        {m.highlighted && <span className="chatBubbleStar" title="Highlighted" aria-hidden>⭐</span>}
                        <span className="chatBubbleTime">{formatTime(m.timestamp)}</span>
                        {mine && (
                          <span className={`chatTicks ${seenByPartner ? 'chatTicks--read' : ''}`} title={seenByPartner ? 'Seen' : 'Sent'} aria-hidden>
                            {seenByPartner ? '✓✓' : '✓'}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} className="chatMessagesEnd" aria-hidden />
        </div>
      </div>

      {menu && !selectionMode && messageMenuLayout && (
        <div
          ref={menuRef}
          className="chatMsgMenu"
          style={{
            left: `${messageMenuLayout.left}px`,
            top: `${messageMenuLayout.top}px`,
            transformOrigin: messageMenuLayout.transformOrigin,
          }}
          role="menu"
        >
          <button
            type="button"
            className="chatMsgMenuItem"
            role="menuitem"
            onClick={() => {
              const payload = copyPayloadForMessage(menu.message);
              if (payload) copyText(payload);
              else setSnapError('Nothing to copy for this message.');
            }}
          >
            Copy message
          </button>
          <button type="button" className="chatMsgMenuItem" role="menuitem" onClick={() => setPin(menu.message.id)}>
            {pinnedMessageId === menu.message.id ? 'Unpin message' : 'Pin message'}
          </button>
          {menu.message.senderId === uid && (
            <button type="button" className="chatMsgMenuItem chatMsgMenuItem--danger" role="menuitem" onClick={() => removeMessage(menu.message.id)}>
              Delete message
            </button>
          )}
        </div>
      )}

      <form className="chatComposerBar" onSubmit={onSend}>
        <div className="chatComposerInner">
          <textarea
            className="chatComposerInput"
            rows={1}
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                onSend(e);
              }
            }}
            placeholder="Message"
            disabled={sending}
            aria-label="Message"
          />
          <button type="submit" className="chatSendBtn" disabled={!canSend}>
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
