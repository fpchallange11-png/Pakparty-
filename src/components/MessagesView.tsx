import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Gift,
  Image as ImageIcon,
  Megaphone,
  Mic,
  MoreVertical,
  Send,
  Smile,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  DirectMessage,
  MessageThread,
  OfficialAnnouncement,
  PrivateProfile,
  PublicProfile,
  ROLE_RANK,
} from '../shared/types';
import { apiRequest, ASSETS } from '../lib/api';
import { AvatarFrame, LiveEqualizer } from './ui/AvatarFrame';

interface MessagesViewProps {
  currentUser: PrivateProfile;
  threads: MessageThread[];
  announcements: OfficialAnnouncement[];
  users: PublicProfile[];
  activePeerId: string | null;
  incomingDm: DirectMessage | null;
  onSelectPeer: (peerId: string | null) => void;
  onRefreshThreads: () => void;
  onRefreshAnnouncements: () => void;
  onEnterRoom: (roomId: string) => void;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}

const QUICK_EMOJIS = ['😊', '❤️', '🔥', '👑', '🎉', '🙌', '💎', '✨'];

export function MessagesView({
  currentUser,
  threads,
  announcements,
  users,
  activePeerId,
  incomingDm,
  onSelectPeer,
  onRefreshThreads,
  onRefreshAnnouncements,
  onEnterRoom,
  onToast,
}: MessagesViewProps) {
  const [topTab, setTopTab] = useState<'messages' | 'friends'>('messages');
  const [showOfficial, setShowOfficial] = useState(false);
  const [peerProfile, setPeerProfile] = useState<PublicProfile | null>(null);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [showEmojis, setShowEmojis] = useState(false);
  const [sending, setSending] = useState(false);

  // Official announcement compose (Super Admin / Manager only)
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [postingAnn, setPostingAnn] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!activePeerId) {
      setPeerProfile(null);
      setMessages([]);
      return;
    }
    void (async () => {
      try {
        const res = await apiRequest<{ peer: PublicProfile; messages: DirectMessage[] }>(
          `/api/messages/${encodeURIComponent(activePeerId)}`,
        );
        setPeerProfile(res.peer);
        setMessages(res.messages);
        onRefreshThreads();
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Could not load chat.', 'err');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePeerId]);

  useEffect(() => {
    if (!incomingDm || !activePeerId) return;
    if (
      (incomingDm.fromUserId === activePeerId && incomingDm.toUserId === currentUser.id) ||
      (incomingDm.fromUserId === currentUser.id && incomingDm.toUserId === activePeerId)
    ) {
      setMessages((prev) => (prev.some((m) => m.id === incomingDm.id) ? prev : [...prev, incomingDm]));
    }
  }, [incomingDm, activePeerId, currentUser.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSendText(e?: React.FormEvent) {
    e?.preventDefault();
    if (!activePeerId || !draft.trim() || sending) return;
    const text = draft.trim();
    setDraft('');
    setShowEmojis(false);
    setSending(true);
    try {
      const res = await apiRequest<{ message: DirectMessage }>('/api/messages/send', {
        method: 'POST',
        body: JSON.stringify({ toUserId: activePeerId, text }),
      });
      setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
      onRefreshThreads();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to send message.', 'err');
    } finally {
      setSending(false);
    }
  }

  function handleSendImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activePeerId) return;
    if (!file.type.startsWith('image/') || file.size > 900_000) {
      onToast('Choose an image smaller than 900 KB.', 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const imageUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!imageUrl) return;
      try {
        const res = await apiRequest<{ message: DirectMessage }>('/api/messages/send', {
          method: 'POST',
          body: JSON.stringify({ toUserId: activePeerId, imageUrl }),
        });
        setMessages((prev) => (prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]));
        onRefreshThreads();
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Image upload failed.', 'err');
      }
    };
    reader.readAsDataURL(file);
  }

  async function handlePostAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!annTitle.trim() || !annBody.trim()) return;
    setPostingAnn(true);
    try {
      await apiRequest('/api/messages/official', {
        method: 'POST',
        body: JSON.stringify({ title: annTitle.trim(), body: annBody.trim() }),
      });
      setAnnTitle('');
      setAnnBody('');
      onRefreshAnnouncements();
      onToast('Official announcement published!', 'ok');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not publish announcement.', 'err');
    } finally {
      setPostingAnn(false);
    }
  }

  async function handleFollow(targetId: string) {
    try {
      const res = await apiRequest<{ following: boolean }>(`/api/users/${encodeURIComponent(targetId)}/follow`, {
        method: 'POST',
      });
      onToast(res.following ? 'Following user!' : 'Unfollowed user.', 'ok');
      onRefreshThreads();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Action failed.', 'err');
    }
  }

  // ======================
  // PIC 7: 1-TO-1 CHAT VIEW
  // ======================
  if (activePeerId) {
    const peer =
      peerProfile ??
      threads.find((t) => t.peer.id === activePeerId)?.peer ??
      users.find((u) => u.id === activePeerId) ??
      null;

    return (
      <div className="fixed inset-0 z-40 bg-[#f6f8f7] flex flex-col">
        {/* Chat Top Header */}
        <header className="bg-white border-b border-gray-100 px-3 h-15 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => onSelectPeer(null)}
              className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-600 shrink-0"
              aria-label="Back to messages"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#111827] truncate" dir="auto">
                {peer?.displayName ?? activePeerId}
              </p>
              {peer?.currentRoomId ? (
                <button
                  type="button"
                  onClick={() => onEnterRoom(peer.currentRoomId!)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#16a34a] hover:underline"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e] animate-pulse" />
                  <span>In Living</span>
                  <LiveEqualizer color="#22c55e" size="sm" />
                </button>
              ) : (
                <span className="text-[11px] text-gray-400">Online · ID {activePeerId}</span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (peer?.currentRoomId) onEnterRoom(peer.currentRoomId);
              else onToast('User options menu — Follow or view profile soon.', 'ok');
            }}
            className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-600 shrink-0"
          >
            <MoreVertical className="w-5 h-5" />
          </button>
        </header>

        {/* Messages Feed */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 max-w-3xl w-full mx-auto">
          {messages.length === 0 ? (
            <div className="py-16 text-center text-xs text-gray-400">
              Say hi to start a conversation on PAK PARTY!
            </div>
          ) : (
            messages.map((m, idx) => {
              const mine = m.fromUserId === currentUser.id;
              const prev = messages[idx - 1];
              const showTime =
                !prev ||
                new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() > 5 * 60_000;
              return (
                <div key={m.id} className="space-y-2">
                  {showTime && (
                    <p className="text-center text-[11px] text-gray-400 py-1">
                      {new Date(m.createdAt).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  )}
                  <div className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'}`}>
                    {!mine && peer && (
                      <AvatarFrame
                        name={peer.displayName}
                        hue={peer.avatarHue}
                        avatarUrl={peer.avatarUrl}
                        role={peer.role}
                        vipLevel={peer.vipLevel}
                        equippedFrameId={peer.equippedFrameId}
                        size="xs"
                      />
                    )}
                    <div
                      className={`max-w-[74%] space-y-1.5 ${
                        mine ? 'items-end' : 'items-start'
                      }`}
                    >
                      {m.imageUrl && (
                        <div className="rounded-2xl overflow-hidden border border-gray-200 bg-white shadow-xs">
                          <img
                            src={m.imageUrl}
                            alt="Shared attachment"
                            referrerPolicy="no-referrer"
                            className="max-w-[240px] max-h-[260px] object-cover block"
                          />
                        </div>
                      )}
                      {m.text && (
                        <div
                          dir="auto"
                          className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed break-words shadow-xs ${
                            mine
                              ? 'bg-[#22c55e] text-white rounded-br-sm'
                              : 'bg-white text-[#111827] border border-gray-100 rounded-bl-sm'
                          }`}
                        >
                          {m.text}
                        </div>
                      )}
                    </div>
                    {mine && (
                      <AvatarFrame
                        name={currentUser.displayName}
                        hue={currentUser.avatarHue}
                        avatarUrl={currentUser.avatarUrl}
                        role={currentUser.role}
                        vipLevel={currentUser.vipLevel}
                        equippedFrameId={currentUser.equippedFrameId}
                        size="xs"
                      />
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Emoji Bar */}
        {showEmojis && (
          <div className="bg-white border-t border-gray-100 px-4 py-2 flex items-center justify-around max-w-3xl w-full mx-auto">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setDraft((prev) => `${prev}${em}`)}
                className="text-xl p-1.5 hover:scale-110 transition"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {/* Bottom Chat Input & Icon Toolbar matching Pic no 7 */}
        <footer className="bg-white border-t border-gray-100 pb-safe shrink-0">
          <div className="max-w-3xl mx-auto px-3 pt-2 pb-1 space-y-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleSendImage}
            />
            <div className="flex items-center gap-4 px-2 text-gray-500">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="hover:text-[#16a34a] transition p-1"
                title="Send image"
              >
                <ImageIcon className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => onToast('Voice notes are coming soon.', 'ok')}
                className="hover:text-[#16a34a] transition p-1"
                title="Voice note"
              >
                <Mic className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (peer?.currentRoomId) onEnterRoom(peer.currentRoomId);
                  else onToast('Enter a live voice room to send virtual gifts!', 'ok');
                }}
                className="hover:text-[#ec4899] transition p-1"
                title="Send Gift"
              >
                <Gift className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => onToast('Party room invite link ready!', 'ok')}
                className="hover:text-[#16a34a] transition p-1"
                title="Invite to Room"
              >
                <Users className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendText} className="flex items-center gap-2 pb-1">
              <input
                type="text"
                dir="auto"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Send Message..."
                className="flex-1 min-h-[44px] px-4 rounded-full bg-gray-100 text-sm text-[#111827] placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#22c55e]/40"
              />
              <button
                type="button"
                onClick={() => setShowEmojis((v) => !v)}
                className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500"
                aria-label="Emoji"
              >
                <Smile className="w-5 h-5" />
              </button>
              <button
                type="submit"
                disabled={!draft.trim() || sending}
                className="w-10 h-10 rounded-full party-btn flex items-center justify-center disabled:opacity-40 shrink-0"
                aria-label="Send"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </footer>
      </div>
    );
  }

  // ======================
  // OFFICIAL MESSAGES VIEW
  // ======================
  if (showOfficial) {
    const canPost = ROLE_RANK[currentUser.role] >= ROLE_RANK.super_admin;
    return (
      <div className="min-h-screen bg-[#f7faf8] pb-24">
        <header className="sticky top-0 z-20 bg-white border-b border-gray-100">
          <div className="max-w-3xl mx-auto px-3 h-14 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowOfficial(false)}
              className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-600"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            <h1 className="text-base font-bold text-[#05261f]">Official Messages</h1>
          </div>
        </header>

        <div className="max-w-3xl mx-auto px-4 py-5 space-y-4">
          {canPost && (
            <form
              onSubmit={handlePostAnnouncement}
              className="bg-white rounded-2xl p-4 border border-emerald-200/70 shadow-xs space-y-3"
            >
              <p className="text-xs font-bold text-[#05261f] flex items-center gap-1.5">
                <Megaphone className="w-4 h-4 text-[#16a34a]" />
                <span>Post Official Announcement (Staff)</span>
              </p>
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement title"
                className="w-full min-h-[42px] px-3 rounded-xl border border-gray-200 text-sm focus:border-[#22c55e] focus:outline-none"
              />
              <textarea
                rows={2}
                required
                value={annBody}
                onChange={(e) => setAnnBody(e.target.value)}
                placeholder="Message to all PAK PARTY members..."
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:border-[#22c55e] focus:outline-none"
              />
              <button
                type="submit"
                disabled={postingAnn}
                className="min-h-[42px] px-5 rounded-full party-btn text-xs font-bold disabled:opacity-50"
              >
                {postingAnn ? 'Publishing...' : 'Publish'}
              </button>
            </form>
          )}

          {announcements.map((a) => (
            <article
              key={a.id}
              className="bg-white rounded-2xl p-4 border border-gray-100 shadow-xs space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <img
                    src={ASSETS.emblem}
                    alt="PAK PARTY"
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover ring-1 ring-[#d4af37]/60"
                  />
                  <div>
                    <h3 className="text-sm font-bold text-[#05261f]">{a.title}</h3>
                    <p className="text-[11px] text-gray-400">
                      {a.authorName} · {new Date(a.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>
              <p className="text-sm text-gray-700 leading-relaxed" dir="auto">
                {a.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    );
  }

  // ======================
  // PIC 5: MESSAGES / FRIENDS LIST
  // ======================
  const otherUsers = users.filter((u) => u.id !== currentUser.id);
  const latestAnn = announcements[0];

  return (
    <div className="min-h-screen bg-white pb-24">
      {/* Top Tabs matching Pic no 5 */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-gray-100">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setTopTab('messages')}
              className={`relative text-lg font-extrabold transition ${
                topTab === 'messages' ? 'text-[#111827]' : 'text-gray-400'
              }`}
            >
              Messages
              {topTab === 'messages' && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-5 h-1 rounded-full bg-[#22c55e]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setTopTab('friends')}
              className={`relative text-lg font-extrabold transition ${
                topTab === 'friends' ? 'text-[#111827]' : 'text-gray-400'
              }`}
            >
              Friends
              {topTab === 'friends' && (
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-5 h-1 rounded-full bg-[#22c55e]" />
              )}
            </button>
          </div>
          <button
            type="button"
            onClick={() => onToast('Family clubs are coming soon!', 'ok')}
            className="w-10 h-10 rounded-full hover:bg-gray-100 flex items-center justify-center text-[#05261f]"
            title="Family"
          >
            <Users className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto divide-y divide-gray-100">
        {topTab === 'messages' ? (
          <>
            {/* Pinned Official Messages Row matching Pic no 5 */}
            <button
              type="button"
              onClick={() => setShowOfficial(true)}
              className="w-full px-4 py-3.5 flex items-center gap-3.5 hover:bg-gray-50 transition text-left"
            >
              <div className="w-13 h-13 rounded-full bg-gradient-to-br from-[#22c55e] to-[#05261f] flex items-center justify-center shrink-0 shadow-xs ring-2 ring-[#d4af37]/40">
                <Megaphone className="w-6 h-6 text-[#f4d878]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#111827]">Official Messages</span>
                  <span className="text-[11px] text-gray-400">
                    {latestAnn ? new Date(latestAnn.createdAt).toLocaleDateString() : 'Now'}
                  </span>
                </div>
                <p className="text-xs text-gray-500 truncate mt-0.5">
                  {latestAnn ? latestAnn.title : 'PAK PARTY announcements & news'}
                </p>
              </div>
              {announcements.length > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  {announcements.length}
                </span>
              )}
            </button>

            {/* Conversation Threads */}
            {threads.length === 0 ? (
              <div className="px-6 py-16 text-center space-y-3">
                <p className="text-sm font-semibold text-gray-600">No direct messages yet</p>
                <p className="text-xs text-gray-400">
                  Switch to the <strong>Friends</strong> tab to message any PAK PARTY member.
                </p>
                <button
                  type="button"
                  onClick={() => setTopTab('friends')}
                  className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-full party-btn text-xs font-bold"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Browse Friends</span>
                </button>
              </div>
            ) : (
              threads.map((t) => (
                <div
                  key={t.peer.id}
                  className="px-4 py-3.5 flex items-center gap-3.5 hover:bg-gray-50 transition"
                >
                  <button
                    type="button"
                    onClick={() =>
                      t.peer.currentRoomId ? onEnterRoom(t.peer.currentRoomId) : onSelectPeer(t.peer.id)
                    }
                    className="relative shrink-0"
                    title={t.peer.currentRoomId ? 'Tap to join their live room' : 'Open chat'}
                  >
                    <AvatarFrame
                      name={t.peer.displayName}
                      hue={t.peer.avatarHue}
                      avatarUrl={t.peer.avatarUrl}
                      role={t.peer.role}
                      vipLevel={t.peer.vipLevel}
                      equippedFrameId={t.peer.equippedFrameId}
                      size="lg"
                    />
                    {t.peer.currentRoomId ? (
                      <span className="absolute -bottom-0.5 -right-0.5 px-1.5 py-0.5 rounded-full bg-[#22c55e] border-2 border-white flex items-center justify-center">
                        <LiveEqualizer color="#ffffff" size="sm" />
                      </span>
                    ) : (
                      <span className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-[#22c55e] border-2 border-white" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectPeer(t.peer.id)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-[#111827] truncate" dir="auto">
                        {t.peer.displayName}
                      </span>
                      <span className="text-[11px] text-gray-400 shrink-0">
                        {t.lastMessage
                          ? new Date(t.lastMessage.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <p className="text-xs text-gray-500 truncate" dir="auto">
                        {t.lastMessage?.imageUrl && !t.lastMessage.text
                          ? 'Sent a photo'
                          : t.lastMessage?.text ?? 'Tap to chat'}
                      </p>
                      {t.unreadCount > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                          {t.unreadCount}
                        </span>
                      )}
                    </div>
                  </button>
                </div>
              ))
            )}
          </>
        ) : (
          /* Friends / Members directory */
          otherUsers.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-gray-400">
              No other members registered yet. Invite a friend to join PAK PARTY!
            </div>
          ) : (
            otherUsers.map((u) => (
              <div key={u.id} className="px-4 py-3.5 flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => (u.currentRoomId ? onEnterRoom(u.currentRoomId) : onSelectPeer(u.id))}
                  className="relative shrink-0"
                >
                  <AvatarFrame
                    name={u.displayName}
                    hue={u.avatarHue}
                    avatarUrl={u.avatarUrl}
                    role={u.role}
                    vipLevel={u.vipLevel}
                    equippedFrameId={u.equippedFrameId}
                    size="md"
                  />
                  {u.currentRoomId && (
                    <span className="absolute -bottom-0.5 -right-0.5 px-1 py-0.5 rounded-full bg-[#22c55e] border-2 border-white">
                      <LiveEqualizer color="#ffffff" size="sm" />
                    </span>
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-[#111827] truncate" dir="auto">
                    {u.displayName}
                  </p>
                  <p className="text-xs text-gray-400">
                    ID {u.id} · Lv.{u.userLevel}
                    {u.currentRoomId ? ' · Live now' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleFollow(u.id)}
                    className={`min-h-[36px] px-3 rounded-full text-xs font-bold border transition ${
                      u.isFollowing
                        ? 'border-gray-200 bg-gray-100 text-gray-600'
                        : 'border-[#22c55e] text-[#16a34a] hover:bg-[#ecfdf3]'
                    }`}
                  >
                    {u.isFollowing ? 'Following' : 'Follow'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectPeer(u.id)}
                    className="min-h-[36px] px-3.5 rounded-full party-btn text-xs font-bold"
                  >
                    Chat
                  </button>
                </div>
              </div>
            ))
          )
        )}
      </main>
    </div>
  );
}
