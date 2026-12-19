import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  Compass,
  Crown,
  MessageCircle,
  Radio,
  Search,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import {
  AppConfig,
  DirectMessage,
  formatCompactCoins,
  GiftTransaction,
  MessageThread,
  OfficialAnnouncement,
  PrivateProfile,
  PublicProfile,
  RoomDetail,
  RoomMessage,
  RoomSummary,
} from './shared/types';
import { apiRequest, ASSETS, getAuthToken, setAuthToken } from './lib/api';
import { AuthScreen } from './components/AuthScreen';
import { EditProfileView } from './components/EditProfileView';
import { LiveRoomView } from './components/LiveRoomView';
import { MessagesView } from './components/MessagesView';
import { MineView } from './components/MineView';
import { StoreView } from './components/StoreView';
import { AdminView } from './components/AdminView';
import { AvatarFrame, LiveEqualizer } from './components/ui/AvatarFrame';

type MainTab = 'party' | 'messages' | 'mine';
type OverlayPage = null | 'editProfile' | 'store' | 'admin';

interface ToastItem {
  id: number;
  msg: string;
  tone: 'ok' | 'err';
}

interface FloatingReaction {
  id: string;
  userId: string;
  displayName: string;
  reaction: string;
}

export default function App() {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [hasManager, setHasManager] = useState(true);
  const [user, setUser] = useState<PrivateProfile | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>('party');
  const [overlayPage, setOverlayPage] = useState<OverlayPage>(null);
  const [isFirstProfileSetup, setIsFirstProfileSetup] = useState(false);

  // Party lobby (Pic 3)
  const [partyTab, setPartyTab] = useState<'follow' | 'hot' | 'new'>('hot');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [roomTitle, setRoomTitle] = useState('');
  const [roomFreeSeats, setRoomFreeSeats] = useState(true);
  const [roomBgId, setRoomBgId] = useState('royal-stage');
  const [showPkSoonModal, setShowPkSoonModal] = useState(false);

  // Active / Minimized Live Room (Pic 8 / Pic 9)
  const [activeRoom, setActiveRoom] = useState<RoomDetail | null>(null);
  const [roomMinimized, setRoomMinimized] = useState(false);
  const [reactions, setReactions] = useState<FloatingReaction[]>([]);
  const [giftBanner, setGiftBanner] = useState<GiftTransaction | null>(null);

  // Messages / Friends (Pic 5 & Pic 7)
  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [announcements, setAnnouncements] = useState<OfficialAnnouncement[]>([]);
  const [users, setUsers] = useState<PublicProfile[]>([]);
  const [activePeerId, setActivePeerId] = useState<string | null>(null);
  const [incomingDm, setIncomingDm] = useState<DirectMessage | null>(null);

  const [toast, setToast] = useState<ToastItem | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);

  const showToast = useCallback((msg: string, tone: 'ok' | 'err' = 'ok') => {
    const id = Date.now();
    setToast({ id, msg, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  useEffect(() => {
    activeRoomIdRef.current = activeRoom?.id ?? null;
  }, [activeRoom?.id]);

  // Bootstrap config
  useEffect(() => {
    void (async () => {
      try {
        const res = await apiRequest<{ hasManager: boolean; config: AppConfig }>('/api/bootstrap');
        setConfig(res.config);
        setHasManager(res.hasManager);
      } catch {
        showToast('Could not reach PAK PARTY server.', 'err');
      }
    })();
  }, [showToast]);

  const refreshRooms = useCallback(
    async (tab = partyTab, q = searchQuery) => {
      if (!getAuthToken()) return;
      try {
        const params = new URLSearchParams({ tab });
        if (q.trim()) params.set('q', q.trim());
        const res = await apiRequest<{ rooms: RoomSummary[] }>(`/api/rooms?${params.toString()}`);
        setRooms(res.rooms);
      } catch {
        // silent
      }
    },
    [partyTab, searchQuery],
  );

  const refreshThreads = useCallback(async () => {
    if (!getAuthToken()) return;
    try {
      const res = await apiRequest<{ threads: MessageThread[] }>('/api/messages/threads');
      setThreads(res.threads);
    } catch {
      // silent
    }
  }, []);

  const refreshAnnouncements = useCallback(async () => {
    if (!getAuthToken()) return;
    try {
      const res = await apiRequest<{ announcements: OfficialAnnouncement[] }>(
        '/api/messages/official',
      );
      setAnnouncements(res.announcements);
    } catch {
      // silent
    }
  }, []);

  const refreshUsers = useCallback(async () => {
    if (!getAuthToken()) return;
    try {
      const res = await apiRequest<{ users: PublicProfile[] }>('/api/users');
      setUsers(res.users);
    } catch {
      // silent
    }
  }, []);

  // Refresh data when signed in or tab changes
  useEffect(() => {
    if (!user) return;
    void refreshRooms(partyTab, searchQuery);
  }, [user, partyTab, searchQuery, refreshRooms]);

  useEffect(() => {
    if (!user) return;
    void refreshThreads();
    void refreshAnnouncements();
    void refreshUsers();
  }, [user, refreshThreads, refreshAnnouncements, refreshUsers]);

  // WebSocket lifecycle
  useEffect(() => {
    if (!user) {
      wsRef.current?.close();
      wsRef.current = null;
      return;
    }
    const token = getAuthToken();
    if (!token) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({ event: 'auth', payload: { token } }));
    };

    ws.onmessage = (evt) => {
      try {
        const msg = JSON.parse(String(evt.data)) as { event: string; payload: unknown };
        if (msg.event === 'lobby:rooms') {
          void refreshRooms();
        } else if (msg.event === 'room:state') {
          const updated = msg.payload as RoomDetail;
          if (activeRoomIdRef.current === updated.id) {
            setActiveRoom(updated);
          }
        } else if (msg.event === 'room:chat') {
          const chat = msg.payload as RoomMessage;
          setActiveRoom((prev) => {
            if (!prev || prev.id !== chat.roomId) return prev;
            if (prev.messages.some((m) => m.id === chat.id)) return prev;
            return { ...prev, messages: [...prev.messages, chat] };
          });
        } else if (msg.event === 'room:reaction') {
          const rx = msg.payload as FloatingReaction;
          setReactions((prev) => [...prev.slice(-10), rx]);
          setTimeout(() => {
            setReactions((prev) => prev.filter((item) => item.id !== rx.id));
          }, 2300);
        } else if (msg.event === 'room:gift') {
          const tx = msg.payload as GiftTransaction;
          setGiftBanner(tx);
          setTimeout(() => {
            setGiftBanner((prev) => (prev?.id === tx.id ? null : prev));
          }, 3600);
        } else if (msg.event === 'room:closed') {
          const data = msg.payload as { roomId: string };
          if (activeRoomIdRef.current === data.roomId) {
            setActiveRoom(null);
            setRoomMinimized(false);
            showToast('This room has been closed by the host.', 'ok');
          }
          void refreshRooms();
        } else if (msg.event === 'user:wallet') {
          setUser(msg.payload as PrivateProfile);
        } else if (msg.event === 'user:dm') {
          const dm = msg.payload as DirectMessage;
          setIncomingDm(dm);
          void refreshThreads();
        } else if (msg.event === 'official:new') {
          void refreshAnnouncements();
        } else if (msg.event === 'auth:revoked') {
          setAuthToken(null);
          setUser(null);
          setActiveRoom(null);
          setRoomMinimized(false);
          showToast('Your session was revoked by moderation.', 'err');
        }
      } catch {
        // ignore malformed packet
      }
    };

    return () => {
      ws.close();
    };
  }, [user, refreshRooms, refreshThreads, refreshAnnouncements, showToast]);

  function sendWsEvent(event: string, payload?: Record<string, unknown>) {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ event, payload }));
    }
  }

  async function handleEnterRoom(roomId: string) {
    try {
      const res = await apiRequest<{ room: RoomDetail }>(`/api/rooms/${roomId}`);
      setActiveRoom(res.room);
      setRoomMinimized(false);
      setOverlayPage(null);
      setActivePeerId(null);
      sendWsEvent('room:join', { roomId });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Room is unavailable.', 'err');
    }
  }

  async function handleCreateRoom(e: React.FormEvent) {
    e.preventDefault();
    if (!roomTitle.trim()) return;
    try {
      const res = await apiRequest<{ room: RoomDetail }>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({
          title: roomTitle.trim(),
          freeSeats: roomFreeSeats,
          backgroundId: roomBgId,
        }),
      });
      setShowCreateRoom(false);
      setRoomTitle('');
      setActiveRoom(res.room);
      setRoomMinimized(false);
      sendWsEvent('room:join', { roomId: res.room.id });
      void refreshRooms();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create room.', 'err');
    }
  }

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setActiveRoom(null);
    setRoomMinimized(false);
    setOverlayPage(null);
    setActiveTab('party');
    setActivePeerId(null);
  }

  const totalUnreadMessages = useMemo(
    () => threads.reduce((acc, t) => acc + t.unreadCount, 0),
    [threads],
  );

  // Loading state
  if (!config) {
    return (
      <div className="min-h-screen bg-[#05261f] flex flex-col items-center justify-center gap-3 text-white">
        <img
          src={ASSETS.emblem}
          alt="PAK PARTY"
          referrerPolicy="no-referrer"
          className="w-16 h-16 rounded-full ring-2 ring-[#d4af37]/60 animate-pulse"
        />
        <p className="font-display text-lg tracking-widest text-[#f4d878]">PAK PARTY</p>
      </div>
    );
  }

  // Pic 1: Login Screen
  if (!user) {
    return (
      <>
        <AuthScreen
          config={config}
          hasManager={hasManager}
          onAuthenticated={(token, authedUser, isNewSignup) => {
            setAuthToken(token);
            setUser(authedUser);
            setHasManager((prev) => prev || authedUser.role === 'manager');
            if (isNewSignup) {
              // Flow requirement: Pic 1 Login/Signup -> directly Pic 2 Edit Profile!
              setIsFirstProfileSetup(true);
              setOverlayPage('editProfile');
            } else {
              setIsFirstProfileSetup(false);
              setOverlayPage(null);
              setActiveTab('party');
            }
          }}
          onToast={showToast}
        />
        {toast && <ToastBanner toast={toast} />}
      </>
    );
  }

  const showFloatingMiniRoom = Boolean(activeRoom && roomMinimized);

  return (
    <div className="min-h-screen w-full bg-[#f7faf8] text-[#111827]">
      {/* ======================
          OVERLAY PAGES
         ====================== */}
      {overlayPage === 'editProfile' ? (
        <EditProfileView
          currentUser={user}
          isFirstSetup={isFirstProfileSetup}
          onBack={() => {
            setIsFirstProfileSetup(false);
            setOverlayPage(null);
          }}
          onSaved={(updated, enterParty) => {
            setUser(updated);
            setIsFirstProfileSetup(false);
            setOverlayPage(null);
            if (enterParty) setActiveTab('party');
          }}
          onToast={showToast}
        />
      ) : overlayPage === 'store' ? (
        <div className="min-h-screen bg-[#05261f] text-white pb-24">
          <header className="sticky top-0 z-20 bg-[#05261f]/95 backdrop-blur-xs border-b border-[#d4af37]/25 px-4 h-14 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setOverlayPage(null)}
              className="w-10 h-10 -ml-2 rounded-full hover:bg-white/10 flex items-center justify-center text-[#f4d878]"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className="font-bold text-base text-[#f4d878]">PAK PARTY Store</h1>
          </header>
          <main className="max-w-4xl mx-auto px-4 py-5" dir="rtl">
            <StoreView
              config={config}
              currentUser={user}
              onUserUpdated={setUser}
              onToast={showToast}
            />
          </main>
        </div>
      ) : overlayPage === 'admin' ? (
        <div className="min-h-screen bg-[#05261f] text-white pb-24">
          <main className="max-w-5xl mx-auto px-4 py-5">
            <AdminView
              currentUser={user}
              onBack={() => setOverlayPage(null)}
              onToast={showToast}
            />
          </main>
        </div>
      ) : activeTab === 'party' ? (
        /* =====================================
           PIC 3: PARTY (Voice Rooms Lobby)
           ===================================== */
        <div className="min-h-screen bg-white pb-24">
          {/* Top Tabs: Follow / Hot / New + Search */}
          <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-gray-100">
            <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
              <div className="flex items-center gap-6">
                {(['follow', 'hot', 'new'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setPartyTab(tab)}
                    className={`relative capitalize text-lg font-extrabold transition ${
                      partyTab === tab ? 'text-[#111827]' : 'text-gray-400'
                    }`}
                  >
                    {tab}
                    {partyTab === tab && (
                      <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-5 h-1 rounded-full bg-[#22c55e]" />
                    )}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSearchOpen((v) => !v)}
                className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center text-[#111827]"
                aria-label="Search rooms"
              >
                <Search className="w-5 h-5" />
              </button>
            </div>
            {searchOpen && (
              <div className="max-w-5xl mx-auto px-4 pb-3">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search room name, host or ID..."
                  className="w-full min-h-[42px] px-4 rounded-full bg-gray-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#22c55e]/40"
                />
              </div>
            )}
          </header>

          <main className="max-w-5xl mx-auto px-4 pt-4 space-y-5">
            {/* Voice Room Title Row */}
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#111827] flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#22c55e]" />
                <span>Voice Room</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateRoom(true)}
                className="text-xs font-bold text-[#16a34a] hover:underline"
              >
                + Start Room
              </button>
            </div>

            {/* First Row of 2-Column Room Cards */}
            {rooms.length === 0 ? (
              <div className="rounded-3xl bg-gradient-to-br from-[#05261f] to-[#0c4235] text-white p-8 text-center space-y-3 border border-[#d4af37]/35">
                <img
                  src={ASSETS.emblem}
                  alt="PAK PARTY"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full mx-auto ring-2 ring-[#d4af37]/70"
                />
                <h3 className="text-lg font-bold text-[#f4d878]">No live voice rooms yet</h3>
                <p className="text-xs text-[#cfe3db] max-w-sm mx-auto">
                  Tap <strong>Go live</strong> below to launch the first 8-seat PAK PARTY room!
                </p>
                <button
                  type="button"
                  onClick={() => setShowCreateRoom(true)}
                  className="min-h-[44px] px-6 rounded-full party-btn text-sm font-bold inline-flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Go live</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                {rooms.slice(0, 2).map((room) => (
                  <RoomCard key={room.id} room={room} onEnter={() => void handleEnterRoom(room.id)} />
                ))}
              </div>
            )}

            {/* Weekly Ranking Party PK Banner between rows matching Pic no 3 (Coming Soon) */}
            <button
              type="button"
              onClick={() => setShowPkSoonModal(true)}
              className="w-full rounded-2xl overflow-hidden relative bg-gradient-to-r from-[#05261f] via-[#0e513e] to-[#b0881f] p-4 sm:p-5 text-left text-white shadow-md hover:brightness-105 transition flex items-center justify-between gap-3 border border-[#f4d878]/50"
            >
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#fde68a]">
                  <Crown className="w-3.5 h-3.5" />
                  <span>Weekly Event</span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                  Weekly Ranking Party PK
                </h3>
                <p className="text-[11px] text-[#d1fae5]">Coming Soon · Stay tuned for prizes</p>
              </div>
              <span className="px-3.5 py-1.5 rounded-full bg-[#f4d878] text-[#05261f] text-xs font-extrabold shrink-0">
                Soon
              </span>
            </button>

            {/* Remaining Rooms Grid */}
            {rooms.length > 2 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                {rooms.slice(2).map((room) => (
                  <RoomCard key={room.id} room={room} onEnter={() => void handleEnterRoom(room.id)} />
                ))}
              </div>
            )}
          </main>
        </div>
      ) : activeTab === 'messages' ? (
        /* PIC 5 & PIC 7: Messages + Friends + 1-to-1 Chat */
        <MessagesView
          currentUser={user}
          threads={threads}
          announcements={announcements}
          users={users}
          activePeerId={activePeerId}
          incomingDm={incomingDm}
          onSelectPeer={setActivePeerId}
          onRefreshThreads={() => void refreshThreads()}
          onRefreshAnnouncements={() => void refreshAnnouncements()}
          onEnterRoom={(rid) => void handleEnterRoom(rid)}
          onToast={showToast}
        />
      ) : (
        /* PIC 4: Mine */
        <MineView
          config={config}
          currentUser={user}
          onUserUpdated={setUser}
          onOpenEditProfile={() => {
            setIsFirstProfileSetup(false);
            setOverlayPage('editProfile');
          }}
          onOpenStore={() => setOverlayPage('store')}
          onOpenAdmin={() => setOverlayPage('admin')}
          onLogout={() => void handleLogout()}
          onToast={showToast}
        />
      )}

      {/* =================================================
          BOTTOM NAV — STRICTLY 4 ICONS (NO Home tab!)
          Party | Go live | Messages | Mine
         ================================================= */}
      {!overlayPage && !activePeerId && (!activeRoom || roomMinimized) && (
        <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-gray-100 pb-safe">
          <div className="max-w-lg mx-auto h-16 grid grid-cols-4 items-center px-2">
            {/* 1. Party */}
            <button
              type="button"
              onClick={() => setActiveTab('party')}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition ${
                activeTab === 'party' ? 'text-[#16a34a]' : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              <Compass className={`w-6 h-6 ${activeTab === 'party' ? 'stroke-[2.5]' : ''}`} />
              <span className="text-[11px] font-bold">Party</span>
            </button>

            {/* 2. Go live */}
            <button
              type="button"
              onClick={() => setShowCreateRoom(true)}
              className="flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-gray-500 hover:text-[#16a34a] transition"
            >
              <span className="w-10 h-10 -mt-3 rounded-full party-btn shadow-md shadow-[#22c55e]/30 flex items-center justify-center border-2 border-white">
                <Radio className="w-5 h-5 text-white" />
              </span>
              <span className="text-[11px] font-bold text-[#05261f]">Go live</span>
            </button>

            {/* 3. Messages */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('messages');
                void refreshThreads();
                void refreshUsers();
              }}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition ${
                activeTab === 'messages' ? 'text-[#16a34a]' : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              <div className="relative">
                <MessageCircle className={`w-6 h-6 ${activeTab === 'messages' ? 'stroke-[2.5]' : ''}`} />
                {totalUnreadMessages > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold flex items-center justify-center">
                    {totalUnreadMessages}
                  </span>
                )}
              </div>
              <span className="text-[11px] font-bold">Messages</span>
            </button>

            {/* 4. Mine */}
            <button
              type="button"
              onClick={() => setActiveTab('mine')}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] transition ${
                activeTab === 'mine' ? 'text-[#16a34a]' : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              <User className={`w-6 h-6 ${activeTab === 'mine' ? 'stroke-[2.5]' : ''}`} />
              <span className="text-[11px] font-bold">Mine</span>
            </button>
          </div>
        </nav>
      )}

      {/* =================================================
          FLOATING MINIMIZED ROOM BADGE (Pic 2 / Pic 3 / Pic 5 / Pic 7)
         ================================================= */}
      {showFloatingMiniRoom && activeRoom && (
        <button
          type="button"
          onClick={() => setRoomMinimized(false)}
          title={`Return to ${activeRoom.title}`}
          className="fixed bottom-24 right-4 z-50 w-15 h-15 rounded-2xl overflow-hidden border-2 border-[#22c55e] bg-[#05261f] shadow-xl shadow-black/25 hover:scale-105 transition flex items-center justify-center"
        >
          {activeRoom.hostAvatarUrl ? (
            <img
              src={activeRoom.hostAvatarUrl}
              alt={activeRoom.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-85"
            />
          ) : (
            <img
              src={ASSETS.emblem}
              alt={activeRoom.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-85"
            />
          )}
          <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
            <LiveEqualizer color="#4ade80" size="md" />
          </span>
        </button>
      )}

      {/* =================================================
          PIC 8 & PIC 9: FULL-SCREEN LIVE AUDIO ROOM
         ================================================= */}
      {activeRoom && !roomMinimized && (
        <LiveRoomView
          room={activeRoom}
          config={config}
          currentUser={user}
          reactions={reactions}
          activeGiftBanner={giftBanner}
          onMinimize={() => setRoomMinimized(true)}
          onLeaveSuccess={(wasParkedOwner) => {
            if (wasParkedOwner) {
              sendWsEvent('room:detach');
              showToast('You stepped out while an Admin holds the room.', 'ok');
            } else {
              sendWsEvent('room:leave');
            }
            setActiveRoom(null);
            setRoomMinimized(false);
            void refreshRooms();
          }}
          onRoomClosed={() => {
            setActiveRoom(null);
            setRoomMinimized(false);
            void refreshRooms();
          }}
          onSendChat={(text) => sendWsEvent('room:chat', { text })}
          onSendReaction={(reaction) => sendWsEvent('room:reaction', { reaction })}
          onRoomUpdated={setActiveRoom}
          onUserUpdated={setUser}
          onToast={showToast}
        />
      )}

      {/* Go Live: Create Room Modal */}
      {showCreateRoom && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowCreateRoom(false)}
        >
          <form
            onSubmit={handleCreateRoom}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[#05261f]">Go live — Start Voice Room</h2>
              <button
                type="button"
                onClick={() => setShowCreateRoom(false)}
                className="w-9 h-9 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Room Name</label>
              <input
                type="text"
                required
                dir="auto"
                value={roomTitle}
                onChange={(e) => setRoomTitle(e.target.value)}
                placeholder="e.g. Chill Mehfil Tonight"
                className="w-full min-h-[46px] px-4 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:border-[#22c55e] focus:outline-none text-sm"
              />
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/70 border border-emerald-100 cursor-pointer text-sm">
              <span className="font-semibold text-[#05261f]">Free Seats (instant join)</span>
              <input
                type="checkbox"
                checked={roomFreeSeats}
                onChange={(e) => setRoomFreeSeats(e.target.checked)}
                className="w-5 h-5 accent-[#22c55e]"
              />
            </label>

            <div>
              <p className="text-xs font-semibold text-gray-700 mb-2">Room Theme</p>
              <div className="grid grid-cols-3 gap-2">
                {config.roomBackgrounds.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setRoomBgId(bg.id)}
                    className={`h-12 rounded-xl text-[10px] font-bold text-white border transition ${
                      roomBgId === bg.id
                        ? 'border-[#22c55e] ring-2 ring-[#22c55e]/50'
                        : 'border-transparent'
                    }`}
                    style={{ background: bg.css }}
                  >
                    {bg.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[50px] rounded-full party-btn text-sm font-bold shadow-lg shadow-[#22c55e]/20"
            >
              Launch Live Room
            </button>
          </form>
        </div>
      )}

      {/* Weekly Ranking Party PK Coming Soon Modal */}
      {showPkSoonModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowPkSoonModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-gradient-to-br from-[#05261f] to-[#0b4234] border border-[#d4af37]/50 text-white rounded-3xl p-6 text-center space-y-4 shadow-2xl"
          >
            <div className="w-16 h-16 rounded-full bg-[#d4af37]/20 border border-[#f4d878]/50 flex items-center justify-center mx-auto">
              <Crown className="w-8 h-8 text-[#f4d878]" />
            </div>
            <h3 className="text-xl font-extrabold text-[#f4d878]">Weekly Ranking Party PK</h3>
            <p className="text-sm text-[#d1fae5] leading-relaxed">
              This weekly friendly PK leaderboard event is coming soon to PAK PARTY. Stay tuned in
              Official Messages!
            </p>
            <button
              type="button"
              onClick={() => setShowPkSoonModal(false)}
              className="w-full min-h-[44px] rounded-full gold-btn text-sm font-bold"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {toast && <ToastBanner toast={toast} />}
    </div>
  );
}

function RoomCard({ room, onEnter }: { room: RoomSummary; onEnter: () => void }) {
  return (
    <button
      type="button"
      onClick={onEnter}
      className="group relative aspect-[4/4.6] rounded-2xl overflow-hidden bg-[#05261f] text-left shadow-sm hover:shadow-lg transition border border-[#d4af37]/25"
    >
      <img
        src={room.customBgUrl || ASSETS.roomStage}
        alt={room.title}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/15 to-black/82" />

      {/* Top Row: Flag / Live badge & Diamond count */}
      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/45 backdrop-blur-xs text-[10px] font-bold text-white">
          <LiveEqualizer color="#4ade80" size="sm" />
          <span>PK</span>
        </span>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/45 backdrop-blur-xs text-[10px] font-mono font-semibold text-[#f4d878]">
          <Users className="w-3 h-3" />
          {room.listenerCount}
        </span>
      </div>

      {/* Bottom Info: Title, Stacked Listener Avatars, Host Row */}
      <div className="absolute bottom-2.5 left-2.5 right-2.5 space-y-2 text-white">
        <p className="text-xs sm:text-sm font-bold leading-snug line-clamp-2 drop-shadow" dir="auto">
          {room.title}
        </p>

        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <AvatarFrame
              name={room.hostName}
              hue={room.hostHue}
              avatarUrl={room.hostAvatarUrl}
              role={room.hostRole}
              vipLevel={room.hostVipLevel}
              size="xs"
            />
            <span className="text-[11px] font-medium text-white/90 truncate" dir="auto">
              {room.hostName}
            </span>
          </div>

          <span className="text-[10px] font-mono text-[#86efac] shrink-0">
            {room.totalDiamonds > 0 ? formatCompactCoins(room.totalDiamonds) : `${room.occupiedSeats}/8`}
          </span>
        </div>
      </div>
    </button>
  );
}

function ToastBanner({ toast }: { toast: ToastItem }) {
  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] max-w-[92vw] pointer-events-none">
      <div
        className={`px-4 py-2.5 rounded-full shadow-xl text-xs font-bold border ${
          toast.tone === 'err'
            ? 'bg-red-600 text-white border-red-400'
            : 'bg-[#05261f] text-[#f4d878] border-[#d4af37]/60'
        }`}
      >
        {toast.msg}
      </div>
    </div>
  );
}
