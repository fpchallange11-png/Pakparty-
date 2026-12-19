import React, { useState } from 'react';
import {
  Check,
  ChevronRight,
  Coins,
  Crown,
  Edit3,
  Gem,
  Heart,
  LogOut,
  Shield,
  Shirt,
  ShoppingBag,
  Sparkles,
  UserX,
  X,
} from 'lucide-react';
import {
  AppConfig,
  formatNum,
  getLevelProgress,
  getUnlockedFrameIds,
  isStaff,
  OUTFIT_ENTRIES,
  OUTFIT_FRAMES,
  PrivateProfile,
  ROLE_LABELS,
} from '../shared/types';
import { apiRequest } from '../lib/api';
import { AvatarFrame } from './ui/AvatarFrame';

interface MineViewProps {
  config: AppConfig;
  currentUser: PrivateProfile;
  onUserUpdated: (user: PrivateProfile) => void;
  onOpenEditProfile: () => void;
  onOpenStore: () => void;
  onOpenAdmin: () => void;
  onLogout: () => void;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}

/**
 * PIC 4: Mine Screen
 * Strictly includes: VIP Level, User Level (from gifting sent), My Outfit, Store, BFF, Edit Profile, Admin (staff), Logout.
 * Strictly EXCLUDES: Noble, Tasks, Data Center.
 */
export function MineView({
  config,
  currentUser,
  onUserUpdated,
  onOpenEditProfile,
  onOpenStore,
  onOpenAdmin,
  onLogout,
  onToast,
}: MineViewProps) {
  const [showOutfit, setShowOutfit] = useState(false);
  const [bffTargetId, setBffTargetId] = useState('');
  const [busy, setBusy] = useState(false);

  const lvl = getLevelProgress(currentUser.totalCoinsGifted);
  const unlockedFrames = getUnlockedFrameIds({
    role: currentUser.role,
    vipLevel: currentUser.vipLevel,
    bffUserId: currentUser.bffUserId,
  });

  async function handleEquipFrame(frameId: string) {
    setBusy(true);
    try {
      const res = await apiRequest<{ user: PrivateProfile }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ equippedFrameId: frameId === 'default' ? null : frameId }),
      });
      onUserUpdated(res.user);
      onToast('Frame updated!', 'ok');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Frame is locked.', 'err');
    } finally {
      setBusy(false);
    }
  }

  async function handleEquipEntry(entryId: string) {
    setBusy(true);
    try {
      const res = await apiRequest<{ user: PrivateProfile }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ equippedEntryEffect: entryId === 'classic' ? null : entryId }),
      });
      onUserUpdated(res.user);
      onToast('Entry effect updated!', 'ok');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Entry effect locked.', 'err');
    } finally {
      setBusy(false);
    }
  }

  async function handleSetBff(e: React.FormEvent) {
    e.preventDefault();
    if (!bffTargetId.trim()) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ user: PrivateProfile }>('/api/bff/set', {
        method: 'POST',
        body: JSON.stringify({ targetUserId: bffTargetId.trim() }),
      });
      onUserUpdated(res.user);
      setBffTargetId('');
      onToast('BFF partner connected! Heart frame unlocked.', 'ok');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not set BFF.', 'err');
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveBff() {
    setBusy(true);
    try {
      const res = await apiRequest<{ user: PrivateProfile }>('/api/bff/remove', {
        method: 'POST',
      });
      onUserUpdated(res.user);
      onToast('BFF removed for free.', 'ok');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not remove BFF.', 'err');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f9f7] pb-28">
      {/* Top Emerald Profile Hero */}
      <div className="bg-gradient-to-br from-[#05261f] via-[#0a3c30] to-[#041d17] text-white pt-6 pb-8 px-5">
        <div className="max-w-3xl mx-auto space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4 min-w-0">
              <AvatarFrame
                name={currentUser.displayName}
                hue={currentUser.avatarHue}
                avatarUrl={currentUser.avatarUrl}
                role={currentUser.role}
                vipLevel={currentUser.vipLevel}
                hasBff={Boolean(currentUser.bffUserId)}
                equippedFrameId={currentUser.equippedFrameId}
                size="xl"
              />
              <div className="min-w-0 space-y-1">
                <h1 className="text-xl font-bold truncate" dir="auto">
                  {currentUser.displayName}
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#cfe3db]">
                  <span className="font-mono text-[#f4d878]">ID: {currentUser.id}</span>
                  <span>·</span>
                  <span>{ROLE_LABELS[currentUser.role]}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#d4af37]/20 border border-[#d4af37]/45 text-[#f4d878] text-[11px] font-bold">
                    <Crown className="w-3 h-3" />
                    {currentUser.vipLevel > 0 ? `VIP ${currentUser.vipLevel}` : 'VIP 0'}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#22c55e]/20 border border-[#22c55e]/45 text-[#86efac] text-[11px] font-bold">
                    Lv.{lvl.level}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenEditProfile}
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 border border-white/15"
              title="Edit Profile"
            >
              <Edit3 className="w-4 h-4 text-[#f4d878]" />
            </button>
          </div>

          {/* Followers / Following */}
          <div className="flex items-center gap-6 text-xs text-[#cfe3db] pt-1">
            <div>
              <span className="font-mono font-bold text-white text-sm mr-1">
                {currentUser.followingCount}
              </span>
              Following
            </div>
            <div>
              <span className="font-mono font-bold text-white text-sm mr-1">
                {currentUser.followersCount}
              </span>
              Followers
            </div>
            <div>
              <span className="font-mono font-bold text-white text-sm mr-1">
                {formatNum(currentUser.totalCoinsGifted)}
              </span>
              Gifted
            </div>
          </div>

          {/* Wallet Strip */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenStore}
              className="rounded-2xl bg-white/8 hover:bg-white/12 border border-[#d4af37]/30 p-3.5 text-left transition"
            >
              <div className="flex items-center gap-1.5 text-xs text-[#f4d878]">
                <Coins className="w-4 h-4" />
                <span>Coins</span>
              </div>
              <p className="font-mono text-xl font-bold text-white tabular-nums mt-1">
                {formatNum(currentUser.coins)}
              </p>
            </button>
            <div className="rounded-2xl bg-white/8 border border-[#6ee7b7]/25 p-3.5 text-left">
              <div className="flex items-center gap-1.5 text-xs text-[#6ee7b7]">
                <Gem className="w-4 h-4" />
                <span>Diamonds</span>
              </div>
              <p className="font-mono text-xl font-bold text-white tabular-nums mt-1">
                {formatNum(currentUser.diamonds)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-3xl mx-auto px-4 -mt-3 space-y-4">
        {/* User Level Card (computed strictly from gifting sent!) */}
        <section className="bg-white rounded-2xl p-4 shadow-xs border border-gray-100 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#16a34a]" />
              <span className="text-sm font-bold text-[#05261f]">User Level · Lv.{lvl.level}</span>
            </div>
            <span className="text-[11px] text-gray-400 font-mono tabular-nums">
              {formatNum(currentUser.totalCoinsGifted)} / {formatNum(lvl.nextThreshold)} XP
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#22c55e] to-[#d4af37] transition-all duration-300"
              style={{ width: `${lvl.percent}%` }}
            />
          </div>
          <p className="text-[11px] text-gray-500">
            Level grows automatically from Coins you send as gifts inside live rooms.
          </p>
        </section>

        {/* Main Menu List — NO Noble, NO Tasks, NO Data Center! */}
        <section className="bg-white rounded-2xl shadow-xs border border-gray-100 divide-y divide-gray-100 overflow-hidden">
          <button
            type="button"
            onClick={onOpenStore}
            className="w-full min-h-[58px] px-4 flex items-center gap-3.5 hover:bg-gray-50 transition text-left"
          >
            <span className="w-10 h-10 rounded-xl bg-amber-50 text-[#b48312] flex items-center justify-center shrink-0">
              <Crown className="w-5 h-5" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-[#111827]">VIP Level</p>
              <p className="text-xs text-gray-400">
                {currentUser.vipLevel > 0
                  ? `Active VIP ${currentUser.vipLevel} · Custom room backgrounds unlocked`
                  : 'Monthly VIP 1–4 frames & custom room backgrounds'}
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-300" />
          </button>

          <button
            type="button"
            onClick={() => setShowOutfit(true)}
            className="w-full min-h-[58px] px-4 flex items-center gap-3.5 hover:bg-gray-50 transition text-left"
          >
            <span className="w-10 h-10 rounded-xl bg-emerald-50 text-[#16a34a] flex items-center justify-center shrink-0">
              <Shirt className="w-5 h-5" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-[#111827]">My Outfit</p>
              <p className="text-xs text-gray-400">
                Equip unlocked frames, BFF heart &amp; VIP entry effects
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-300" />
          </button>

          <button
            type="button"
            onClick={onOpenStore}
            className="w-full min-h-[58px] px-4 flex items-center gap-3.5 hover:bg-gray-50 transition text-left"
          >
            <span className="w-10 h-10 rounded-xl bg-green-50 text-[#15803d] flex items-center justify-center shrink-0">
              <ShoppingBag className="w-5 h-5" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-[#111827]">Store</p>
              <p className="text-xs text-gray-400">
                Coins via Google Play · VIP plans · Diamond Store (Soon)
              </p>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-300" />
          </button>

          <button
            type="button"
            onClick={onOpenEditProfile}
            className="w-full min-h-[58px] px-4 flex items-center gap-3.5 hover:bg-gray-50 transition text-left"
          >
            <span className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <Edit3 className="w-5 h-5" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-[#111827]">Edit Profile</p>
              <p className="text-xs text-gray-400">Photos, name, age, gender, height, signature</p>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-300" />
          </button>

          {isStaff(currentUser.role) && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="w-full min-h-[58px] px-4 flex items-center gap-3.5 hover:bg-gray-50 transition text-left"
            >
              <span className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-[#111827]">Admin Panel</p>
                <p className="text-xs text-gray-400">Staff moderation, roles &amp; audit logs</p>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-300" />
            </button>
          )}
        </section>

        {/* BFF Card */}
        <section className="bg-white rounded-2xl p-4 shadow-xs border border-gray-100 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-[#111827]">
              <Heart className="w-4 h-4 fill-rose-500 text-rose-500" />
              <span>BFF Partner</span>
            </div>
            <span className="text-[11px] text-gray-400">
              Set: {formatNum(config.bffCostCoins)} Coins · Remove: FREE
            </span>
          </div>

          {currentUser.bffUserId ? (
            <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-rose-50 border border-rose-100">
              <div className="min-w-0">
                <p className="text-sm font-bold text-rose-900 truncate" dir="auto">
                  {currentUser.bffName}
                </p>
                <p className="text-[11px] font-mono text-rose-600">{currentUser.bffUserId}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={handleRemoveBff}
                className="min-h-[38px] px-3.5 rounded-full bg-white border border-rose-200 text-rose-600 text-xs font-bold flex items-center gap-1"
              >
                <UserX className="w-3.5 h-3.5" />
                Remove (Free)
              </button>
            </div>
          ) : (
            <form onSubmit={handleSetBff} className="flex gap-2">
              <input
                type="text"
                value={bffTargetId}
                onChange={(e) => setBffTargetId(e.target.value)}
                placeholder="Enter User ID (e.g. PP-100002)"
                className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:border-[#22c55e] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !bffTargetId.trim()}
                className="min-h-[42px] px-4 rounded-xl party-btn text-xs font-bold disabled:opacity-50"
              >
                Set BFF
              </button>
            </form>
          )}
        </section>

        {/* Logout */}
        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[50px] rounded-2xl bg-white border border-gray-200 text-red-600 hover:bg-red-50 transition text-sm font-bold flex items-center justify-center gap-2"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </main>

      {/* My Outfit Drawer / Modal */}
      {showOutfit && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-6 max-h-[88vh] overflow-y-auto space-y-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#05261f]">My Outfit</h2>
                <p className="text-xs text-gray-500">Equip frames &amp; entry effects you own</p>
              </div>
              <button
                type="button"
                onClick={() => setShowOutfit(false)}
                className="w-9 h-9 rounded-full hover:bg-gray-100 flex items-center justify-center text-gray-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Profile Frames
              </h3>
              <div className="grid grid-cols-2 gap-3">
                {OUTFIT_FRAMES.filter(
                  (f) => f.kind !== 'staff' || f.staffRoles?.includes(currentUser.role),
                ).map((frame) => {
                  const owned = unlockedFrames.includes(frame.id);
                  const active =
                    (frame.id === 'default' && !currentUser.equippedFrameId) ||
                    currentUser.equippedFrameId === frame.id;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      disabled={busy || !owned}
                      onClick={() => handleEquipFrame(frame.id)}
                      className={`p-3 rounded-2xl border text-left transition flex items-center gap-3 ${
                        active
                          ? 'border-[#22c55e] bg-[#ecfdf3]'
                          : owned
                            ? 'border-gray-200 hover:border-[#22c55e]/60'
                            : 'border-gray-100 bg-gray-50 opacity-55'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-full shrink-0 bg-[#05261f] ${frame.cssClass}`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#111827] truncate">{frame.label}</p>
                        <p className="text-[10px] text-gray-500 truncate">
                          {active ? 'Equipped' : owned ? 'Tap to equip' : frame.description}
                        </p>
                      </div>
                      {active && <Check className="w-4 h-4 text-[#16a34a] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-gray-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Room Entry Effects
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                {OUTFIT_ENTRIES.map((opt) => {
                  const owned = currentUser.vipLevel >= opt.minVip;
                  const active =
                    (opt.id === 'classic' && !currentUser.equippedEntryEffect) ||
                    currentUser.equippedEntryEffect === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={busy || !owned}
                      onClick={() => handleEquipEntry(opt.id)}
                      className={`p-3 rounded-xl border text-left text-xs transition ${
                        active
                          ? 'border-[#22c55e] bg-[#ecfdf3] font-bold text-[#15803d]'
                          : owned
                            ? 'border-gray-200 text-gray-700 hover:border-[#22c55e]/50'
                            : 'border-gray-100 bg-gray-50 text-gray-400 opacity-60'
                      }`}
                    >
                      <p className="truncate">{opt.label}</p>
                      <p className="text-[10px] font-normal mt-0.5">
                        {owned ? (active ? 'Active' : 'Unlocked') : `Requires VIP ${opt.minVip}`}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
