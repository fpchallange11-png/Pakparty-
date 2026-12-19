import {
  Car,
  Castle,
  CircleDot,
  Crown,
  Flame,
  Flower2,
  Gem,
  Hammer,
  Heart,
  Sparkles,
  Trees,
  Utensils,
  Wand2,
  Zap,
} from 'lucide-react';
import { GiftConfig, OUTFIT_FRAMES, ROLE_LABELS, UserRole } from '../../shared/types';
import { ASSETS } from '../../lib/api';

interface AvatarFrameProps {
  name: string;
  hue: number;
  avatarUrl?: string | null;
  role: UserRole;
  vipLevel?: number;
  hasBff?: boolean;
  equippedFrameId?: string | null;
  speaking?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_MAP = {
  xs: 'w-7 h-7 text-[10px]',
  sm: 'w-10 h-10 text-xs',
  md: 'w-12 h-12 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

export function getFrameClass(
  role: UserRole,
  vipLevel = 0,
  equippedFrameId?: string | null,
): string {
  if (equippedFrameId) {
    const match = OUTFIT_FRAMES.find((f) => f.id === equippedFrameId);
    if (match) return match.cssClass;
  }
  if (role === 'manager') return 'frame-manager';
  if (role === 'super_admin') return 'frame-super_admin';
  if (role === 'admin') return 'frame-admin';
  if (vipLevel >= 4) return 'frame-vip-4';
  if (vipLevel === 3) return 'frame-vip-3';
  if (vipLevel === 2) return 'frame-vip-2';
  if (vipLevel === 1) return 'frame-vip-1';
  return 'frame-none';
}

export function LiveEqualizer({
  color = '#22c55e',
  size = 'sm',
}: {
  color?: string;
  size?: 'sm' | 'md';
}) {
  const h = size === 'sm' ? 'h-3' : 'h-5';
  const w = size === 'sm' ? 'w-[2px]' : 'w-[3px]';
  return (
    <span className={`inline-flex items-end gap-[2px] ${h}`} aria-hidden="true">
      <span className={`${w} h-2 rounded-full voice-bar-1 origin-bottom`} style={{ backgroundColor: color }} />
      <span className={`${w} h-full rounded-full voice-bar-2 origin-bottom`} style={{ backgroundColor: color }} />
      <span className={`${w} h-2.5 rounded-full voice-bar-3 origin-bottom`} style={{ backgroundColor: color }} />
    </span>
  );
}

export function AvatarFrame({
  name,
  hue,
  avatarUrl,
  role,
  vipLevel = 0,
  hasBff = false,
  equippedFrameId = null,
  speaking = false,
  size = 'md',
}: AvatarFrameProps) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'PP';

  const frameClass = getFrameClass(role, vipLevel, equippedFrameId);
  const bg = `radial-gradient(circle at 30% 25%, hsl(${hue} 46% 36%), hsl(${hue} 50% 18%))`;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0">
      {speaking && (
        <span
          aria-hidden="true"
          className="voice-wave-ring absolute inset-[-4px] rounded-full border-2 border-[#d4af37]/80 pointer-events-none"
        />
      )}

      <div
        className={`${SIZE_MAP[size]} ${frameClass} rounded-full flex items-center justify-center font-display font-semibold text-white select-none overflow-hidden`}
        style={{ background: bg }}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <span dir="auto">{initials}</span>
        )}
      </div>

      {hasBff && size !== 'xs' && (
        <span
          title="BFF Heart"
          className="absolute -bottom-1 -left-1 w-4.5 h-4.5 rounded-full bg-[#3a0d22] border border-[#f472b6] flex items-center justify-center"
        >
          <Heart className="w-2.5 h-2.5 fill-[#fb7185] text-[#fb7185]" />
        </span>
      )}

      {speaking && size !== 'xs' && (
        <span className="absolute -bottom-1 -right-1 flex items-end gap-[2px] h-4 px-1 rounded-full bg-[#05261f] border border-[#d4af37]/75">
          <LiveEqualizer color="#f4d878" size="sm" />
        </span>
      )}
    </div>
  );
}

export function RoleMetaText({
  role,
  vipLevel = 0,
}: {
  role: UserRole;
  vipLevel?: number;
}) {
  const parts = [ROLE_LABELS[role]];
  if (vipLevel > 0) parts.push(`VIP ${vipLevel}`);
  return <span className="text-xs text-[#d4af37] font-medium">{parts.join(' · ')}</span>;
}

export function GiftVisual({
  gift,
  size = 'md',
}: {
  gift: GiftConfig;
  size?: 'sm' | 'md' | 'lg';
}) {
  const box =
    size === 'sm' ? 'w-9 h-9 rounded-lg' : size === 'lg' ? 'w-14 h-14 rounded-2xl' : 'w-11 h-11 rounded-xl';
  const iconCls = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';

  if (gift.imageKey === 'crown' || gift.imageKey === 'car') {
    const src = gift.imageKey === 'crown' ? ASSETS.giftCrown : ASSETS.giftCar;
    return (
      <div className={`${box} overflow-hidden border border-[#d4af37]/50 bg-[#041d17] shrink-0`}>
        <img
          src={src}
          alt={gift.name}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      </div>
    );
  }

  let Icon = Sparkles;
  switch (gift.symbol) {
    case 'bubble':
      Icon = CircleDot;
      break;
    case 'bunny':
      Icon = Heart;
      break;
    case 'fireworks':
      Icon = Flame;
      break;
    case 'lightstick':
      Icon = Zap;
      break;
    case 'hammer':
      Icon = Hammer;
      break;
    case 'gun':
      Icon = Gem;
      break;
    case 'treasure':
      Icon = Crown;
      break;
    case 'fairytale':
      Icon = Wand2;
      break;
    case 'unicorn':
      Icon = Sparkles;
      break;
    case 'lily':
      Icon = Flower2;
      break;
    case 'neverland':
      Icon = Castle;
      break;
    case 'garden':
      Icon = Trees;
      break;
    case 'dinner':
      Icon = Utensils;
      break;
    case 'deer':
      Icon = Crown;
      break;
    case 'lambo':
      Icon = Car;
      break;
    case 'wedding':
      Icon = Heart;
      break;
  }

  return (
    <div
      className={`${box} border border-[#d4af37]/40 bg-gradient-to-br from-[#0c4235] to-[#041b16] shrink-0 flex items-center justify-center`}
    >
      <Icon className={iconCls} style={{ color: gift.accent }} />
    </div>
  );
}
