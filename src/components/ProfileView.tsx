import React, { useState } from 'react';
import {
  Coins,
  Gem,
  Heart,
  LogOut,
  Shield,
  Sparkles,
} from 'lucide-react';
import {
  AppConfig,
  formatNum,
  isStaff,
  PrivateProfile,
} from '../shared/types';
import { apiRequest } from '../lib/api';
import { AvatarFrame, RoleMetaText } from './ui/AvatarFrame';

interface ProfileViewProps {
  config: AppConfig;
  currentUser: PrivateProfile;
  onUserUpdated: (user: PrivateProfile) => void;
  onOpenAdmin: () => void;
  onLogout: () => void;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}

export function ProfileView({
  config,
  currentUser,
  onUserUpdated,
  onOpenAdmin,
  onLogout,
  onToast,
}: ProfileViewProps) {
  const [name, setName] = useState(currentUser.displayName);
  const [bio, setBio] = useState(currentUser.bio);
  const [saving, setSaving] = useState(false);

  const [bffIdInput, setBffIdInput] = useState('');
  const [bffBusy, setBffBusy] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ user: PrivateProfile }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ displayName: name, bio }),
      });
      onUserUpdated(res.user);
      onToast('پروفائل محفوظ ہو گیا۔', 'ok');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'محفوظ نہ ہو سکا۔', 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleSetBff(e: React.FormEvent) {
    e.preventDefault();
    setBffBusy(true);
    try {
      const res = await apiRequest<{ user: PrivateProfile }>('/api/bff/set', {
        method: 'POST',
        body: JSON.stringify({ targetUserId: bffIdInput.trim() }),
      });
      onUserUpdated(res.user);
      setBffIdInput('');
      onToast(`BFF کامیابی سے منتخب ہو گیا (${formatNum(config.bffCostCoins)} کوائن)۔`, 'ok');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'BFF نہیں لگ سکا۔', 'err');
    } finally {
      setBffBusy(false);
    }
  }

  async function handleRemoveBff() {
    setBffBusy(true);
    try {
      const res = await apiRequest<{ user: PrivateProfile }>('/api/bff/remove', {
        method: 'POST',
      });
      onUserUpdated(res.user);
      onToast('BFF مفت ہٹا دیا گیا۔', 'ok');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'کارروائی ناکام۔', 'err');
    } finally {
      setBffBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="pp-card-strong rounded-3xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <AvatarFrame
              name={currentUser.displayName}
              hue={currentUser.avatarHue}
              role={currentUser.role}
              vipLevel={currentUser.vipLevel}
              hasBff={Boolean(currentUser.bffUserId)}
              size="xl"
            />
            <div>
              <h2 className="text-xl font-bold text-white">{currentUser.displayName}</h2>
              <p className="font-mono text-xs text-[#f4d878] mt-0.5">{currentUser.id}</p>
              <div className="mt-1">
                <RoleMetaText role={currentUser.role} vipLevel={currentUser.vipLevel} />
              </div>
              <p className="text-xs text-[#c5dcd3] mt-1">{currentUser.bio}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {isStaff(currentUser.role) && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="min-h-[44px] px-4 rounded-xl border border-[#38bdf8]/60 bg-[#041d17] text-xs font-bold text-[#7dd3fc] flex items-center gap-1.5"
              >
                <Shield className="w-4 h-4" />
                <span>ایڈمن پینل</span>
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[44px] px-4 rounded-xl border border-red-400/45 bg-red-950/60 text-xs font-bold text-red-100 flex items-center gap-1.5"
            >
              <LogOut className="w-4 h-4" />
              <span>لاگ آؤٹ</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 border-t border-[#d4af37]/25 pt-4 text-center">
          <div>
            <p className="font-mono text-lg font-bold text-[#f4d878] tabular-nums flex items-center justify-center gap-1">
              <Coins className="w-4 h-4" />
              {formatNum(currentUser.coins)}
            </p>
            <p className="text-[11px] text-[#b7cfc6]">کوائن</p>
          </div>
          <div>
            <p className="font-mono text-lg font-bold text-[#6ee7b7] tabular-nums flex items-center justify-center gap-1">
              <Gem className="w-4 h-4" />
              {formatNum(currentUser.diamonds)}
            </p>
            <p className="text-[11px] text-[#b7cfc6]">ڈائمنڈز</p>
          </div>
          <div>
            <p className="font-mono text-lg font-bold text-white tabular-nums">
              {currentUser.followersCount}
            </p>
            <p className="text-[11px] text-[#b7cfc6]">فالورز</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* BFF Section */}
        <section className="pp-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-lg font-bold text-[#f4d878]">
            <Heart className="w-5 h-5 fill-[#fb7185] text-[#fb7185]" />
            <span>BFF سیکشن</span>
          </div>
          <p className="text-xs text-[#c7dbd3] leading-relaxed">
            BFF لگانے کی فیس{' '}
            <span className="font-mono text-[#f4d878]">{formatNum(config.bffCostCoins)} کوائن</span>{' '}
            ہے اور اس کے ساتھ دل والا فریم ظاہر ہوتا ہے۔ ختم کرنا بالکل مفت ہے۔
          </p>

          {currentUser.bffUserId ? (
            <div className="p-4 rounded-2xl bg-[#041d17] border border-[#f472b6]/40 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-white">{currentUser.bffName}</p>
                <p className="text-xs font-mono text-[#f4d878]">{currentUser.bffUserId}</p>
              </div>
              <button
                type="button"
                disabled={bffBusy}
                onClick={handleRemoveBff}
                className="min-h-[40px] px-4 rounded-xl border border-red-400/45 text-xs text-red-100"
              >
                مفت ختم کریں
              </button>
            </div>
          ) : (
            <form onSubmit={handleSetBff} className="flex gap-2">
              <input
                type="text"
                required
                value={bffIdInput}
                onChange={(e) => setBffIdInput(e.target.value)}
                placeholder="دوست کی آئی ڈی (PP-...)"
                className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#041d17] border border-[#d4af37]/30 font-mono text-xs text-white"
              />
              <button
                type="submit"
                disabled={bffBusy}
                className="min-h-[44px] px-4 rounded-xl gold-btn text-xs font-bold whitespace-nowrap"
              >
                لگائیں
              </button>
            </form>
          )}

          {/* CP Coming Soon */}
          <div className="pt-3 border-t border-[#d4af37]/20 flex items-center justify-between text-xs text-[#c2d8d0]">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#d4af37]" />
              CP سسٹم
            </span>
            <span className="text-[#f4d878]">جلد آرہا ہے</span>
          </div>
        </section>

        {/* Edit Profile */}
        <form onSubmit={handleSave} className="pp-card rounded-3xl p-6 space-y-3.5">
          <h3 className="text-lg font-bold text-[#f4d878]">پروفائل تبدیل کریں</h3>
          <div>
            <label className="block text-xs text-[#d6e6e0] mb-1">نام</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#041d17] border border-[#d4af37]/30 text-sm text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-[#d6e6e0] mb-1">بایو</label>
            <textarea
              rows={3}
              maxLength={160}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full p-3 rounded-xl bg-[#041d17] border border-[#d4af37]/30 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] rounded-xl gold-btn text-sm font-bold disabled:opacity-50"
          >
            {saving ? 'محفوظ ہو رہا ہے...' : 'محفوظ کریں'}
          </button>
        </form>
      </div>
    </div>
  );
}
