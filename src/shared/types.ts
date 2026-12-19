export type UserRole = 'manager' | 'super_admin' | 'admin' | 'user';

export const ROLE_RANK: Record<UserRole, number> = {
  manager: 40,
  super_admin: 30,
  admin: 20,
  user: 10,
};

export const ROLE_LABELS: Record<UserRole, string> = {
  manager: 'Manager',
  super_admin: 'Super Admin',
  admin: 'Admin',
  user: 'Member',
};

export const ROLE_LABELS_UR: Record<UserRole, string> = {
  manager: 'مینیجر',
  super_admin: 'سپر ایڈمن',
  admin: 'ایڈمن',
  user: 'ممبر',
};

export type ModerationAction = 'ban' | 'suspend' | 'restore';
export type SuspendDuration = '24h' | '3d' | '7d' | '30d';

export interface BanInfo {
  status: 'active' | 'suspended' | 'banned';
  reason: string;
  until: string | null;
  byUserId: string;
  updatedAt: string;
}

export interface GiftConfig {
  id: string;
  name: string;
  priceCoins: number;
  tier: 'classic' | 'luxury' | 'royal';
  symbol:
    | 'bubble'
    | 'bunny'
    | 'fireworks'
    | 'lightstick'
    | 'hammer'
    | 'gun'
    | 'treasure'
    | 'fairytale'
    | 'unicorn'
    | 'lily'
    | 'neverland'
    | 'garden'
    | 'dinner'
    | 'deer'
    | 'lambo'
    | 'wedding';
  accent: string;
  imageKey?: 'crown' | 'car';
}

export interface CoinPackageConfig {
  id: string;
  coins: number;
  bonusCoins: number;
  actualPricePkr: number;
  displayPricePkr: number;
  googlePlayProductId: string;
  active: boolean;
}

export interface VipPlanConfig {
  level: 1 | 2 | 3 | 4;
  label: string;
  priceCoins: number;
  durationDays: number;
  customRoomBgUnlocked: boolean;
  frameTitle: string;
  active: boolean;
}

export interface RoomBackgroundPreset {
  id: string;
  label: string;
  kind: 'stage' | 'gradient';
  css: string;
}

export interface OutfitFrameOption {
  id: string;
  label: string;
  description: string;
  kind: 'default' | 'vip' | 'bff' | 'staff';
  minVip?: number;
  requiresBff?: boolean;
  staffRoles?: UserRole[];
  cssClass: string;
}

export const OUTFIT_FRAMES: OutfitFrameOption[] = [
  {
    id: 'default',
    label: 'Emerald Ring',
    description: 'Classic PAK PARTY member frame',
    kind: 'default',
    cssClass: 'frame-none',
  },
  {
    id: 'vip-1',
    label: 'Gold VIP 1',
    description: 'Unlocked with active VIP 1+',
    kind: 'vip',
    minVip: 1,
    cssClass: 'frame-vip-1',
  },
  {
    id: 'vip-2',
    label: 'Radiant VIP 2',
    description: 'Unlocked with active VIP 2+',
    kind: 'vip',
    minVip: 2,
    cssClass: 'frame-vip-2',
  },
  {
    id: 'vip-3',
    label: 'Royal VIP 3',
    description: 'Unlocked with active VIP 3+',
    kind: 'vip',
    minVip: 3,
    cssClass: 'frame-vip-3',
  },
  {
    id: 'vip-4',
    label: 'Supreme VIP 4',
    description: 'Unlocked with active VIP 4',
    kind: 'vip',
    minVip: 4,
    cssClass: 'frame-vip-4',
  },
  {
    id: 'bff-heart',
    label: 'BFF Heart',
    description: 'Unlocked when you have a BFF partner',
    kind: 'bff',
    requiresBff: true,
    cssClass: 'frame-bff',
  },
  {
    id: 'staff-manager',
    label: 'Manager Crest',
    description: 'Non-purchasable Manager identity frame',
    kind: 'staff',
    staffRoles: ['manager'],
    cssClass: 'frame-manager',
  },
  {
    id: 'staff-super-admin',
    label: 'Super Admin Crest',
    description: 'Non-purchasable Super Admin identity frame',
    kind: 'staff',
    staffRoles: ['super_admin'],
    cssClass: 'frame-super_admin',
  },
  {
    id: 'staff-admin',
    label: 'Admin Crest',
    description: 'Non-purchasable Admin identity frame',
    kind: 'staff',
    staffRoles: ['admin'],
    cssClass: 'frame-admin',
  },
];

export interface OutfitEntryOption {
  id: string;
  label: string;
  minVip: number;
}

export const OUTFIT_ENTRIES: OutfitEntryOption[] = [
  { id: 'classic', label: 'Standard Join', minVip: 0 },
  { id: 'gold-spark', label: 'Golden Sparkle Entry', minVip: 1 },
  { id: 'emerald-flare', label: 'Emerald Royal Entry', minVip: 2 },
  { id: 'crown-parade', label: 'Supreme Crown Entry', minVip: 3 },
];

export interface AppConfig {
  bffCostCoins: number;
  diamondExchangeRatio: number;
  currencyNoteUr: string;
  comingSoonFeatures: {
    pkCompetition: true;
    diamondStore: true;
    ludoGame: true;
    cpSystem: true;
    phoneOtp: true;
    facebookAuth: true;
  };
  gifts: GiftConfig[];
  coinPackages: CoinPackageConfig[];
  vipPlans: VipPlanConfig[];
  roomBackgrounds: RoomBackgroundPreset[];
}

export interface PublicProfile {
  id: string;
  displayName: string;
  avatarHue: number;
  avatarUrl: string | null;
  bio: string;
  age: number | null;
  gender: string;
  height: string;
  weight: string;
  language: string;
  photos: string[];
  role: UserRole;
  vipLevel: number;
  vipExpiresAt: string | null;
  totalCoinsGifted: number;
  userLevel: number;
  equippedFrameId: string | null;
  equippedEntryEffect: string | null;
  bffUserId: string | null;
  bffName: string | null;
  bffHue: number | null;
  followersCount: number;
  followingCount: number;
  isFollowing?: boolean;
  currentRoomId: string | null;
  currentRoomTitle: string | null;
  moderation: BanInfo;
  createdAt: string;
}

export interface PrivateProfile extends PublicProfile {
  email: string;
  agreementAccepted: boolean;
  agreementAcceptedAt: string | null;
  profileCompleted: boolean;
  coins: number;
  diamonds: number;
}

export interface RoomSeat {
  seatIndex: number;
  userId: string | null;
  displayName: string | null;
  avatarHue: number | null;
  avatarUrl: string | null;
  role: UserRole | null;
  vipLevel: number;
  hasBff: boolean;
  equippedFrameId: string | null;
  diamonds: number;
  muted: boolean;
  locked: boolean;
  speaking: boolean;
}

export interface MicRequest {
  id: string;
  roomId: string;
  userId: string;
  displayName: string;
  avatarHue: number;
  avatarUrl: string | null;
  vipLevel: number;
  seatIndex: number | null;
  createdAt: string;
}

export interface RoomMessage {
  id: string;
  roomId: string;
  userId: string;
  displayName: string;
  role: UserRole;
  vipLevel: number;
  text: string;
  kind: 'chat' | 'system' | 'gift';
  createdAt: string;
}

export interface RoomMemberPreview {
  userId: string;
  displayName: string;
  avatarHue: number;
  avatarUrl: string | null;
  role: UserRole;
  vipLevel: number;
  hasBff: boolean;
  equippedFrameId: string | null;
}

export interface RoomSummary {
  id: string;
  title: string;
  hostId: string;
  hostName: string;
  hostHue: number;
  hostAvatarUrl: string | null;
  hostRole: UserRole;
  hostVipLevel: number;
  listenerCount: number;
  occupiedSeats: number;
  listenerPreviews: RoomMemberPreview[];
  backgroundId: string;
  customBgUrl: string | null;
  freeSeats: boolean;
  isOpen: boolean;
  totalDiamonds: number;
  hasSeatedAdmin: boolean;
  createdAt: string;
}

export interface RoomDetail extends RoomSummary {
  seats: RoomSeat[];
  members: RoomMemberPreview[];
  micRequests: MicRequest[];
  messages: RoomMessage[];
}

export interface GiftTransaction {
  id: string;
  giftId: string;
  giftName: string;
  quantity: number;
  totalCoins: number;
  totalDiamonds: number;
  senderId: string;
  senderName: string;
  recipientId: string;
  recipientName: string;
  roomId: string | null;
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  fromUserId: string;
  toUserId: string;
  text: string;
  imageUrl: string | null;
  createdAt: string;
  read: boolean;
}

export interface MessageThread {
  peer: PublicProfile;
  lastMessage: DirectMessage | null;
  unreadCount: number;
}

export interface OfficialAnnouncement {
  id: string;
  title: string;
  body: string;
  authorName: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetId: string | null;
  details: string;
  createdAt: string;
}

export function formatNum(n: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(n));
}

export function formatCompactCoins(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n % 1_000 === 0 ? 0 : 1)}K`;
  return String(n);
}

/**
 * User Level is computed strictly from total Coins gifted by the user.
 * Zero gifting = Level 1. Every tier requires more real gifting volume.
 */
export function computeUserLevel(totalCoinsGifted: number): number {
  const safe = Math.max(0, Math.floor(totalCoinsGifted || 0));
  return Math.min(100, Math.floor(Math.sqrt(safe / 1000)) + 1);
}

export function getLevelProgress(totalCoinsGifted: number): {
  level: number;
  currentFloor: number;
  nextThreshold: number;
  percent: number;
} {
  const level = computeUserLevel(totalCoinsGifted);
  const currentFloor = (level - 1) * (level - 1) * 1000;
  const nextThreshold = level * level * 1000;
  if (level >= 100) {
    return { level: 100, currentFloor, nextThreshold: currentFloor, percent: 100 };
  }
  const span = Math.max(1, nextThreshold - currentFloor);
  const percent = Math.min(100, Math.max(0, ((totalCoinsGifted - currentFloor) / span) * 100));
  return { level, currentFloor, nextThreshold, percent };
}

export function isStaff(role: UserRole): boolean {
  return role === 'manager' || role === 'super_admin' || role === 'admin';
}

export function canModerateTarget(
  actor: UserRole,
  target: UserRole,
  action: ModerationAction,
): boolean {
  if (actor === 'manager') return target !== 'manager';
  if (actor === 'super_admin') {
    return (target === 'admin' || target === 'user') && (action === 'suspend' || action === 'ban');
  }
  if (actor === 'admin') {
    return target === 'user' && action === 'suspend';
  }
  return false;
}

export function isValidCustomBgUrl(raw: string): boolean {
  if (!raw) return false;
  if (raw.startsWith('data:image/')) return raw.length < 1_500_000;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getUnlockedFrameIds(user: {
  role: UserRole;
  vipLevel: number;
  bffUserId: string | null;
}): string[] {
  const ids: string[] = ['default'];
  if (user.vipLevel >= 1) ids.push('vip-1');
  if (user.vipLevel >= 2) ids.push('vip-2');
  if (user.vipLevel >= 3) ids.push('vip-3');
  if (user.vipLevel >= 4) ids.push('vip-4');
  if (user.bffUserId) ids.push('bff-heart');
  if (user.role === 'manager') ids.push('staff-manager');
  if (user.role === 'super_admin') ids.push('staff-super-admin');
  if (user.role === 'admin') ids.push('staff-admin');
  return ids;
}
