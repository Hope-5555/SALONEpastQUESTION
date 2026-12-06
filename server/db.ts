import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ExamType,
  OptionLetter,
  PaymentOutcome,
  PaymentProvider,
  PlanId,
  PreferredLang,
} from '../src/types';

export interface DbUser {
  id: string;
  fullName: string;
  contact: string;
  normalizedContact: string;
  schoolName: string;
  examType: ExamType;
  preferredLang: PreferredLang;
  passwordHash: string;
  salt: string;
  activePlanId: PlanId;
  activePlanName: string;
  planExpiresAt: number | null;
  streakDays: number;
  createdAt: string;
}

export interface DbTransaction {
  id: string;
  userId: string;
  planId: PlanId;
  planName: string;
  amountLe: number;
  provider: PaymentProvider;
  phoneNumber: string;
  merchantAccountName?: string;
  merchantPhoneNumber?: string;
  smsReference?: string;
  reference: string;
  status: 'pending' | 'submitted' | PaymentOutcome;
  failureReason?: string;
  attempts?: number;
  validUntilLabel: string;
  createdAt: string;
  submittedAt?: string;
  verifiedAt?: string;
}

export interface DbMerchantConfig {
  accountName: string;
  orangeMoneyNumber: string;
  africellMoneyNumber: string;
  adminPasswordHash?: string;
  adminSalt?: string;
  updatedAt?: string;
}

export interface DbQuizAttempt {
  id: string;
  mode: string;
  exam: ExamType;
  subjectId: string | null;
  score: number;
  total: number;
  createdAt: string;
}

export interface DbUserProgress {
  answeredMap: Record<string, OptionLetter>;
  correctIds: string[];
  bookmarkedIds: string[];
  savedVideoIds: string[];
  quizHistory: DbQuizAttempt[];
}

export interface DatabaseSchema {
  users: DbUser[];
  transactions: DbTransaction[];
  progressByUser: Record<string, DbUserProgress>;
  merchantConfig: DbMerchantConfig;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.resolve(DATA_DIR, 'salone_db.json');

const BACKUP_DB_PATH = path.resolve(DATA_DIR, 'salone_db.bak.json');

if (!DB_PATH.startsWith(DATA_DIR + path.sep) || !BACKUP_DB_PATH.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Unsafe database path resolution');
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function defaultMerchantConfig(): DbMerchantConfig {
  return {
    accountName: '',
    orangeMoneyNumber: '',
    africellMoneyNumber: '',
  };
}

function emptyDb(): DatabaseSchema {
  return {
    users: [],
    transactions: [],
    progressByUser: {},
    merchantConfig: defaultMerchantConfig(),
  };
}

function parseDbFile(filePath: string): DatabaseSchema | null {
  if (!fs.existsSync(filePath)) return null;
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      progressByUser:
        parsed.progressByUser && typeof parsed.progressByUser === 'object'
          ? parsed.progressByUser
          : {},
      merchantConfig:
        parsed.merchantConfig && typeof parsed.merchantConfig === 'object'
          ? {
              accountName: String(parsed.merchantConfig.accountName ?? ''),
              orangeMoneyNumber: String(
                parsed.merchantConfig.orangeMoneyNumber ?? ''
              ),
              africellMoneyNumber: String(
                parsed.merchantConfig.africellMoneyNumber ?? ''
              ),
              adminPasswordHash: parsed.merchantConfig.adminPasswordHash,
              adminSalt: parsed.merchantConfig.adminSalt,
              updatedAt: parsed.merchantConfig.updatedAt,
            }
          : defaultMerchantConfig(),
    };
  } catch {
    return null;
  }
}

let cachedDb: DatabaseSchema | null = null;

export function readDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  ensureDataDir();
  if (!fs.existsSync(DB_PATH)) {
    const recovered = parseDbFile(BACKUP_DB_PATH);
    cachedDb = recovered ?? emptyDb();
    saveDb(cachedDb);
    return cachedDb;
  }
  const primary = parseDbFile(DB_PATH);
  if (primary) {
    cachedDb = primary;
    return cachedDb;
  }
  const backup = parseDbFile(BACKUP_DB_PATH);
  cachedDb = backup ?? emptyDb();
  return cachedDb;
}

export function saveDb(db: DatabaseSchema): void {
  ensureDataDir();
  cachedDb = db;
  const serialized = JSON.stringify(db, null, 2);
  const tmpPath = path.resolve(
    DATA_DIR,
    `salone_db.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp.json`
  );
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Unsafe temp database path');
  }
  try {
    if (fs.existsSync(DB_PATH)) {
      try {
        fs.copyFileSync(DB_PATH, BACKUP_DB_PATH);
      } catch {
        // Non-fatal if backup write cannot complete
      }
    }
    fs.writeFileSync(tmpPath, serialized, 'utf8');
    fs.renameSync(tmpPath, DB_PATH);
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) {
        fs.unlinkSync(tmpPath);
      }
    } catch {
      // Ignore cleanup failure
    }
    throw err;
  }
}

export function normalizeContact(contact: string): string {
  const trimmed = contact.trim().toLowerCase();
  if (trimmed.includes('@')) {
    return trimmed;
  }
  const stripped = trimmed.replace(/[\s\-().+]/g, '');
  if (/^\d+$/.test(stripped)) {
    if (stripped.startsWith('232') && stripped.length === 11) {
      return `0${stripped.slice(3)}`;
    }
    if (stripped.length === 8 && /^[23789]/.test(stripped)) {
      return `0${stripped}`;
    }
    return stripped;
  }
  return trimmed.replace(/[\s\-()]/g, '');
}

export function isValidContact(contact: string): boolean {
  const trimmed = contact.trim();
  if (trimmed.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
  }
  if (!/^[+\d\s\-().]+$/.test(trimmed)) {
    return false;
  }
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

export function hashPassword(password: string, existingSalt?: string): {
  salt: string;
  hash: string;
} {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  if (!password || !salt || !storedHash) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(storedHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function formatPlanValidUntil(planId: PlanId, planExpiresAt: number | null): string {
  if (planId === 'free' || !planExpiresAt || !Number.isFinite(planExpiresAt)) {
    return 'Forever';
  }
  return new Date(planExpiresAt).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: planId === 'daily' ? 'numeric' : undefined,
    minute: planId === 'daily' ? '2-digit' : undefined,
  });
}

export function refreshUserEntitlement(user: DbUser, db: DatabaseSchema): boolean {
  if (
    (user.activePlanId === 'daily' || user.activePlanId === 'monthly') &&
    (user.planExpiresAt === null ||
      !Number.isFinite(user.planExpiresAt) ||
      user.planExpiresAt <= Date.now())
  ) {
    user.activePlanId = 'free';
    user.activePlanName = 'Free Plan';
    user.planExpiresAt = null;
    saveDb(db);
    return false;
  }
  return (
    (user.activePlanId === 'daily' || user.activePlanId === 'monthly') &&
    user.planExpiresAt !== null &&
    Number.isFinite(user.planExpiresAt) &&
    user.planExpiresAt > Date.now()
  );
}

export function getUserProgress(db: DatabaseSchema, userId: string): DbUserProgress {
  if (!db.progressByUser[userId]) {
    db.progressByUser[userId] = {
      answeredMap: {},
      correctIds: [],
      bookmarkedIds: [],
      savedVideoIds: ['vid-math-linear'],
      quizHistory: [],
    };
  }
  return db.progressByUser[userId];
}

export function sanitizeUser(user: DbUser) {
  const hasPaidAccess =
    (user.activePlanId === 'daily' || user.activePlanId === 'monthly') &&
    user.planExpiresAt !== null &&
    user.planExpiresAt > Date.now();
  return {
    id: user.id,
    fullName: user.fullName,
    contact: user.contact,
    schoolName: user.schoolName,
    examType: user.examType,
    preferredLang: user.preferredLang,
    activePlanId: hasPaidAccess ? user.activePlanId : ('free' as PlanId),
    activePlanName: hasPaidAccess ? user.activePlanName : 'Free Plan',
    planValidUntil: formatPlanValidUntil(
      hasPaidAccess ? user.activePlanId : 'free',
      hasPaidAccess ? user.planExpiresAt : null
    ),
    planExpiresAt: hasPaidAccess ? user.planExpiresAt : null,
    hasPaidAccess,
    streakDays: user.streakDays,
  };
}

export function formatSaloneMomoNumber(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  let local = digits;
  if (local.startsWith('232') && local.length === 11) {
    local = `0${local.slice(3)}`;
  } else if (local.length === 8 && /^[23789]/.test(local)) {
    local = `0${local}`;
  }
  if (!/^0[23789]\d{7}$/.test(local)) {
    return null;
  }
  return `${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
}

export function verifyEnvPasscode(candidate: string, configured: string): boolean {
  const a = crypto.createHash('sha256').update(candidate).digest();
  const b = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(a, b);
}

export function isAdminClaimed(db: DatabaseSchema): boolean {
  if (process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0) {
    return true;
  }
  return Boolean(
    db.merchantConfig.adminPasswordHash && db.merchantConfig.adminSalt
  );
}

export function getEffectiveMerchantConfig(db: DatabaseSchema) {
  const envName = process.env.MERCHANT_ACCOUNT_NAME?.trim() || '';
  const envOrangeRaw = process.env.MERCHANT_ORANGE_NUMBER?.trim() || '';
  const envAfricellRaw = process.env.MERCHANT_AFRICELL_NUMBER?.trim() || '';

  const envOrange = envOrangeRaw
    ? formatSaloneMomoNumber(envOrangeRaw) || ''
    : '';
  const envAfricell = envAfricellRaw
    ? formatSaloneMomoNumber(envAfricellRaw) || ''
    : '';

  const accountName =
    envName ||
    db.merchantConfig.accountName.trim() ||
    'SALONEpassQUESTION Merchant';
  const orangeMoneyNumber =
    envOrange || db.merchantConfig.orangeMoneyNumber || '';
  const africellMoneyNumber =
    envAfricell || db.merchantConfig.africellMoneyNumber || '';

  return {
    configured: Boolean(orangeMoneyNumber || africellMoneyNumber),
    accountName,
    orangeMoneyNumber,
    africellMoneyNumber,
    lockedByEnv: {
      accountName: Boolean(envName),
      orangeMoneyNumber: Boolean(envOrange),
      africellMoneyNumber: Boolean(envAfricell),
    },
  };
}

