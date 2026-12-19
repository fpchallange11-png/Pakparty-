import React, { useState } from 'react';
import { Coins, Crown, Gem, Lock, Sparkles } from 'lucide-react';
import {
  AppConfig,
  formatCompactCoins,
  formatNum,
  PrivateProfile,
} from '../shared/types';
import { apiRequest } from '../lib/api';

interface StoreViewProps {
  config: AppConfig;
  currentUser: PrivateProfile;
  onUserUpdated: (user: PrivateProfile) => void;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}

export function StoreView({
  config,
  currentUser,
  onUserUpdated,
  onToast,
}: StoreViewProps) {
  const [tab, setTab] = useState<'coins' | 'vip' | 'diamonds'>('coins');
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleGooglePlayOrder(packageId: string) {
    setBusyId(packageId);
    try {
      const res = await apiRequest<{
        order: { id: string; googlePlayProductId: string; actualPricePkr: number };
      }>('/api/store/google-play-order', {
        method: 'POST',
        body: JSON.stringify({ packageId }),
      });
      onToast(
        `گوگل پلے بلنگ آرڈر (${res.order.googlePlayProductId}) تیار ہو گیا۔ حقیقی کوائن صرف گوگل پلے کی سرور تصدیق کے بعد شامل ہوں گے۔`,
        'ok',
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'آرڈر ناکام رہا۔', 'err');
    } finally {
      setBusyId(null);
    }
  }

  async function handleBuyVip(level: number) {
    setBusyId(`vip-${level}`);
    try {
      const res = await apiRequest<{ user: PrivateProfile }>('/api/store/vip/purchase', {
        method: 'POST',
        body: JSON.stringify({ level }),
      });
      onUserUpdated(res.user);
      onToast(`مبارک ہو! VIP ${level} فعال ہو گیا ہے۔`, 'ok');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'VIP خریداری ناکام۔', 'err');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-white">اسٹور</h2>
          <p className="mt-1 text-xs text-[#c7dbd3]">
            کوائن صرف گوگل پلے بلنگ سے دستیاب ہیں۔ کوئی ٹرانسفر، فروخت یا نقد تبدیلی نہیں۔
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
          <span className="flex items-center gap-1.5 text-[#f4d878]">
            <Coins className="w-4 h-4" />
            {formatNum(currentUser.coins)}
          </span>
          <span className="flex items-center gap-1.5 text-[#6ee7b7]">
            <Gem className="w-4 h-4" />
            {formatNum(currentUser.diamonds)}
          </span>
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex gap-1 p-1 rounded-xl bg-[#041d17] border border-[#d4af37]/30 w-fit">
        <button
          type="button"
          onClick={() => setTab('coins')}
          className={`min-h-[42px] px-4 rounded-lg text-xs font-bold whitespace-nowrap ${
            tab === 'coins' ? 'gold-btn' : 'text-[#cfe0d9]'
          }`}
        >
          کوائن پیکیجز
        </button>
        <button
          type="button"
          onClick={() => setTab('vip')}
          className={`min-h-[42px] px-4 rounded-lg text-xs font-bold whitespace-nowrap ${
            tab === 'vip' ? 'gold-btn' : 'text-[#cfe0d9]'
          }`}
        >
          VIP لیولز
        </button>
        <button
          type="button"
          onClick={() => setTab('diamonds')}
          className={`min-h-[42px] px-4 rounded-lg text-xs font-bold whitespace-nowrap ${
            tab === 'diamonds' ? 'gold-btn' : 'text-[#cfe0d9]'
          }`}
        >
          ڈائمنڈ اسٹور
        </button>
      </div>

      {/* Coin Packages (all prices read from server config table; displayed PKR - 1!) */}
      {tab === 'coins' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {config.coinPackages.map((pack) => (
            <div
              key={pack.id}
              className="pp-card-strong rounded-3xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Coins className="w-7 h-7 text-[#d4af37]" />
                  {pack.bonusCoins > 0 && (
                    <span className="text-xs font-mono text-[#6ee7b7] tabular-nums">
                      +{formatNum(pack.bonusCoins)} اضافی
                    </span>
                  )}
                </div>
                <p className="font-mono text-2xl font-bold text-white tabular-nums pt-1">
                  {formatNum(pack.coins)} کوائن
                </p>
                <p className="text-xs text-[#c5dcd3]">Google Play Billing</p>
              </div>

              <button
                type="button"
                disabled={busyId === pack.id}
                onClick={() => handleGooglePlayOrder(pack.id)}
                className="w-full min-h-[46px] rounded-xl gold-btn text-sm font-bold font-mono tabular-nums disabled:opacity-50"
              >
                {busyId === pack.id
                  ? 'انتظار...'
                  : `PKR ₹${formatNum(pack.displayPricePkr)}`}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* VIP Monthly Levels */}
      {tab === 'vip' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {config.vipPlans.map((plan) => (
            <div
              key={plan.level}
              className={`pp-card-strong rounded-3xl p-6 flex flex-col justify-between gap-5 ${
                currentUser.vipLevel === plan.level ? 'ring-2 ring-[#f4d878]' : ''
              }`}
            >
              <div className="flex items-center gap-4">
                <div
                  className={`w-14 h-14 rounded-full frame-vip-${plan.level} bg-[#041d17] flex items-center justify-center shrink-0`}
                >
                  <Crown className="w-7 h-7 text-[#f4d878]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#f4d878]">{plan.label}</h3>
                  <p className="text-xs text-[#d1e3dc] mt-0.5">{plan.frameTitle}</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-[#d4af37]/20">
                <div>
                  <p className="font-mono text-lg font-bold text-white tabular-nums">
                    {formatCompactCoins(plan.priceCoins)} کوائن
                  </p>
                  <p className="text-[11px] text-[#b4ccc2]">ماہانہ ({plan.durationDays} دن)</p>
                </div>
                <button
                  type="button"
                  disabled={busyId === `vip-${plan.level}`}
                  onClick={() => handleBuyVip(plan.level)}
                  className="min-h-[44px] px-5 rounded-xl gold-btn text-xs font-bold disabled:opacity-50"
                >
                  {currentUser.vipLevel === plan.level ? 'تجدید کریں' : 'حاصل کریں'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Diamond Store — Coming Soon */}
      {tab === 'diamonds' && (
        <div className="pp-card-strong rounded-3xl p-10 text-center space-y-3">
          <div className="w-16 h-16 rounded-full border border-[#d4af37]/40 bg-[#041d17] flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7 text-[#d4af37]" />
          </div>
          <h3 className="text-xl font-bold text-[#f4d878] flex items-center justify-center gap-2">
            <Sparkles className="w-5 h-5" />
            <span>جلد آرہا ہے</span>
          </h3>
          <p className="text-sm text-[#cfe0d9] max-w-md mx-auto leading-relaxed">
            ڈائمنڈز صرف ایپ کے اندر خصوصی فریم اور انٹری خریدنے میں خرچ ہوں گے۔ یہ اسٹور جلد
            فعال کر دیا جائے گا۔
          </p>
        </div>
      )}
    </div>
  );
}
