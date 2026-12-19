import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  AppConfig,
  AuditLogEntry,
  BanInfo,
  canModerateTarget,
  computeUserLevel,
  DirectMessage,
  getUnlockedFrameIds,
  GiftTransaction,
  isValidCustomBgUrl,
  MessageThread,
  MicRequest,
  ModerationAction,
  OfficialAnnouncement,
  OUTFIT_ENTRIES,
  PrivateProfile,
  PublicProfile,
  ROLE_RANK,
  RoomDetail,
  RoomMemberPreview,
  RoomMessage,
  RoomSeat,
  RoomSummary,
  SuspendDuration,
  UserRole,
} from '../src/shared/types.ts';

interface StoredUser {
  id: string;
  email: string;
  passwordHash: string;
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
  profileCompleted: boolean;
  role: UserRole;
  vipLevel: number;
  vipExpiresAt: string | null;
  totalCoinsGifted: number;
  equippedFrameId: string | null;
  equippedEntryEffect: string | null;
  bffUserId: string | null;
  agreementAccepted: boolean;
  agreementAcceptedAt: string | null;
  coins: number;
  diamonds: number;
  moderation: BanInfo;
  createdAt: string;
}

interface StoredSession {
  tokenHash: string;
  userId: string;
  expiresAt: string;
}

interface StoredRoom {
  id: string;
  title: string;
  hostId: string;
  backgroundId: string;
  customBgUrl: string | null;
  freeSeats: boolean;
  isOpen: boolean;
  seats: Array<{
    seatIndex: number;
    userId: string | null;
    muted: boolean;
    locked: boolean;
    speaking: boolean;
  }>;
  members: string[];
  parkedHostId?: string | null;
  micRequests: MicRequest[];
  messages: RoomMessage[];
  totalDiamonds: number;
  createdAt: string;
}

interface StoredBillingOrder {
  id: string;
  userId: string;
  packageId: string;
  googlePlayProductId: string;
  coins: number;
  bonusCoins: number;
  actualPricePkr: number;
  status: 'pending_google_play_verification' | 'verified' | 'rejected';
  createdAt: string;
}

interface DatabaseState {
  version: number;
  nextUserSeq: number;
  nextRoomSeq: number;
  config: AppConfig;
  users: StoredUser[];
  sessions: StoredSession[];
  follows: Array<{ followerId: string; followingId: string; createdAt: string }>;
  rooms: StoredRoom[];
  gifts: GiftTransaction[];
  directMessages: DirectMessage[];
  officialAnnouncements: OfficialAnnouncement[];
  billingOrders: StoredBillingOrder[];
  auditLogs: AuditLogEntry[];
}

const DEFAULT_CONFIG: AppConfig = {
  bffCostCoins: 100_000,
  diamondExchangeRatio: 1,
  currencyNoteUr:
    'ڈائمنڈز صرف ایپ کے اندر فریم اور انٹری خریدنے میں استعمال ہوں گے۔ کوائن صرف گوگل پلے بلنگ سے دستیاب ہوں گے۔ کسی بھی کوائن یا ڈائمنڈ کی منتقلی، فروخت یا نقد تبدیلی کی اجازت نہیں۔',
  comingSoonFeatures: {
    pkCompetition: true,
    diamondStore: true,
    ludoGame: true,
    cpSystem: true,
    phoneOtp: true,
    facebookAuth: true,
  },
  gifts: [
    { id: 'bubble', name: 'Bubble', priceCoins: 100, tier: 'classic', symbol: 'bubble', accent: '#67e8f9' },
    { id: 'dream-bunny', name: 'Dream Bunny', priceCoins: 350, tier: 'classic', symbol: 'bunny', accent: '#f9a8d4' },
    { id: 'fireworks', name: 'Fireworks', priceCoins: 1_000, tier: 'classic', symbol: 'fireworks', accent: '#fde047' },
    { id: 'lightstick', name: 'Lightstick', priceCoins: 5_000, tier: 'classic', symbol: 'lightstick', accent: '#a7f3d0' },
    { id: 'love-hammer', name: 'Love-hammer', priceCoins: 5_000, tier: 'classic', symbol: 'hammer', accent: '#fb7185' },
    { id: 'diamond-gun', name: 'Diamond gun', priceCoins: 10_000, tier: 'luxury', symbol: 'gun', accent: '#38bdf8' },
    { id: 'treasures', name: 'Treasures', priceCoins: 60_000, tier: 'luxury', symbol: 'treasure', accent: '#f3d372' },
    { id: 'fairytale-love', name: 'Fairytale Love', priceCoins: 80_000, tier: 'luxury', symbol: 'fairytale', accent: '#f472b6' },
    { id: 'new-unicorn', name: 'New Unicorn', priceCoins: 100_000, tier: 'luxury', symbol: 'unicorn', accent: '#c084fc' },
    { id: 'lily-bouquet', name: 'Lily Bouquet', priceCoins: 150_000, tier: 'luxury', symbol: 'lily', accent: '#6ee7b7' },
    { id: 'neverland', name: 'Neverland', priceCoins: 200_000, tier: 'royal', symbol: 'neverland', accent: '#d4af37' },
    { id: 'garden', name: 'Garden', priceCoins: 200_000, tier: 'royal', symbol: 'garden', accent: '#4ade80' },
    { id: 'dinner', name: 'Dinner', priceCoins: 300_000, tier: 'royal', symbol: 'dinner', accent: '#fcd34d' },
    { id: 'love-deer', name: 'Love Deer', priceCoins: 390_000, tier: 'royal', symbol: 'deer', accent: '#f5d061', imageKey: 'crown' },
    { id: 'lamborghini', name: 'Lamborghini', priceCoins: 900_000, tier: 'royal', symbol: 'lambo', accent: '#e5b949', imageKey: 'car' },
    { id: 'wedding', name: 'Wedding', priceCoins: 1_500_000, tier: 'royal', symbol: 'wedding', accent: '#fff0b8', imageKey: 'crown' },
  ],
  coinPackages: [
    { id: 'pack-100k', coins: 100_000, bonusCoins: 0, actualPricePkr: 200, displayPricePkr: 199, googlePlayProductId: 'pakparty_coins_100k', active: true },
    { id: 'pack-200k', coins: 200_000, bonusCoins: 0, actualPricePkr: 400, displayPricePkr: 399, googlePlayProductId: 'pakparty_coins_200k', active: true },
    { id: 'pack-300k', coins: 300_000, bonusCoins: 0, actualPricePkr: 600, displayPricePkr: 599, googlePlayProductId: 'pakparty_coins_300k', active: true },
    { id: 'pack-500k', coins: 500_000, bonusCoins: 10_000, actualPricePkr: 1_000, displayPricePkr: 999, googlePlayProductId: 'pakparty_coins_500k', active: true },
    { id: 'pack-1m', coins: 1_000_000, bonusCoins: 20_000, actualPricePkr: 2_000, displayPricePkr: 1_999, googlePlayProductId: 'pakparty_coins_1m', active: true },
    { id: 'pack-2m', coins: 2_000_000, bonusCoins: 40_000, actualPricePkr: 4_000, displayPricePkr: 3_999, googlePlayProductId: 'pakparty_coins_2m', active: true },
  ],
  vipPlans: [
    { level: 1, label: 'VIP 1', priceCoins: 3_000_000, durationDays: 30, customRoomBgUnlocked: true, frameTitle: 'Gold VIP 1 Frame + Custom Room Background', active: true },
    { level: 2, label: 'VIP 2', priceCoins: 6_000_000, durationDays: 30, customRoomBgUnlocked: true, frameTitle: 'Radiant Gold VIP 2 Frame + Custom Room Background', active: true },
    { level: 3, label: 'VIP 3', priceCoins: 9_000_000, durationDays: 30, customRoomBgUnlocked: true, frameTitle: 'Royal Gold VIP 3 Frame + Custom Room Background', active: true },
    { level: 4, label: 'VIP 4', priceCoins: 12_000_000, durationDays: 30, customRoomBgUnlocked: true, frameTitle: 'Supreme Gold VIP 4 Frame + Custom Room Background', active: true },
  ],
  roomBackgrounds: [
    { id: 'royal-stage', label: 'Royal Stage', kind: 'stage', css: 'linear-gradient(180deg, rgba(5,38,31,0.58), rgba(3,24,19,0.92))' },
    { id: 'emerald-velvet', label: 'Emerald Velvet', kind: 'gradient', css: 'radial-gradient(circle at 50% 20%, #0e6f56 0%, #05261f 58%, #02120e 100%)' },
    { id: 'golden-night', label: 'Golden Night', kind: 'gradient', css: 'radial-gradient(circle at 50% 0%, rgba(212,175,55,0.44) 0%, #073026 50%, #031712 100%)' },
    { id: 'jade-palace', label: 'Jade Palace', kind: 'gradient', css: 'linear-gradient(135deg, #074435 0%, #0c5c47 45%, #041d17 100%)' },
    { id: 'lahore-dusk', label: 'Lahore Dusk', kind: 'gradient', css: 'radial-gradient(circle at 80% 15%, rgba(230,178,76,0.36) 0%, #08342a 55%, #031611 100%)' },
    { id: 'obsidian-gold', label: 'Obsidian Gold', kind: 'gradient', css: 'radial-gradient(circle at 20% 80%, rgba(212,175,55,0.24) 0%, #04211a 50%, #020e0b 100%)' },
  ],
};

const DEFAULT_OFFICIAL: OfficialAnnouncement[] = [
  {
    id: 'off-welcome',
    title: 'Welcome to PAK PARTY Official',
    body: 'Enjoy live 8-seat voice rooms, gifting, and chill hangouts. Coins are only available via official Google Play Billing; Diamonds stay in-app. Never share personal information or conduct private transfers.',
    authorName: 'PAK PARTY Team',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'off-pk-soon',
    title: 'Weekly Ranking Party PK — Coming Soon',
    body: 'Our friendly Weekly Ranking Party PK event and Diamond Store are launching soon. Stay tuned right here in Official Messages!',
    authorName: 'PAK PARTY Team',
    createdAt: new Date().toISOString(),
  },
];

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'pakparty-rtl-store.json');

function emptyDb(): DatabaseState {
  return {
    version: 3,
    nextUserSeq: 100001,
    nextRoomSeq: 101,
    config: DEFAULT_CONFIG,
    users: [],
    sessions: [],
    follows: [],
    rooms: [],
    gifts: [],
    directMessages: [],
    officialAnnouncements: DEFAULT_OFFICIAL,
    billingOrders: [],
    auditLogs: [],
  };
}

export class AppError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

function makeEmptySeats(): StoredRoom['seats'] {
  return Array.from({ length: 8 }, (_, idx) => ({
    seatIndex: idx,
    userId: null,
    muted: false,
    locked: false,
    speaking: false,
  }));
}

function normalizeUser(u: Partial<StoredUser> & Pick<StoredUser, 'id' | 'email' | 'passwordHash' | 'displayName'>): StoredUser {
  const nowIso = new Date().toISOString();
  return {
    avatarHue: 160,
    avatarUrl: null,
    bio: 'PAK PARTY Member',
    age: null,
    gender: '',
    height: '',
    weight: '',
    language: 'English',
    profileCompleted: false,
    role: 'user',
    vipLevel: 0,
    vipExpiresAt: null,
    equippedFrameId: null,
    equippedEntryEffect: null,
    bffUserId: null,
    agreementAccepted: true,
    agreementAcceptedAt: nowIso,
    coins: 0,
    diamonds: 0,
    moderation: {
      status: 'active',
      reason: '',
      until: null,
      byUserId: '',
      updatedAt: nowIso,
    },
    createdAt: nowIso,
    ...u,
    photos: Array.isArray(u.photos) ? u.photos : [],
    totalCoinsGifted: typeof u.totalCoinsGifted === 'number' ? u.totalCoinsGifted : 0,
  };
}

export class PakPartyStore {
  private db: DatabaseState;
  private mutex: Promise<void> = Promise.resolve();

  constructor() {
    this.db = this.load();
  }

  private load(): DatabaseState {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      if (!fs.existsSync(DB_FILE)) {
        const fresh = emptyDb();
        this.writeSync(fresh);
        return fresh;
      }
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Partial<DatabaseState>;
      const base = emptyDb();
      const users = Array.isArray(parsed.users) ? parsed.users.map((u) => normalizeUser(u)) : [];
      const officialAnnouncements =
        Array.isArray(parsed.officialAnnouncements) && parsed.officialAnnouncements.length > 0
          ? parsed.officialAnnouncements
          : DEFAULT_OFFICIAL;
      return {
        ...base,
        ...parsed,
        config: DEFAULT_CONFIG,
        users,
        directMessages: Array.isArray(parsed.directMessages) ? parsed.directMessages : [],
        officialAnnouncements,
      };
    } catch {
      const fresh = emptyDb();
      this.writeSync(fresh);
      return fresh;
    }
  }

  private writeSync(data: DatabaseState) {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmp, DB_FILE);
  }

  private save() {
    this.writeSync(this.db);
  }

  public async withTransaction<T>(fn: () => T | Promise<T>): Promise<T> {
    let release!: () => void;
    const prev = this.mutex;
    this.mutex = new Promise<void>((res) => {
      release = res;
    });
    await prev;
    try {
      const out = await fn();
      this.save();
      return out;
    } finally {
      release();
    }
  }

  public getConfig(): AppConfig {
    return this.db.config;
  }

  public hasManager(): boolean {
    return this.db.users.some((u) => u.role === 'manager');
  }

  private addAudit(actor: StoredUser, action: string, details: string, targetId: string | null = null) {
    this.db.auditLogs.unshift({
      id: `aud-${crypto.randomUUID()}`,
      actorId: actor.id,
      actorName: actor.displayName,
      actorRole: actor.role,
      action,
      targetId,
      details,
      createdAt: new Date().toISOString(),
    });
    if (this.db.auditLogs.length > 500) this.db.auditLogs = this.db.auditLogs.slice(0, 500);
  }

  private effectiveVipLevel(u: StoredUser): number {
    if (!u.vipLevel || !u.vipExpiresAt) return 0;
    if (new Date(u.vipExpiresAt).getTime() <= Date.now()) return 0;
    return u.vipLevel;
  }

  private findLiveRoomForUser(userId: string): { id: string; title: string } | null {
    for (const r of this.db.rooms) {
      if (!r.isOpen) continue;
      if (r.seats.some((s) => s.userId === userId) || r.members.includes(userId)) {
        return { id: r.id, title: r.title };
      }
    }
    return null;
  }

  private roomHasSeatedAdmin(room: StoredRoom): boolean {
    return room.seats.some((s) => {
      if (!s.userId || s.userId === room.hostId) return false;
      const seatedUser = this.getUserById(s.userId);
      if (!seatedUser) return false;
      return seatedUser.role === 'admin' || seatedUser.role === 'super_admin';
    });
  }

  public isBlockedModeration(u: StoredUser): boolean {
    if (u.moderation.status === 'active') return false;
    if (u.moderation.status === 'banned') return true;
    if (u.moderation.status === 'suspended') {
      if (!u.moderation.until) return true;
      return new Date(u.moderation.until).getTime() > Date.now();
    }
    return false;
  }

  public assertNotBlocked(u: StoredUser) {
    if (u.moderation.status === 'suspended' && u.moderation.until && new Date(u.moderation.until).getTime() <= Date.now()) {
      u.moderation = {
        status: 'active',
        reason: '',
        until: null,
        byUserId: u.moderation.byUserId,
        updatedAt: new Date().toISOString(),
      };
      return;
    }
    if (this.isBlockedModeration(u)) {
      const msg =
        u.moderation.status === 'banned'
          ? `Your account has been permanently banned. Reason: ${u.moderation.reason}`
          : `Your account is suspended until ${u.moderation.until ? new Date(u.moderation.until).toLocaleString() : 'further notice'}. Reason: ${u.moderation.reason}`;
      throw new AppError(msg, 403);
    }
  }

  public toPublicProfile(u: StoredUser, viewerId?: string): PublicProfile {
    const bff = u.bffUserId ? this.db.users.find((x) => x.id === u.bffUserId) ?? null : null;
    const vipLevel = this.effectiveVipLevel(u);
    const live = this.findLiveRoomForUser(u.id);
    const unlocked = getUnlockedFrameIds({ role: u.role, vipLevel, bffUserId: u.bffUserId });
    const equippedFrameId =
      u.equippedFrameId && unlocked.includes(u.equippedFrameId) ? u.equippedFrameId : null;
    return {
      id: u.id,
      displayName: u.displayName,
      avatarHue: u.avatarHue,
      avatarUrl: u.avatarUrl || u.photos[0] || null,
      bio: u.bio,
      age: u.age,
      gender: u.gender,
      height: u.height,
      weight: u.weight,
      language: u.language,
      photos: u.photos,
      role: u.role,
      vipLevel,
      vipExpiresAt: vipLevel > 0 ? u.vipExpiresAt : null,
      totalCoinsGifted: u.totalCoinsGifted,
      userLevel: computeUserLevel(u.totalCoinsGifted),
      equippedFrameId,
      equippedEntryEffect: u.equippedEntryEffect,
      bffUserId: bff ? bff.id : null,
      bffName: bff ? bff.displayName : null,
      bffHue: bff ? bff.avatarHue : null,
      followersCount: this.db.follows.filter((f) => f.followingId === u.id).length,
      followingCount: this.db.follows.filter((f) => f.followerId === u.id).length,
      isFollowing: viewerId
        ? this.db.follows.some((f) => f.followerId === viewerId && f.followingId === u.id)
        : false,
      currentRoomId: live?.id ?? null,
      currentRoomTitle: live?.title ?? null,
      moderation: u.moderation,
      createdAt: u.createdAt,
    };
  }

  public toPrivateProfile(u: StoredUser): PrivateProfile {
    return {
      ...this.toPublicProfile(u),
      email: u.email,
      agreementAccepted: u.agreementAccepted,
      agreementAcceptedAt: u.agreementAcceptedAt,
      profileCompleted: u.profileCompleted,
      coins: u.coins,
      diamonds: u.diamonds,
    };
  }

  private createSession(userId: string): string {
    const raw = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    this.db.sessions = this.db.sessions.filter((s) => new Date(s.expiresAt).getTime() > now);
    this.db.sessions.push({
      tokenHash: hashToken(raw),
      userId,
      expiresAt: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
    });
    return raw;
  }

  public getUserByToken(raw: string | null | undefined): StoredUser | null {
    if (!raw) return null;
    const h = hashToken(raw);
    const session = this.db.sessions.find((s) => s.tokenHash === h);
    if (!session || new Date(session.expiresAt).getTime() <= Date.now()) return null;
    const user = this.db.users.find((u) => u.id === session.userId);
    if (!user) return null;
    this.assertNotBlocked(user);
    return user;
  }

  public getUserById(id: string): StoredUser | null {
    const cleaned = id.trim().toLowerCase();
    if (!cleaned) return null;
    const direct = this.db.users.find((u) => u.id.toLowerCase() === cleaned);
    if (direct) return direct;
    // Also match numeric-only input like "100002" -> "pp-100002"
    if (/^\d+$/.test(cleaned)) {
      return this.db.users.find((u) => u.id.toLowerCase() === `pp-${cleaned}`) ?? null;
    }
    return null;
  }

  public async register(input: {
    email: string;
    password: string;
    displayName: string;
    agreementAccepted: boolean;
    claimManager?: boolean;
  }): Promise<{ token: string; user: PrivateProfile }> {
    return this.withTransaction(() => {
      if (!input.agreementAccepted) {
        throw new AppError('Please accept the User Agreement and Privacy Policy first.', 400);
      }
      const email = input.email.trim().toLowerCase();
      if (this.db.users.some((u) => u.email === email)) {
        throw new AppError('An account with this Gmail/email already exists.', 409);
      }
      const managerExists = this.hasManager();
      if (input.claimManager && managerExists) {
        throw new AppError('A Manager account has already been initialized.', 403);
      }
      const role: UserRole = input.claimManager && !managerExists ? 'manager' : 'user';
      const id = `PP-${this.db.nextUserSeq++}`;
      const nowIso = new Date().toISOString();

      // STRICT RULE: Zero free coins, zero free VIP, zero free frames even for Manager / Super Admin!
      const user = normalizeUser({
        id,
        email,
        passwordHash: hashPassword(input.password),
        displayName: input.displayName.trim(),
        avatarHue: role === 'manager' ? 275 : (this.db.nextUserSeq * 53) % 360,
        avatarUrl: null,
        bio: 'New on PAK PARTY',
        role,
        vipLevel: 0,
        vipExpiresAt: null,
        bffUserId: null,
        profileCompleted: false,
        agreementAccepted: true,
        agreementAcceptedAt: nowIso,
        coins: 0,
        diamonds: 0,
        createdAt: nowIso,
      });
      this.db.users.push(user);
      if (role === 'manager') {
        this.addAudit(user, 'manager_initialized', `Manager account ${user.id} initialized.`, user.id);
      }
      const token = this.createSession(user.id);
      return { token, user: this.toPrivateProfile(user) };
    });
  }

  public async login(input: {
    identifier: string;
    password: string;
    agreementAccepted: boolean;
  }): Promise<{ token: string; user: PrivateProfile }> {
    return this.withTransaction(() => {
      if (!input.agreementAccepted) {
        throw new AppError('Please accept the User Agreement and Privacy Policy first.', 400);
      }
      const ident = input.identifier.trim().toLowerCase();
      const user = this.db.users.find((u) => u.email === ident || u.id.toLowerCase() === ident);
      if (!user || !verifyPassword(input.password, user.passwordHash)) {
        throw new AppError('Invalid Gmail/ID or password.', 401);
      }
      this.assertNotBlocked(user);
      if (!user.agreementAccepted) {
        user.agreementAccepted = true;
        user.agreementAcceptedAt = new Date().toISOString();
      }
      const token = this.createSession(user.id);
      return { token, user: this.toPrivateProfile(user) };
    });
  }

  public async logout(raw: string) {
    return this.withTransaction(() => {
      const h = hashToken(raw);
      this.db.sessions = this.db.sessions.filter((s) => s.tokenHash !== h);
    });
  }

  public async updateProfile(
    userId: string,
    patch: {
      displayName?: string;
      bio?: string;
      avatarHue?: number;
      age?: number | null;
      gender?: string;
      height?: string;
      weight?: string;
      language?: string;
      photos?: string[];
      profileCompleted?: boolean;
      equippedFrameId?: string | null;
      equippedEntryEffect?: string | null;
    },
  ): Promise<PrivateProfile> {
    return this.withTransaction(() => {
      const u = this.getUserById(userId);
      if (!u) throw new AppError('User not found.', 404);
      if (patch.displayName !== undefined) u.displayName = patch.displayName.trim();
      if (patch.bio !== undefined) u.bio = patch.bio.trim().slice(0, 200);
      if (patch.avatarHue !== undefined) u.avatarHue = patch.avatarHue % 360;
      if (patch.age !== undefined) {
        u.age = patch.age === null ? null : Math.max(13, Math.min(99, Math.round(patch.age)));
      }
      if (patch.gender !== undefined) u.gender = patch.gender.trim().slice(0, 24);
      if (patch.height !== undefined) u.height = patch.height.trim().slice(0, 24);
      if (patch.weight !== undefined) u.weight = patch.weight.trim().slice(0, 24);
      if (patch.language !== undefined) u.language = patch.language.trim().slice(0, 32);
      if (patch.photos !== undefined) {
        const cleanPhotos: string[] = [];
        for (const p of patch.photos.slice(0, 6)) {
          if (typeof p === 'string' && p.trim() && isValidCustomBgUrl(p.trim())) {
            cleanPhotos.push(p.trim());
          }
        }
        u.photos = cleanPhotos;
        u.avatarUrl = cleanPhotos[0] ?? null;
      }
      if (patch.profileCompleted !== undefined) {
        u.profileCompleted = patch.profileCompleted;
      }
      if (patch.equippedFrameId !== undefined) {
        if (patch.equippedFrameId === null || patch.equippedFrameId === 'default') {
          u.equippedFrameId = null;
        } else {
          const unlocked = getUnlockedFrameIds({
            role: u.role,
            vipLevel: this.effectiveVipLevel(u),
            bffUserId: u.bffUserId,
          });
          if (!unlocked.includes(patch.equippedFrameId)) {
            throw new AppError('You do not own this frame yet.', 403);
          }
          u.equippedFrameId = patch.equippedFrameId;
        }
      }
      if (patch.equippedEntryEffect !== undefined) {
        if (patch.equippedEntryEffect === null || patch.equippedEntryEffect === 'classic') {
          u.equippedEntryEffect = null;
        } else {
          const opt = OUTFIT_ENTRIES.find((e) => e.id === patch.equippedEntryEffect);
          if (!opt) throw new AppError('Entry effect not found.', 404);
          if (this.effectiveVipLevel(u) < opt.minVip) {
            throw new AppError(`Requires VIP ${opt.minVip} to equip this entry effect.`, 403);
          }
          u.equippedEntryEffect = opt.id;
        }
      }
      return this.toPrivateProfile(u);
    });
  }

  public async toggleFollow(actorId: string, targetId: string) {
    return this.withTransaction(() => {
      if (actorId === targetId) throw new AppError('You cannot follow yourself.');
      const target = this.getUserById(targetId);
      if (!target) throw new AppError('User not found.', 404);
      const idx = this.db.follows.findIndex(
        (f) => f.followerId === actorId && f.followingId === target.id,
      );
      if (idx >= 0) {
        this.db.follows.splice(idx, 1);
        return { following: false };
      }
      this.db.follows.push({
        followerId: actorId,
        followingId: target.id,
        createdAt: new Date().toISOString(),
      });
      return { following: true };
    });
  }

  public listUsersPublic(viewerId?: string): PublicProfile[] {
    return this.db.users.map((u) => this.toPublicProfile(u, viewerId));
  }

  // ======================
  // DIRECT MESSAGES & OFFICIAL ANNOUNCEMENTS
  // ======================
  public listMessageThreads(userId: string): MessageThread[] {
    const peerIds = new Set<string>();
    for (const dm of this.db.directMessages) {
      if (dm.fromUserId === userId) peerIds.add(dm.toUserId);
      if (dm.toUserId === userId) peerIds.add(dm.fromUserId);
    }
    const threads: MessageThread[] = [];
    for (const peerId of peerIds) {
      const peer = this.getUserById(peerId);
      if (!peer) continue;
      const conv = this.db.directMessages.filter(
        (m) =>
          (m.fromUserId === userId && m.toUserId === peerId) ||
          (m.fromUserId === peerId && m.toUserId === userId),
      );
      const lastMessage = conv.length > 0 ? conv[conv.length - 1] : null;
      const unreadCount = conv.filter((m) => m.toUserId === userId && !m.read).length;
      threads.push({
        peer: this.toPublicProfile(peer, userId),
        lastMessage,
        unreadCount,
      });
    }
    threads.sort((a, b) => {
      const ta = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
      const tb = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
      return tb - ta;
    });
    return threads;
  }

  public async getConversation(userId: string, peerId: string): Promise<{ peer: PublicProfile; messages: DirectMessage[] }> {
    return this.withTransaction(() => {
      const peer = this.getUserById(peerId);
      if (!peer) throw new AppError('User not found.', 404);
      let changed = false;
      const messages = this.db.directMessages.filter(
        (m) =>
          (m.fromUserId === userId && m.toUserId === peer.id) ||
          (m.fromUserId === peer.id && m.toUserId === userId),
      );
      for (const m of messages) {
        if (m.toUserId === userId && !m.read) {
          m.read = true;
          changed = true;
        }
      }
      if (!changed) {
        // save() still runs safely via mutex
      }
      return { peer: this.toPublicProfile(peer, userId), messages: messages.slice(-100) };
    });
  }

  public async sendDirectMessage(
    fromUserId: string,
    toUserId: string,
    input: { text?: string; imageUrl?: string | null },
  ): Promise<DirectMessage> {
    return this.withTransaction(() => {
      const sender = this.getUserById(fromUserId);
      const recipient = this.getUserById(toUserId);
      if (!sender || !recipient) throw new AppError('User not found.', 404);
      if (sender.id === recipient.id) throw new AppError('Cannot message yourself.', 400);

      const text = (input.text ?? '').trim().slice(0, 600);
      let imageUrl: string | null = null;
      if (input.imageUrl && input.imageUrl.trim()) {
        if (!isValidCustomBgUrl(input.imageUrl.trim())) {
          throw new AppError('Invalid image URL or file.', 400);
        }
        imageUrl = input.imageUrl.trim();
      }
      if (!text && !imageUrl) {
        throw new AppError('Write a message or attach an image.', 400);
      }
      const msg: DirectMessage = {
        id: `dm-${crypto.randomUUID()}`,
        fromUserId: sender.id,
        toUserId: recipient.id,
        text,
        imageUrl,
        createdAt: new Date().toISOString(),
        read: false,
      };
      this.db.directMessages.push(msg);
      if (this.db.directMessages.length > 2000) {
        this.db.directMessages = this.db.directMessages.slice(-2000);
      }
      return msg;
    });
  }

  public listOfficialAnnouncements(): OfficialAnnouncement[] {
    return this.db.officialAnnouncements;
  }

  public async addOfficialAnnouncement(
    actorId: string,
    title: string,
    body: string,
  ): Promise<OfficialAnnouncement> {
    return this.withTransaction(() => {
      const actor = this.getUserById(actorId);
      if (!actor || ROLE_RANK[actor.role] < ROLE_RANK.super_admin) {
        throw new AppError('Only Super Admin or Manager can post Official Messages.', 403);
      }
      const item: OfficialAnnouncement = {
        id: `off-${crypto.randomUUID()}`,
        title: title.trim().slice(0, 100),
        body: body.trim().slice(0, 500),
        authorName: actor.displayName,
        createdAt: new Date().toISOString(),
      };
      this.db.officialAnnouncements.unshift(item);
      this.addAudit(actor, 'official_announcement', `Posted official message: ${item.title}`);
      return item;
    });
  }

  // ======================
  // ROOMS & 8 MIC SEATS
  // ======================
  public listRooms(opts?: { tab?: string; q?: string; viewerId?: string }): RoomSummary[] {
    let list = this.db.rooms.filter((r) => r.isOpen);
    const tab = opts?.tab?.toLowerCase();
    const q = opts?.q?.trim().toLowerCase();
    if (tab === 'follow' && opts?.viewerId) {
      const followedIds = new Set(
        this.db.follows.filter((f) => f.followerId === opts.viewerId).map((f) => f.followingId),
      );
      list = list.filter((r) => followedIds.has(r.hostId));
    }
    if (q) {
      list = list.filter((r) => {
        const host = this.getUserById(r.hostId);
        return (
          r.title.toLowerCase().includes(q) ||
          r.id.toLowerCase().includes(q) ||
          (host?.displayName.toLowerCase().includes(q) ?? false)
        );
      });
    }
    const summaries = list.map((r) => this.toRoomSummary(r));
    if (tab === 'hot') {
      summaries.sort((a, b) => b.listenerCount - a.listenerCount || b.totalDiamonds - a.totalDiamonds);
    } else if (tab === 'new') {
      summaries.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return summaries;
  }

  private toMemberPreview(u: StoredUser): RoomMemberPreview {
    const vipLevel = this.effectiveVipLevel(u);
    const unlocked = getUnlockedFrameIds({ role: u.role, vipLevel, bffUserId: u.bffUserId });
    return {
      userId: u.id,
      displayName: u.displayName,
      avatarHue: u.avatarHue,
      avatarUrl: u.avatarUrl || u.photos[0] || null,
      role: u.role,
      vipLevel,
      hasBff: Boolean(u.bffUserId),
      equippedFrameId:
        u.equippedFrameId && unlocked.includes(u.equippedFrameId) ? u.equippedFrameId : null,
    };
  }

  private toRoomSummary(r: StoredRoom): RoomSummary {
    const host = this.getUserById(r.hostId);
    const previews = r.members
      .map((id) => this.getUserById(id))
      .filter((u): u is StoredUser => Boolean(u))
      .slice(0, 5)
      .map((u) => this.toMemberPreview(u));
    return {
      id: r.id,
      title: r.title,
      hostId: r.hostId,
      hostName: host?.displayName ?? r.hostId,
      hostHue: host?.avatarHue ?? 160,
      hostAvatarUrl: host ? host.avatarUrl || host.photos[0] || null : null,
      hostRole: host?.role ?? 'user',
      hostVipLevel: host ? this.effectiveVipLevel(host) : 0,
      listenerCount: r.members.length,
      occupiedSeats: r.seats.filter((s) => s.userId !== null).length,
      listenerPreviews: previews,
      backgroundId: r.backgroundId,
      customBgUrl: r.customBgUrl,
      freeSeats: r.freeSeats,
      isOpen: r.isOpen,
      totalDiamonds: r.totalDiamonds,
      hasSeatedAdmin: this.roomHasSeatedAdmin(r),
      createdAt: r.createdAt,
    };
  }

  public getRoomDetail(roomId: string): RoomDetail {
    const r = this.db.rooms.find((x) => x.id === roomId);
    if (!r) throw new AppError('Room not found.', 404);
    const seats: RoomSeat[] = r.seats.map((s) => {
      const u = s.userId ? this.getUserById(s.userId) : null;
      const vipLevel = u ? this.effectiveVipLevel(u) : 0;
      const unlocked = u ? getUnlockedFrameIds({ role: u.role, vipLevel, bffUserId: u.bffUserId }) : [];
      return {
        seatIndex: s.seatIndex,
        userId: u ? u.id : null,
        displayName: u ? u.displayName : null,
        avatarHue: u ? u.avatarHue : null,
        avatarUrl: u ? u.avatarUrl || u.photos[0] || null : null,
        role: u ? u.role : null,
        vipLevel,
        hasBff: Boolean(u?.bffUserId),
        equippedFrameId:
          u && u.equippedFrameId && unlocked.includes(u.equippedFrameId) ? u.equippedFrameId : null,
        diamonds: u ? u.diamonds : 0,
        muted: s.muted,
        locked: s.locked,
        speaking: s.speaking && !s.muted,
      };
    });
    const members = r.members
      .map((id) => this.getUserById(id))
      .filter((u): u is StoredUser => Boolean(u))
      .map((u) => this.toMemberPreview(u));
    return {
      ...this.toRoomSummary(r),
      seats,
      members,
      micRequests: r.micRequests,
      messages: r.messages.slice(-100),
    };
  }

  private isRoomMod(room: StoredRoom, user: StoredUser): boolean {
    if (room.hostId === user.id) return true;
    return ROLE_RANK[user.role] >= ROLE_RANK.admin;
  }

  public async createRoom(
    hostId: string,
    input: { title: string; freeSeats: boolean; backgroundId: string; customBgUrl?: string | null },
  ): Promise<RoomDetail> {
    return this.withTransaction(() => {
      const host = this.getUserById(hostId);
      if (!host) throw new AppError('User not found.', 404);
      const id = `RM-${this.db.nextRoomSeq++}`;
      const validBg = this.db.config.roomBackgrounds.some((b) => b.id === input.backgroundId)
        ? input.backgroundId
        : this.db.config.roomBackgrounds[0].id;
      let customBgUrl: string | null = null;
      if (input.customBgUrl && input.customBgUrl.trim()) {
        if (this.effectiveVipLevel(host) < 1) {
          throw new AppError('VIP 1 or higher is required for a custom room background.', 403);
        }
        if (!isValidCustomBgUrl(input.customBgUrl.trim())) {
          throw new AppError('Please provide a valid image URL or file.', 400);
        }
        customBgUrl = input.customBgUrl.trim();
      }

      const seats = makeEmptySeats();
      seats[0].userId = host.id;
      seats[0].speaking = true;
      const room: StoredRoom = {
        id,
        title: input.title.trim(),
        hostId: host.id,
        backgroundId: validBg,
        customBgUrl,
        freeSeats: input.freeSeats,
        isOpen: true,
        seats,
        members: [host.id],
        parkedHostId: null,
        micRequests: [],
        messages: [
          {
            id: `msg-${crypto.randomUUID()}`,
            roomId: id,
            userId: host.id,
            displayName: host.displayName,
            role: host.role,
            vipLevel: this.effectiveVipLevel(host),
            text: `${host.displayName} started the live voice room.`,
            kind: 'system',
            createdAt: new Date().toISOString(),
          },
        ],
        totalDiamonds: 0,
        createdAt: new Date().toISOString(),
      };
      this.db.rooms.unshift(room);
      return this.getRoomDetail(id);
    });
  }

  public async joinRoomMember(roomId: string, userId: string): Promise<RoomDetail> {
    return this.withTransaction(() => {
      const r = this.db.rooms.find((x) => x.id === roomId && x.isOpen);
      if (!r) throw new AppError('This room is closed or unavailable.', 404);
      const u = this.getUserById(userId);
      const isNew = !r.members.includes(userId);
      if (isNew) {
        r.members.push(userId);
        if (u) {
          r.messages.push({
            id: `msg-${crypto.randomUUID()}`,
            roomId: r.id,
            userId: u.id,
            displayName: u.displayName,
            role: u.role,
            vipLevel: this.effectiveVipLevel(u),
            text: `${u.displayName} joined`,
            kind: 'system',
            createdAt: new Date().toISOString(),
          });
        }
      }
      if (r.parkedHostId === userId) r.parkedHostId = null;
      return this.getRoomDetail(roomId);
    });
  }

  /**
   * STRICT OWNER LEAVE RULE (Pic 9):
   * Owner may only use "Leave" (parking their ID inside the room while stepping out)
   * when at least one OTHER admin or super_admin is currently seated on a mic seat.
   */
  public async leaveRoomParked(roomId: string, userId: string): Promise<RoomDetail | null> {
    return this.withTransaction(() => {
      const r = this.db.rooms.find((x) => x.id === roomId);
      if (!r) return null;
      if (r.hostId === userId) {
        if (!this.roomHasSeatedAdmin(r)) {
          throw new AppError(
            'Owner cannot leave while no Admin is seated in the room. Seat an Admin first, or use Minimize / Close.',
            400,
          );
        }
        // Keep owner ID parked in room.members so room stays active under their ownership!
        r.parkedHostId = userId;
        if (!r.members.includes(userId)) r.members.push(userId);
        return this.getRoomDetail(roomId);
      }
      r.members = r.members.filter((id) => id !== userId);
      r.micRequests = r.micRequests.filter((m) => m.userId !== userId);
      for (const s of r.seats) {
        if (s.userId === userId) {
          s.userId = null;
          s.muted = false;
          s.speaking = false;
        }
      }
      return this.getRoomDetail(roomId);
    });
  }

  public async leaveRoomMember(roomId: string, userId: string): Promise<RoomDetail | null> {
    return this.withTransaction(() => {
      const r = this.db.rooms.find((x) => x.id === roomId);
      if (!r) return null;
      // Preserve parked owner ID if owner explicitly parked with an admin seated
      if (r.hostId === userId && r.parkedHostId === userId && this.roomHasSeatedAdmin(r)) {
        return this.getRoomDetail(roomId);
      }
      r.members = r.members.filter((id) => id !== userId);
      r.micRequests = r.micRequests.filter((m) => m.userId !== userId);
      for (const s of r.seats) {
        if (s.userId === userId) {
          s.userId = null;
          s.muted = false;
          s.speaking = false;
        }
      }
      return this.getRoomDetail(roomId);
    });
  }

  public async updateRoomSettings(
    roomId: string,
    actorId: string,
    patch: { title?: string; freeSeats?: boolean; backgroundId?: string; customBgUrl?: string | null },
  ): Promise<RoomDetail> {
    return this.withTransaction(() => {
      const r = this.db.rooms.find((x) => x.id === roomId && x.isOpen);
      const actor = this.getUserById(actorId);
      if (!r || !actor) throw new AppError('Room not found.', 404);
      if (!this.isRoomMod(r, actor)) {
        throw new AppError('Only the room owner or staff can change settings.', 403);
      }
      if (patch.title !== undefined) r.title = patch.title.trim();
      if (patch.freeSeats !== undefined) r.freeSeats = patch.freeSeats;
      if (patch.backgroundId !== undefined) {
        if (this.db.config.roomBackgrounds.some((b) => b.id === patch.backgroundId)) {
          r.backgroundId = patch.backgroundId;
          if (patch.customBgUrl === undefined) r.customBgUrl = null;
        }
      }
      if (patch.customBgUrl !== undefined) {
        if (patch.customBgUrl === null || patch.customBgUrl.trim() === '') {
          r.customBgUrl = null;
        } else {
          if (this.effectiveVipLevel(actor) < 1) {
            throw new AppError('VIP 1 or higher is required for a custom room background.', 403);
          }
          if (!isValidCustomBgUrl(patch.customBgUrl.trim())) {
            throw new AppError('Invalid background image URL or file.', 400);
          }
          r.customBgUrl = patch.customBgUrl.trim();
        }
      }
      return this.getRoomDetail(roomId);
    });
  }

  public async closeRoom(roomId: string, actorId: string) {
    return this.withTransaction(() => {
      const r = this.db.rooms.find((x) => x.id === roomId);
      if (!r) throw new AppError('Room not found.', 404);
      if (r.hostId !== actorId) {
        throw new AppError('Only the room owner can close this room.', 403);
      }
      r.isOpen = false;
      r.members = [];
      r.parkedHostId = null;
      r.micRequests = [];
      for (const s of r.seats) {
        s.userId = null;
        s.muted = false;
        s.speaking = false;
      }
    });
  }

  public async takeOrRequestSeat(
    roomId: string,
    userId: string,
    seatIndex: number,
  ): Promise<{ room: RoomDetail; requested: boolean }> {
    return this.withTransaction(() => {
      const r = this.db.rooms.find((x) => x.id === roomId && x.isOpen);
      const u = this.getUserById(userId);
      if (!r || !u) throw new AppError('Room not found.', 404);
      const seat = r.seats[seatIndex];
      if (!seat) throw new AppError('Invalid seat.', 400);
      if (seat.locked && !this.isRoomMod(r, u)) {
        throw new AppError('This seat is locked.', 403);
      }
      if (seat.userId && seat.userId !== u.id) {
        throw new AppError('This seat is already occupied.', 409);
      }
      if (!r.members.includes(u.id)) r.members.push(u.id);

      if (r.freeSeats || this.isRoomMod(r, u)) {
        for (const s of r.seats) {
          if (s.userId === u.id) {
            s.userId = null;
            s.muted = false;
            s.speaking = false;
          }
        }
        seat.userId = u.id;
        seat.muted = false;
        seat.speaking = true;
        r.micRequests = r.micRequests.filter((m) => m.userId !== u.id);
        return { room: this.getRoomDetail(roomId), requested: false };
      }

      const existing = r.micRequests.find((m) => m.userId === u.id);
      if (existing) {
        existing.seatIndex = seatIndex;
      } else {
        r.micRequests.push({
          id: `mr-${crypto.randomUUID()}`,
          roomId,
          userId: u.id,
          displayName: u.displayName,
          avatarHue: u.avatarHue,
          avatarUrl: u.avatarUrl || u.photos[0] || null,
          vipLevel: this.effectiveVipLevel(u),
          seatIndex,
          createdAt: new Date().toISOString(),
        });
      }
      return { room: this.getRoomDetail(roomId), requested: true };
    });
  }

  public async requestAnyMic(roomId: string, userId: string): Promise<{ room: RoomDetail; requested: boolean }> {
    const r = this.db.rooms.find((x) => x.id === roomId && x.isOpen);
    if (!r) throw new AppError('Room not found.', 404);
    const free = r.seats.find((s) => !s.userId && !s.locked);
    if (!free) throw new AppError('No empty seats are available right now.', 409);
    return this.takeOrRequestSeat(roomId, userId, free.seatIndex);
  }

  public async leaveSeat(roomId: string, userId: string): Promise<RoomDetail> {
    return this.withTransaction(() => {
      const r = this.db.rooms.find((x) => x.id === roomId && x.isOpen);
      if (!r) throw new AppError('Room not found.', 404);
      for (const s of r.seats) {
        if (s.userId === userId) {
          s.userId = null;
          s.muted = false;
          s.speaking = false;
        }
      }
      return this.getRoomDetail(roomId);
    });
  }

  public async toggleSeatMute(roomId: string, actorId: string, seatIndex: number): Promise<RoomDetail> {
    return this.withTransaction(() => {
      const r = this.db.rooms.find((x) => x.id === roomId && x.isOpen);
      const actor = this.getUserById(actorId);
      if (!r || !actor) throw new AppError('Room not found.', 404);
      const seat = r.seats[seatIndex];
      if (!seat || !seat.userId) throw new AppError('Seat is empty.', 400);
      if (seat.userId !== actor.id && !this.isRoomMod(r, actor)) {
        throw new AppError('Not allowed.', 403);
      }
      seat.muted = !seat.muted;
      seat.speaking = !seat.muted;
      return this.getRoomDetail(roomId);
    });
  }

  public async moderateSeat(
    roomId: string,
    actorId: string,
    seatIndex: number,
    action: 'lock' | 'unlock' | 'kick',
  ): Promise<RoomDetail> {
    return this.withTransaction(() => {
      const r = this.db.rooms.find((x) => x.id === roomId && x.isOpen);
      const actor = this.getUserById(actorId);
      if (!r || !actor) throw new AppError('Room not found.', 404);
      if (!this.isRoomMod(r, actor)) {
        throw new AppError('Only owner or staff can control seats.', 403);
      }
      const seat = r.seats[seatIndex];
      if (!seat) throw new AppError('Invalid seat.', 400);
      if (action === 'lock') {
        seat.locked = true;
        seat.userId = null;
        seat.muted = false;
        seat.speaking = false;
      } else if (action === 'unlock') {
        seat.locked = false;
      } else if (action === 'kick') {
        seat.userId = null;
        seat.muted = false;
        seat.speaking = false;
      }
      return this.getRoomDetail(roomId);
    });
  }

  public async handleMicRequest(
    roomId: string,
    actorId: string,
    requestId: string,
    decision: 'approve' | 'deny',
  ): Promise<RoomDetail> {
    return this.withTransaction(() => {
      const r = this.db.rooms.find((x) => x.id === roomId && x.isOpen);
      const actor = this.getUserById(actorId);
      if (!r || !actor) throw new AppError('Room not found.', 404);
      if (!this.isRoomMod(r, actor)) {
        throw new AppError('Not allowed.', 403);
      }
      const idx = r.micRequests.findIndex((m) => m.id === requestId);
      if (idx < 0) throw new AppError('Request not found.', 404);
      const req = r.micRequests[idx];
      r.micRequests.splice(idx, 1);

      if (decision === 'approve') {
        const target =
          req.seatIndex !== null && r.seats[req.seatIndex] && !r.seats[req.seatIndex].userId && !r.seats[req.seatIndex].locked
            ? r.seats[req.seatIndex]
            : r.seats.find((s) => !s.userId && !s.locked);
        if (!target) throw new AppError('No empty seat available.', 409);
        for (const s of r.seats) {
          if (s.userId === req.userId) {
            s.userId = null;
            s.muted = false;
            s.speaking = false;
          }
        }
        target.userId = req.userId;
        target.muted = false;
        target.speaking = true;
      }
      return this.getRoomDetail(roomId);
    });
  }

  public async addRoomChat(roomId: string, userId: string, text: string): Promise<RoomMessage> {
    return this.withTransaction(() => {
      const r = this.db.rooms.find((x) => x.id === roomId && x.isOpen);
      const u = this.getUserById(userId);
      if (!r || !u) throw new AppError('Room not found.', 404);
      const msg: RoomMessage = {
        id: `msg-${crypto.randomUUID()}`,
        roomId,
        userId: u.id,
        displayName: u.displayName,
        role: u.role,
        vipLevel: this.effectiveVipLevel(u),
        text: text.trim().slice(0, 300),
        kind: 'chat',
        createdAt: new Date().toISOString(),
      };
      r.messages.push(msg);
      if (r.messages.length > 200) r.messages = r.messages.slice(-200);
      return msg;
    });
  }

  // ======================
  // GIFTS (1:1 Coins -> Diamonds + User Level XP from gifting)
  // ======================
  public async sendGift(input: {
    senderId: string;
    recipientId: string;
    giftId: string;
    quantity: number;
    roomId: string | null;
  }): Promise<{ giftTx: GiftTransaction; sender: PrivateProfile; room: RoomDetail | null }> {
    return this.withTransaction(() => {
      const sender = this.getUserById(input.senderId);
      const recipient = this.getUserById(input.recipientId);
      if (!sender) throw new AppError('Account not found.', 404);
      if (!recipient) throw new AppError('Recipient not found.', 404);
      if (sender.id === recipient.id) throw new AppError('You cannot send a gift to yourself.', 400);
      this.assertNotBlocked(sender);

      const giftDef = this.db.config.gifts.find((g) => g.id === input.giftId);
      if (!giftDef) throw new AppError('Gift not found.', 404);

      const qty = Math.floor(input.quantity);
      if (!Number.isFinite(qty) || qty < 1 || qty > 999) {
        throw new AppError('Quantity must be between 1 and 999.', 400);
      }

      const totalCoins = giftDef.priceCoins * qty;
      if (sender.coins < totalCoins) {
        throw new AppError(
          `Not enough Coins. ${totalCoins.toLocaleString()} Coins required.`,
          400,
        );
      }

      // Atomic deduction, 1:1 diamond credit & User Level gifting XP increment
      sender.coins -= totalCoins;
      sender.totalCoinsGifted = (sender.totalCoinsGifted || 0) + totalCoins;
      const diamondsAdded = totalCoins * this.db.config.diamondExchangeRatio;
      recipient.diamonds += diamondsAdded;

      const giftTx: GiftTransaction = {
        id: `gf-${crypto.randomUUID()}`,
        giftId: giftDef.id,
        giftName: giftDef.name,
        quantity: qty,
        totalCoins,
        totalDiamonds: diamondsAdded,
        senderId: sender.id,
        senderName: sender.displayName,
        recipientId: recipient.id,
        recipientName: recipient.displayName,
        roomId: input.roomId,
        createdAt: new Date().toISOString(),
      };
      this.db.gifts.unshift(giftTx);

      let room: RoomDetail | null = null;
      if (input.roomId) {
        const r = this.db.rooms.find((x) => x.id === input.roomId);
        if (r) {
          r.totalDiamonds += diamondsAdded;
          r.messages.push({
            id: `msg-${crypto.randomUUID()}`,
            roomId: r.id,
            userId: sender.id,
            displayName: sender.displayName,
            role: sender.role,
            vipLevel: this.effectiveVipLevel(sender),
            text: `${sender.displayName} sent ${qty}× ${giftDef.name} to ${recipient.displayName}`,
            kind: 'gift',
            createdAt: new Date().toISOString(),
          });
          room = this.getRoomDetail(r.id);
        }
      }
      return { giftTx, sender: this.toPrivateProfile(sender), room };
    });
  }

  // ======================
  // STORE: GOOGLE PLAY ORDERS & VIP
  // ======================
  public async createGooglePlayOrder(userId: string, packageId: string) {
    return this.withTransaction(() => {
      const user = this.getUserById(userId);
      if (!user) throw new AppError('User not found.', 404);
      const pack = this.db.config.coinPackages.find((p) => p.id === packageId && p.active);
      if (!pack) throw new AppError('Coin package not found.', 404);
      const order: StoredBillingOrder = {
        id: `gp-${crypto.randomUUID()}`,
        userId: user.id,
        packageId: pack.id,
        googlePlayProductId: pack.googlePlayProductId,
        coins: pack.coins,
        bonusCoins: pack.bonusCoins,
        actualPricePkr: pack.actualPricePkr,
        status: 'pending_google_play_verification',
        createdAt: new Date().toISOString(),
      };
      this.db.billingOrders.unshift(order);
      return order;
    });
  }

  public async purchaseVip(userId: string, level: number): Promise<PrivateProfile> {
    return this.withTransaction(() => {
      const user = this.getUserById(userId);
      if (!user) throw new AppError('User not found.', 404);
      this.assertNotBlocked(user);
      const plan = this.db.config.vipPlans.find((v) => v.level === level && v.active);
      if (!plan) throw new AppError('VIP plan unavailable.', 404);
      if (user.coins < plan.priceCoins) {
        throw new AppError(
          `Not enough Coins. ${plan.label} requires ${plan.priceCoins.toLocaleString()} Coins.`,
          400,
        );
      }
      user.coins -= plan.priceCoins;
      user.vipLevel = plan.level;
      user.vipExpiresAt = new Date(
        Date.now() + plan.durationDays * 24 * 60 * 60 * 1000,
      ).toISOString();
      this.addAudit(
        user,
        'vip_purchased',
        `Purchased ${plan.label} (${plan.priceCoins.toLocaleString()} Coins, 30 days).`,
        user.id,
      );
      return this.toPrivateProfile(user);
    });
  }

  // ======================
  // BFF (100,000 Coins to set, FREE to remove)
  // ======================
  public async setBff(userId: string, targetUserId: string): Promise<PrivateProfile> {
    return this.withTransaction(() => {
      const user = this.getUserById(userId);
      const target = this.getUserById(targetUserId);
      if (!user) throw new AppError('User not found.', 404);
      if (!target) throw new AppError('BFF user ID not found.', 404);
      if (user.id === target.id) throw new AppError('You cannot set yourself as BFF.', 400);
      this.assertNotBlocked(user);

      const cost = this.db.config.bffCostCoins;
      if (user.coins < cost) {
        throw new AppError(`Setting a BFF requires ${cost.toLocaleString()} Coins.`, 400);
      }
      user.coins -= cost;
      user.bffUserId = target.id;
      this.addAudit(user, 'bff_set', `Set ${target.id} as BFF (${cost.toLocaleString()} Coins).`, target.id);
      return this.toPrivateProfile(user);
    });
  }

  public async removeBff(userId: string): Promise<PrivateProfile> {
    return this.withTransaction(() => {
      const user = this.getUserById(userId);
      if (!user) throw new AppError('User not found.', 404);
      if (user.bffUserId) {
        const old = user.bffUserId;
        user.bffUserId = null;
        if (user.equippedFrameId === 'bff-heart') user.equippedFrameId = null;
        this.addAudit(user, 'bff_removed', `Removed BFF ${old} for free.`, old);
      }
      return this.toPrivateProfile(user);
    });
  }

  // ======================
  // ADMIN PANEL & AUDIT LOG
  // ======================
  public getAdminOverview(actorId: string) {
    const actor = this.getUserById(actorId);
    if (!actor || ROLE_RANK[actor.role] < ROLE_RANK.admin) {
      throw new AppError('Admin Panel is restricted to staff.', 403);
    }
    return {
      users: this.db.users.map((u) => this.toPublicProfile(u)),
      auditLogs: this.db.auditLogs.slice(0, 150),
      activeRoomsCount: this.db.rooms.filter((r) => r.isOpen).length,
      pendingOrdersCount: this.db.billingOrders.length,
    };
  }

  public async adminSetRole(
    actorId: string,
    targetId: string,
    newRole: UserRole,
  ): Promise<PublicProfile> {
    return this.withTransaction(() => {
      const actor = this.getUserById(actorId);
      const target = this.getUserById(targetId);
      if (!actor || !target) throw new AppError('User not found.', 404);
      if (actor.role !== 'manager') {
        throw new AppError('Only the Manager can appoint Super Admins and Admins.', 403);
      }
      if (target.role === 'manager' || newRole === 'manager') {
        throw new AppError('Manager role cannot be modified.', 403);
      }
      const prev = target.role;
      target.role = newRole;
      this.addAudit(
        actor,
        'role_updated',
        `Updated ${target.id} from ${prev} to ${newRole} (zero free Coins/VIP granted).`,
        target.id,
      );
      return this.toPublicProfile(target);
    });
  }

  public async adminModerate(
    actorId: string,
    targetId: string,
    action: ModerationAction,
    reason: string,
    duration?: SuspendDuration,
  ): Promise<PublicProfile> {
    return this.withTransaction(() => {
      const actor = this.getUserById(actorId);
      const target = this.getUserById(targetId);
      if (!actor || !target) throw new AppError('User not found.', 404);
      if (!canModerateTarget(actor.role, target.role, action)) {
        throw new AppError('You do not have permission for this moderation action.', 403);
      }
      const now = Date.now();
      if (action === 'restore') {
        target.moderation = {
          status: 'active',
          reason: '',
          until: null,
          byUserId: actor.id,
          updatedAt: new Date(now).toISOString(),
        };
      } else if (action === 'ban') {
        target.moderation = {
          status: 'banned',
          reason: reason.trim() || 'Policy violation',
          until: null,
          byUserId: actor.id,
          updatedAt: new Date(now).toISOString(),
        };
        this.db.sessions = this.db.sessions.filter((s) => s.userId !== target.id);
      } else {
        const msMap: Record<SuspendDuration, number> = {
          '24h': 24 * 60 * 60 * 1000,
          '3d': 3 * 24 * 60 * 60 * 1000,
          '7d': 7 * 24 * 60 * 60 * 1000,
          '30d': 30 * 24 * 60 * 60 * 1000,
        };
        const chosen = duration ?? '3d';
        target.moderation = {
          status: 'suspended',
          reason: reason.trim() || 'Temporary suspension',
          until: new Date(now + msMap[chosen]).toISOString(),
          byUserId: actor.id,
          updatedAt: new Date(now).toISOString(),
        };
        this.db.sessions = this.db.sessions.filter((s) => s.userId !== target.id);
      }
      this.addAudit(
        actor,
        `user_${action}`,
        `Action on ${target.id}: ${action}${action === 'suspend' ? ` (${duration ?? '3d'})` : ''} — ${reason.trim() || 'No reason provided'}`,
        target.id,
      );
      return this.toPublicProfile(target);
    });
  }
}

export const store = new PakPartyStore();
