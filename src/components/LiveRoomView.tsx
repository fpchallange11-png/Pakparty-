import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Crown,
  Flame,
  Gamepad2,
  Gem,
  Gift,
  Heart,
  Image as ImageIcon,
  Lock,
  LogOut,
  Mic,
  MicOff,
  Minimize2,
  MoreHorizontal,
  Power,
  Send,
  Settings,
  Smile,
  Sparkles,
  Trophy,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import {
  AppConfig,
  formatCompactCoins,
  formatNum,
  GiftTransaction,
  isStaff,
  PrivateProfile,
  RoomDetail,
  RoomSeat,
} from '../shared/types';
import { apiRequest, ASSETS } from '../lib/api';
import { AvatarFrame, GiftVisual, LiveEqualizer } from './ui/AvatarFrame';

interface FloatingReaction {
  id: string;
  userId: string;
  displayName: string;
  reaction: string;
}

interface LiveRoomViewProps {
  room: RoomDetail;
  config: AppConfig;
  currentUser: PrivateProfile;
  reactions: FloatingReaction[];
  activeGiftBanner: GiftTransaction | null;
  onMinimize: () => void;
  onLeaveSuccess: (wasParkedOwner: boolean) => void;
  onRoomClosed: () => void;
  onSendChat: (text: string) => void;
  onSendReaction: (reaction: string) => void;
  onRoomUpdated: (room: RoomDetail) => void;
  onUserUpdated: (user: PrivateProfile) => void;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}

const QUANTITIES = [1, 5, 10, 50, 99];

export function LiveRoomView({
  room,
  config,
  currentUser,
  reactions,
  activeGiftBanner,
  onMinimize,
  onLeaveSuccess,
  onRoomClosed,
  onSendChat,
  onSendReaction,
  onRoomUpdated,
  onUserUpdated,
  onToast,
}: LiveRoomViewProps) {
  const isOwner = room.hostId === currentUser.id;
  const isMod = isOwner || isStaff(currentUser.role);
  const mySeat = room.seats.find((s) => s.userId === currentUser.id) ?? null;

  const [chatTab, setChatTab] = useState<'all' | 'messages'>('all');
  const [chatDraft, setChatDraft] = useState('');
  const [showExitOverlay, setShowExitOverlay] = useState(false);
  const [exitBusy, setExitBusy] = useState(false);

  // Bottom sheets
  const [sheet, setSheet] = useState<
    null | 'gifts' | 'reactions' | 'requests' | 'members' | 'settings' | 'seat'
  >(null);
  const [selectedSeat, setSelectedSeat] = useState<RoomSeat | null>(null);

  // Gift panel state
  const [selectedGiftId, setSelectedGiftId] = useState(config.gifts[0]?.id ?? 'bubble');
  const [giftQty, setGiftQty] = useState(1);
  const [recipientId, setRecipientId] = useState(room.hostId);
  const [sendingGift, setSendingGift] = useState(false);

  // Room settings state
  const [titleDraft, setTitleDraft] = useState(room.title);
  const [customBgDraft, setCustomBgDraft] = useState(room.customBgUrl ?? '');
  const bgFileRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTitleDraft(room.title);
    setCustomBgDraft(room.customBgUrl ?? '');
  }, [room.id, room.title, room.customBgUrl]);

  useEffect(() => {
    if (!room.members.some((m) => m.userId === recipientId) && recipientId === currentUser.id) {
      setRecipientId(room.hostId);
    }
  }, [room.members, room.hostId, recipientId, currentUser.id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [room.messages.length]);

  const bgStyle = useMemo(() => {
    if (room.customBgUrl) {
      return {
        backgroundImage: `linear-gradient(180deg, rgba(5,38,31,0.52), rgba(2,18,14,0.88)), url("${room.customBgUrl}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      };
    }
    const preset =
      config.roomBackgrounds.find((b) => b.id === room.backgroundId) ?? config.roomBackgrounds[0];
    if (preset.kind === 'stage') {
      return {
        backgroundImage: `${preset.css}, url("${ASSETS.roomStage}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      };
    }
    return { background: preset.css };
  }, [room.backgroundId, room.customBgUrl, config.roomBackgrounds]);

  const filteredMessages = useMemo(() => {
    if (chatTab === 'all') return room.messages;
    return room.messages.filter((m) => m.kind === 'chat');
  }, [room.messages, chatTab]);

  const selectedGift = config.gifts.find((g) => g.id === selectedGiftId) ?? config.gifts[0];
  const totalGiftCost = (selectedGift?.priceCoins ?? 0) * giftQty;

  async function handleSeatTap(seat: RoomSeat) {
    if (seat.userId) {
      setSelectedSeat(seat);
      setSheet('seat');
      return;
    }
    if (seat.locked && !isMod) {
      onToast('This seat is locked by the room host.', 'err');
      return;
    }
    try {
      const res = await apiRequest<{ room: RoomDetail; requested: boolean }>(
        `/api/rooms/${room.id}/seats/${seat.seatIndex}/join`,
        { method: 'POST' },
      );
      onRoomUpdated(res.room);
      if (res.requested) {
        onToast('Mic request sent to room host!', 'ok');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not take seat.', 'err');
    }
  }

  async function handleLeaveSeat() {
    try {
      const res = await apiRequest<{ room: RoomDetail }>(`/api/rooms/${room.id}/seats/leave`, {
        method: 'POST',
      });
      onRoomUpdated(res.room);
      setSheet(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to leave seat.', 'err');
    }
  }

  async function handleToggleMute(seatIndex: number) {
    try {
      const res = await apiRequest<{ room: RoomDetail }>(
        `/api/rooms/${room.id}/seats/${seatIndex}/mute`,
        { method: 'POST' },
      );
      onRoomUpdated(res.room);
      setSheet(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not toggle mute.', 'err');
    }
  }

  async function handleModerateSeat(seatIndex: number, action: 'lock' | 'unlock' | 'kick') {
    try {
      const res = await apiRequest<{ room: RoomDetail }>(
        `/api/rooms/${room.id}/seats/${seatIndex}/moderate`,
        { method: 'POST', body: JSON.stringify({ action }) },
      );
      onRoomUpdated(res.room);
      setSheet(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Action not allowed.', 'err');
    }
  }

  async function handleMicRequestDecision(requestId: string, decision: 'approve' | 'deny') {
    try {
      const res = await apiRequest<{ room: RoomDetail }>(
        `/api/rooms/${room.id}/mic-requests/${requestId}`,
        { method: 'POST', body: JSON.stringify({ decision }) },
      );
      onRoomUpdated(res.room);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not handle request.', 'err');
    }
  }

  async function handleSendGift(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedGift || sendingGift) return;
    if (recipientId === currentUser.id) {
      onToast('Pick another member to receive your gift.', 'err');
      return;
    }
    setSendingGift(true);
    try {
      const res = await apiRequest<{
        giftTx: GiftTransaction;
        sender: PrivateProfile;
        room: RoomDetail | null;
      }>('/api/gifts/send', {
        method: 'POST',
        body: JSON.stringify({
          recipientId,
          giftId: selectedGift.id,
          quantity: giftQty,
          roomId: room.id,
        }),
      });
      onUserUpdated(res.sender);
      if (res.room) onRoomUpdated(res.room);
      setSheet(null);
      onToast(`Sent ${giftQty}× ${selectedGift.name}!`, 'ok');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gift failed.', 'err');
    } finally {
      setSendingGift(false);
    }
  }

  async function handleSaveSettings(patch: {
    title?: string;
    freeSeats?: boolean;
    backgroundId?: string;
    customBgUrl?: string | null;
  }) {
    try {
      const res = await apiRequest<{ room: RoomDetail }>(`/api/rooms/${room.id}/settings`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      onRoomUpdated(res.room);
      onToast('Room settings updated.', 'ok');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update settings.', 'err');
    }
  }

  function handleCustomBgUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (currentUser.vipLevel < 1) {
      onToast('VIP 1 or higher is required for a custom background.', 'err');
      return;
    }
    if (!file.type.startsWith('image/') || file.size > 900_000) {
      onToast('Image must be under 900 KB.', 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : '';
      if (url) void handleSaveSettings({ customBgUrl: url });
    };
    reader.readAsDataURL(file);
  }

  function submitChat(e: React.FormEvent) {
    e.preventDefault();
    if (!chatDraft.trim()) return;
    onSendChat(chatDraft.trim());
    setChatDraft('');
  }

  // ======================
  // PIC 9 EXIT ACTIONS
  // ======================
  async function handleLeaveRoom() {
    setExitBusy(true);
    try {
      await apiRequest(`/api/rooms/${room.id}/leave-parked`, { method: 'POST' });
      setShowExitOverlay(false);
      onLeaveSuccess(isOwner);
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : 'Owner cannot leave unless another Admin is seated in the room.',
        'err',
      );
    } finally {
      setExitBusy(false);
    }
  }

  async function handleCloseRoom() {
    if (!isOwner) {
      onToast('Only the room owner can close this room.', 'err');
      return;
    }
    setExitBusy(true);
    try {
      await apiRequest(`/api/rooms/${room.id}/close`, { method: 'POST' });
      setShowExitOverlay(false);
      onRoomClosed();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not close room.', 'err');
    } finally {
      setExitBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col text-white overflow-hidden" style={bgStyle}>
      {/* Subtle dark emerald vignette for readability */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/75" />

      {/* Gift Banner Pop */}
      {activeGiftBanner && (
        <div className="animate-gift-banner absolute top-24 left-1/2 -translate-x-1/2 z-30 max-w-[90vw] px-4 py-2 rounded-full bg-gradient-to-r from-[#05261f]/95 via-[#0f513f]/95 to-[#05261f]/95 border border-[#f4d878] shadow-xl flex items-center gap-2.5 text-xs">
          <Sparkles className="w-4 h-4 text-[#f4d878] shrink-0" />
          <span className="font-bold text-[#f4d878] truncate" dir="auto">
            {activeGiftBanner.senderName}
          </span>
          <span className="text-white/85">sent</span>
          <span className="font-bold text-white whitespace-nowrap">
            {activeGiftBanner.quantity}× {activeGiftBanner.giftName}
          </span>
          <span className="text-white/85">to</span>
          <span className="font-bold text-[#6ee7b7] truncate" dir="auto">
            {activeGiftBanner.recipientName}
          </span>
        </div>
      )}

      {/* Floating Reactions */}
      <div className="pointer-events-none absolute right-5 bottom-24 z-30 flex flex-col items-center gap-2">
        {reactions.map((rx) => (
          <div
            key={rx.id}
            className="animate-reaction-float flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#05261f]/80 border border-[#d4af37]/50 text-xs"
          >
            {rx.reaction === 'heart' && <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />}
            {rx.reaction === 'crown' && <Crown className="w-4 h-4 text-[#f4d878]" />}
            {rx.reaction === 'flame' && <Flame className="w-4 h-4 text-amber-400" />}
            {rx.reaction === 'sparkles' && <Sparkles className="w-4 h-4 text-emerald-300" />}
            {rx.reaction === 'star' && <Trophy className="w-4 h-4 text-yellow-300" />}
            {rx.reaction === 'clap' && <span className="text-sm">👏</span>}
          </div>
        ))}
      </div>

      {/* Top Room Bar matching Pic no 8 */}
      <header className="relative z-10 px-3 pt-3 pb-2 space-y-2 max-w-4xl w-full mx-auto">
        <div className="flex items-center justify-between gap-2">
          {/* Left: Host Avatar + Title + ID + Gear */}
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex items-center gap-2.5 pr-3 pl-1 py-1 rounded-full bg-black/35 backdrop-blur-xs border border-white/15 min-w-0">
              <AvatarFrame
                name={room.hostName}
                hue={room.hostHue}
                avatarUrl={room.hostAvatarUrl}
                role={room.hostRole}
                vipLevel={room.hostVipLevel}
                size="sm"
              />
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight truncate max-w-[140px] sm:max-w-[240px]" dir="auto">
                  {room.title}
                </p>
                <p className="text-[11px] font-mono text-white/75 leading-tight">ID:{room.id}</p>
              </div>
            </div>
            {isMod && (
              <button
                type="button"
                onClick={() => setSheet('settings')}
                className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/50 border border-white/15 flex items-center justify-center shrink-0"
                title="Room Settings"
              >
                <Settings className="w-4 h-4 text-white" />
              </button>
            )}
          </div>

          {/* Right: Listener Count + Exit (X -> Pic 9) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSheet('members')}
              className="h-9 px-3 rounded-full bg-black/35 hover:bg-black/50 border border-white/15 flex items-center gap-1.5 text-xs font-mono font-semibold"
            >
              <Users className="w-3.5 h-3.5 text-[#f4d878]" />
              <span>{room.listenerCount}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowExitOverlay(true)}
              className="w-9 h-9 rounded-full bg-black/35 hover:bg-black/55 border border-white/20 flex items-center justify-center"
              aria-label="Exit options"
            >
              <X className="w-5 h-5 text-white" />
            </button>
          </div>
        </div>

        {/* Sub-row Chips matching Pic no 8 */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onToast('Monthly Agency events are coming soon!', 'ok')}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/35 border border-[#d4af37]/35 text-[11px] font-semibold text-[#f4d878] hover:bg-black/50"
          >
            <Trophy className="w-3.5 h-3.5 text-[#f4d878]" />
            <span>Weekly Party PK · Soon</span>
          </button>

          <button
            type="button"
            onClick={() => onToast('Contribution Ranking is coming soon!', 'ok')}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#b45309]/85 to-[#f59e0b]/85 border border-[#fde68a]/60 text-[11px] font-bold text-white shadow-sm"
          >
            <Crown className="w-3.5 h-3.5 text-[#fef08a]" />
            <span>Rank · {formatCompactCoins(room.totalDiamonds)}</span>
          </button>
        </div>
      </header>

      {/* 8 Mic Seats in 2 Rows of 4 — matching Pic no 8 */}
      <section className="relative z-10 px-3 pt-2 pb-3 max-w-4xl w-full mx-auto shrink-0">
        <div className="grid grid-cols-4 gap-x-2 gap-y-4 sm:gap-y-5">
          {room.seats.map((seat) => {
            const occupied = Boolean(seat.userId);
            return (
              <button
                key={seat.seatIndex}
                type="button"
                onClick={() => handleSeatTap(seat)}
                className="flex flex-col items-center gap-1.5 group focus:outline-none"
              >
                <div className="relative">
                  {occupied ? (
                    <>
                      <AvatarFrame
                        name={seat.displayName ?? ''}
                        hue={seat.avatarHue ?? 160}
                        avatarUrl={seat.avatarUrl}
                        role={seat.role ?? 'user'}
                        vipLevel={seat.vipLevel}
                        hasBff={seat.hasBff}
                        equippedFrameId={seat.equippedFrameId}
                        speaking={seat.speaking && !seat.muted}
                        size="lg"
                      />
                      {seat.muted && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-white text-[#05261f] flex items-center justify-center shadow-sm">
                          <MicOff className="w-3 h-3" />
                        </span>
                      )}
                      {seat.userId === room.hostId && (
                        <span className="absolute -top-2 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-[#22c55e] text-[9px] font-bold text-white uppercase tracking-wide shadow-xs">
                          Host
                        </span>
                      )}
                    </>
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-gradient-to-b from-[#6e4e18]/90 via-[#4a320c]/90 to-[#2f1e05]/95 border-2 border-[#f4d878]/85 shadow-lg shadow-black/35 flex items-center justify-center group-hover:scale-105 transition">
                      {seat.locked ? (
                        <Lock className="w-5 h-5 text-[#f4d878]/85" />
                      ) : (
                        <Crown className="w-6 h-6 text-[#f6d365] fill-[#d4af37]/80" />
                      )}
                    </div>
                  )}
                </div>

                <div className="text-center max-w-[82px]">
                  <p className="text-[11px] font-semibold text-white truncate drop-shadow-xs" dir="auto">
                    {occupied ? seat.displayName : seat.seatIndex + 1}
                  </p>
                  {occupied && (
                    <p className="inline-flex items-center gap-0.5 text-[10px] font-mono font-semibold text-[#86efac]">
                      <Gem className="w-2.5 h-2.5" />
                      <span>{formatCompactCoins(seat.diamonds)}</span>
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Chat Filter Tabs & Feed matching Pic no 8 */}
      <section className="relative z-10 flex-1 min-h-0 flex flex-col max-w-4xl w-full mx-auto px-3">
        <div className="w-10 h-1 rounded-full bg-white/30 mx-auto mb-2" />
        <div className="flex items-center gap-5 pb-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => setChatTab('all')}
            className={chatTab === 'all' ? 'text-white' : 'text-white/55'}
          >
            ALL
          </button>
          <button
            type="button"
            onClick={() => setChatTab('messages')}
            className={chatTab === 'messages' ? 'text-white' : 'text-white/55'}
          >
            Messages
          </button>
        </div>

        {/* Scrollable chat area */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-14 pb-2">
          {/* Pinned Green Welcome / Safety Notice matching Pic no 8 (rebranded to PAK PARTY) */}
          {chatTab === 'all' && (
            <div className="rounded-2xl bg-black/38 backdrop-blur-xs border border-emerald-400/20 p-3 text-xs leading-relaxed">
              <div className="flex items-center gap-1.5 font-bold text-white mb-1">
                <Bell className="w-3.5 h-3.5 text-[#4ade80]" />
                <span>PAK PARTY</span>
              </div>
              <p className="text-[#4ade80] font-medium">
                Welcome to PAK PARTY! Live broadcasts or gift consumption by minors, illegal
                content, vulgarity, harassment, and money laundering are strictly prohibited. Never
                make private transfers or disclose personal information. Beware of online fraud.
              </p>
            </div>
          )}

          {filteredMessages.map((m) => (
            <div
              key={m.id}
              className={`rounded-2xl px-3 py-1.5 text-xs w-fit max-w-[92%] ${
                m.kind === 'gift'
                  ? 'bg-gradient-to-r from-[#d4af37]/30 to-[#22c55e]/25 border border-[#f4d878]/50 text-[#fef08a]'
                  : m.kind === 'system'
                    ? 'bg-[#16a34a]/70 text-white'
                    : 'bg-black/38 backdrop-blur-xs text-white'
              }`}
            >
              {m.kind === 'chat' && (
                <span className="font-bold text-[#f4d878] mr-1.5" dir="auto">
                  {m.displayName}:
                </span>
              )}
              <span dir="auto">{m.text}</span>
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>

        {/* Floating right-side GAME shortcut matching Pic no 8 */}
        <button
          type="button"
          onClick={() => onToast('Party Games (Ludo & more) are coming soon!', 'ok')}
          className="absolute right-3 bottom-4 z-20 flex flex-col items-center gap-0.5 group"
        >
          <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#22c55e] to-[#0b5c34] border-2 border-[#f4d878] shadow-lg flex items-center justify-center group-hover:scale-105 transition">
            <Gamepad2 className="w-6 h-6 text-[#fef08a]" />
          </span>
          <span className="text-[10px] font-extrabold tracking-wide text-[#fef08a] drop-shadow">
            GAME
          </span>
        </button>
      </section>

      {/* Bottom Action Bar matching Pic no 8 */}
      <footer className="relative z-10 px-3 pt-2 pb-safe bg-gradient-to-t from-black/75 to-transparent max-w-4xl w-full mx-auto shrink-0">
        <div className="flex items-center gap-2 pb-1">
          {/* Notification / Mic Request Bell */}
          <button
            type="button"
            onClick={() => setSheet(isMod ? 'requests' : 'members')}
            className="relative w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
            title={isMod ? 'Mic Requests' : 'Room Members'}
          >
            <Bell className="w-5 h-5 text-white" />
            {isMod && room.micRequests.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                {room.micRequests.length}
              </span>
            )}
          </button>

          {/* Chat Input Pill */}
          <form onSubmit={submitChat} className="flex-1 min-w-0 flex items-center bg-black/45 border border-white/15 rounded-full h-10 pl-3.5 pr-1">
            <input
              type="text"
              dir="auto"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              placeholder="Chat..."
              className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder:text-white/60 focus:outline-none"
            />
            {chatDraft.trim() ? (
              <button
                type="submit"
                className="w-8 h-8 rounded-full bg-[#22c55e] flex items-center justify-center shrink-0"
                aria-label="Send chat"
              >
                <Send className="w-3.5 h-3.5 text-white" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSheet('reactions')}
                className="w-8 h-8 rounded-full hover:bg-white/10 flex items-center justify-center shrink-0"
                aria-label="Reactions"
              >
                <Smile className="w-4 h-4 text-white/90" />
              </button>
            )}
          </form>

          {/* More Menu (...) */}
          <button
            type="button"
            onClick={() => setSheet('settings')}
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
            title="More & Backgrounds"
          >
            <MoreHorizontal className="w-5 h-5 text-white" />
          </button>

          {/* Members / Mic Toggle */}
          <button
            type="button"
            onClick={() => (mySeat ? void handleToggleMute(mySeat.seatIndex) : setSheet('members'))}
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0"
            title={mySeat ? (mySeat.muted ? 'Unmute Mic' : 'Mute Mic') : 'Members'}
          >
            {mySeat ? (
              mySeat.muted ? (
                <MicOff className="w-5 h-5 text-rose-300" />
              ) : (
                <Mic className="w-5 h-5 text-[#4ade80]" />
              )
            ) : (
              <Users className="w-5 h-5 text-white" />
            )}
          </button>

          {/* Pink/Gold Gift Box Button matching Pic no 8 */}
          <button
            type="button"
            onClick={() => setSheet('gifts')}
            className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#f472b6] via-[#ec4899] to-[#be185d] border border-[#fde68a]/80 shadow-lg flex items-center justify-center shrink-0 hover:scale-105 transition"
            title="Send Gift"
          >
            <Gift className="w-5 h-5 text-white" />
          </button>
        </div>
      </footer>

      {/* ===================================================
          PIC 9: ROOM EXIT OVERLAY (Minimize / Leave / Close)
         =================================================== */}
      {showExitOverlay && (
        <div
          className="fixed inset-0 z-50 bg-[#05261f]/65 backdrop-blur-xl flex flex-col items-center justify-center gap-10"
          onClick={() => setShowExitOverlay(false)}
        >
          <div
            className="flex flex-col items-center gap-9"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 1. Minimize */}
            <button
              type="button"
              onClick={() => {
                setShowExitOverlay(false);
                onMinimize();
              }}
              className="flex flex-col items-center gap-2.5 group"
            >
              <span className="w-20 h-20 rounded-full bg-[#36c959] group-hover:bg-[#2eb84e] shadow-xl shadow-black/30 flex items-center justify-center transition group-active:scale-95">
                <Minimize2 className="w-8 h-8 text-white" />
              </span>
              <span className="text-base font-bold text-white tracking-wide">Minimize</span>
            </button>

            {/* 2. Leave (strict owner admin-seated rule!) */}
            <button
              type="button"
              disabled={exitBusy}
              onClick={handleLeaveRoom}
              className="flex flex-col items-center gap-2.5 group disabled:opacity-60"
            >
              <span className="w-20 h-20 rounded-full bg-[#36c959] group-hover:bg-[#2eb84e] shadow-xl shadow-black/30 flex items-center justify-center transition group-active:scale-95">
                <LogOut className="w-8 h-8 text-white" />
              </span>
              <span className="text-base font-bold text-white tracking-wide">Leave</span>
              {isOwner && !room.hasSeatedAdmin && (
                <span className="text-[11px] text-[#fde68a] bg-black/45 px-3 py-0.5 rounded-full">
                  Requires an Admin seated on mic
                </span>
              )}
            </button>

            {/* 3. Close (Owner only) */}
            {isOwner && (
              <button
                type="button"
                disabled={exitBusy}
                onClick={handleCloseRoom}
                className="flex flex-col items-center gap-2.5 group disabled:opacity-60"
              >
                <span className="w-20 h-20 rounded-full bg-[#36c959] group-hover:bg-[#22a944] shadow-xl shadow-black/30 flex items-center justify-center transition group-active:scale-95">
                  <Power className="w-8 h-8 text-white" />
                </span>
                <span className="text-base font-bold text-white tracking-wide">Close</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ======================
          SHEETS / MODALS
         ====================== */}
      {sheet === 'reactions' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center" onClick={() => setSheet(null)}>
          <div className="w-full max-w-md bg-[#05261f] border-t border-[#d4af37]/40 rounded-t-3xl p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm font-bold text-[#f4d878]">Quick Reactions</p>
            <div className="grid grid-cols-6 gap-2">
              {[
                { key: 'heart', label: '❤️' },
                { key: 'crown', label: '👑' },
                { key: 'flame', label: '🔥' },
                { key: 'clap', label: '👏' },
                { key: 'star', label: '⭐' },
                { key: 'sparkles', label: '✨' },
              ].map((rx) => (
                <button
                  key={rx.key}
                  type="button"
                  onClick={() => {
                    onSendReaction(rx.key);
                    setSheet(null);
                  }}
                  className="h-12 rounded-2xl bg-white/10 hover:bg-white/20 text-2xl flex items-center justify-center"
                >
                  {rx.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {sheet === 'seat' && selectedSeat && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center" onClick={() => setSheet(null)}>
          <div className="w-full max-w-md bg-[#05261f] border-t border-[#d4af37]/40 rounded-t-3xl p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-3">
              <AvatarFrame
                name={selectedSeat.displayName ?? ''}
                hue={selectedSeat.avatarHue ?? 160}
                avatarUrl={selectedSeat.avatarUrl}
                role={selectedSeat.role ?? 'user'}
                vipLevel={selectedSeat.vipLevel}
                hasBff={selectedSeat.hasBff}
                equippedFrameId={selectedSeat.equippedFrameId}
                size="md"
              />
              <div>
                <p className="font-bold text-white" dir="auto">{selectedSeat.displayName}</p>
                <p className="text-xs font-mono text-[#f4d878]">Seat {selectedSeat.seatIndex + 1} · {selectedSeat.userId}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {selectedSeat.userId !== currentUser.id && (
                <button
                  type="button"
                  onClick={() => {
                    setRecipientId(selectedSeat.userId!);
                    setSheet('gifts');
                  }}
                  className="min-h-[44px] rounded-xl gold-btn text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Gift className="w-4 h-4" /> Send Gift
                </button>
              )}
              {(selectedSeat.userId === currentUser.id || isMod) && (
                <button
                  type="button"
                  onClick={() => handleToggleMute(selectedSeat.seatIndex)}
                  className="min-h-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
                >
                  {selectedSeat.muted ? 'Unmute Mic' : 'Mute Mic'}
                </button>
              )}
              {selectedSeat.userId === currentUser.id && (
                <button
                  type="button"
                  onClick={handleLeaveSeat}
                  className="min-h-[44px] rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold"
                >
                  Step Down
                </button>
              )}
              {isMod && selectedSeat.userId !== currentUser.id && (
                <>
                  <button
                    type="button"
                    onClick={() => handleModerateSeat(selectedSeat.seatIndex, 'kick')}
                    className="min-h-[44px] rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold"
                  >
                    Remove from Seat
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleModerateSeat(
                        selectedSeat.seatIndex,
                        selectedSeat.locked ? 'unlock' : 'lock',
                      )
                    }
                    className="min-h-[44px] rounded-xl bg-white/10 text-xs font-bold flex items-center justify-center gap-1"
                  >
                    {selectedSeat.locked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                    {selectedSeat.locked ? 'Unlock' : 'Lock Seat'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {sheet === 'requests' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center" onClick={() => setSheet(null)}>
          <div className="w-full max-w-md bg-[#05261f] border-t border-[#d4af37]/40 rounded-t-3xl p-5 max-h-[70vh] overflow-y-auto space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#f4d878]">Mic Requests ({room.micRequests.length})</h3>
              <button type="button" onClick={() => setSheet(null)} className="text-white/60"><X className="w-5 h-5" /></button>
            </div>
            {room.micRequests.length === 0 ? (
              <p className="text-xs text-white/60 py-6 text-center">No pending mic requests.</p>
            ) : (
              room.micRequests.map((req) => (
                <div key={req.id} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/8">
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate" dir="auto">{req.displayName}</p>
                    <p className="text-[11px] font-mono text-[#f4d878]">{req.userId}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleMicRequestDecision(req.id, 'approve')}
                      className="min-h-[36px] px-3 rounded-full bg-[#22c55e] text-xs font-bold flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMicRequestDecision(req.id, 'deny')}
                      className="min-h-[36px] px-3 rounded-full bg-white/15 text-xs font-bold"
                    >
                      Deny
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {sheet === 'members' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center" onClick={() => setSheet(null)}>
          <div className="w-full max-w-md bg-[#05261f] border-t border-[#d4af37]/40 rounded-t-3xl p-5 max-h-[70vh] overflow-y-auto space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#f4d878]">Audience &amp; Members ({room.members.length})</h3>
              <button type="button" onClick={() => setSheet(null)} className="text-white/60"><X className="w-5 h-5" /></button>
            </div>
            {room.members.map((m) => (
              <div key={m.userId} className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-white/8">
                <div className="flex items-center gap-3 min-w-0">
                  <AvatarFrame
                    name={m.displayName}
                    hue={m.avatarHue}
                    avatarUrl={m.avatarUrl}
                    role={m.role}
                    vipLevel={m.vipLevel}
                    hasBff={m.hasBff}
                    equippedFrameId={m.equippedFrameId}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate" dir="auto">{m.displayName}</p>
                    <p className="text-[11px] font-mono text-white/65">{m.userId}</p>
                  </div>
                </div>
                {m.userId !== currentUser.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setRecipientId(m.userId);
                      setSheet('gifts');
                    }}
                    className="min-h-[34px] px-3 rounded-full gold-btn text-xs font-bold"
                  >
                    Gift
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {sheet === 'settings' && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => setSheet(null)}>
          <div className="w-full max-w-md bg-[#05261f] border border-[#d4af37]/40 rounded-t-3xl sm:rounded-3xl p-5 max-h-[82vh] overflow-y-auto space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#f4d878]">Room Settings &amp; Themes</h3>
              <button type="button" onClick={() => setSheet(null)} className="text-white/60"><X className="w-5 h-5" /></button>
            </div>

            {isMod ? (
              <>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    className="flex-1 min-h-[42px] px-3 rounded-xl bg-black/35 border border-[#d4af37]/30 text-sm text-white"
                  />
                  <button
                    type="button"
                    onClick={() => void handleSaveSettings({ title: titleDraft })}
                    className="min-h-[42px] px-4 rounded-xl gold-btn text-xs font-bold"
                  >
                    Save
                  </button>
                </div>

                <label className="flex items-center justify-between p-3 rounded-xl bg-white/8 text-sm cursor-pointer">
                  <span>Free Seats (Instant Join)</span>
                  <input
                    type="checkbox"
                    checked={room.freeSeats}
                    onChange={(e) => void handleSaveSettings({ freeSeats: e.target.checked })}
                    className="w-5 h-5 accent-[#22c55e]"
                  />
                </label>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-[#f4d878]">Preset Backgrounds (6)</p>
                  <div className="grid grid-cols-3 gap-2">
                    {config.roomBackgrounds.map((bg) => (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => void handleSaveSettings({ backgroundId: bg.id, customBgUrl: null })}
                        className={`h-14 rounded-xl border text-[11px] font-semibold overflow-hidden ${
                          room.backgroundId === bg.id && !room.customBgUrl
                            ? 'border-[#f4d878] ring-2 ring-[#f4d878]/50'
                            : 'border-white/20'
                        }`}
                        style={{ background: bg.css }}
                      >
                        {bg.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-white/10">
                  <p className="text-xs font-bold text-[#f4d878] flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4" />
                    Custom Background (VIP 1+)
                  </p>
                  <input
                    ref={bgFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleCustomBgUpload}
                  />
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={customBgDraft}
                      onChange={(e) => setCustomBgDraft(e.target.value)}
                      placeholder="https://... image URL"
                      className="flex-1 min-h-[40px] px-3 rounded-xl bg-black/35 border border-white/15 text-xs text-white"
                    />
                    <button
                      type="button"
                      onClick={() => bgFileRef.current?.click()}
                      className="min-h-[40px] px-3 rounded-xl bg-white/15 text-xs font-semibold"
                    >
                      Upload
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSaveSettings({ customBgUrl: customBgDraft || null })}
                    className="w-full min-h-[40px] rounded-xl gold-btn text-xs font-bold"
                  >
                    Apply Custom Background
                  </button>
                </div>
              </>
            ) : (
              <p className="text-xs text-white/70">Only the room owner or staff can edit room settings.</p>
            )}
          </div>
        </div>
      )}

      {/* 16-Gift Panel */}
      {sheet === 'gifts' && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-end justify-center" onClick={() => setSheet(null)}>
          <form
            onSubmit={handleSendGift}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-[#041d17] border-t border-[#d4af37]/45 rounded-t-3xl p-4 pb-safe space-y-3 max-h-[82vh] flex flex-col"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-[#f4d878]">
                <Gift className="w-4 h-4" />
                <span>Send Gift (1:1 Diamonds)</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono text-white">
                  Coins: {formatNum(currentUser.coins)}
                </span>
                <button type="button" onClick={() => setSheet(null)} className="text-white/60">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-[11px] text-white/60 shrink-0">To:</span>
              {room.members
                .filter((m) => m.userId !== currentUser.id)
                .map((m) => (
                  <button
                    key={m.userId}
                    type="button"
                    onClick={() => setRecipientId(m.userId)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border ${
                      recipientId === m.userId
                        ? 'border-[#f4d878] bg-[#0e4a3b] text-[#f4d878]'
                        : 'border-white/15 text-white/75'
                    }`}
                  >
                    {m.displayName}
                  </button>
                ))}
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-4 gap-2 pr-1">
              {config.gifts.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setSelectedGiftId(g.id)}
                  className={`p-2 rounded-2xl border flex flex-col items-center gap-1 transition ${
                    selectedGiftId === g.id
                      ? 'border-[#f4d878] bg-[#0f4c3c]'
                      : 'border-white/10 bg-white/5 hover:border-white/25'
                  }`}
                >
                  <GiftVisual gift={g} size="sm" />
                  <span className="text-[10px] font-semibold text-white truncate max-w-full">
                    {g.name}
                  </span>
                  <span className="text-[10px] font-mono text-[#f4d878]">
                    {formatCompactCoins(g.priceCoins)}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
              <div className="flex items-center gap-1">
                {QUANTITIES.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setGiftQty(q)}
                    className={`min-w-[36px] h-8 rounded-full text-xs font-mono font-bold ${
                      giftQty === q ? 'bg-[#22c55e] text-white' : 'bg-white/10 text-white/75'
                    }`}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={sendingGift || recipientId === currentUser.id}
                className="min-h-[42px] px-5 rounded-full gold-btn text-xs font-bold whitespace-nowrap disabled:opacity-45"
              >
                {sendingGift ? 'Sending...' : `Send (${formatCompactCoins(totalGiftCost)})`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
