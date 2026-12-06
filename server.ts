import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import 'dotenv/config';
import {
  DbTransaction,
  DbUser,
  formatPlanValidUntil,
  formatSaloneMomoNumber,
  getEffectiveMerchantConfig,
  getUserProgress,
  hashPassword,
  isAdminClaimed,
  isValidContact,
  normalizeContact,
  readDb,
  refreshUserEntitlement,
  sanitizeUser,
  saveDb,
  verifyEnvPasscode,
  verifyPassword,
} from './server/db';
import {
  AVAILABLE_YEARS,
  FREE_QUIZ_POOL_IDS,
  FREE_SAMPLE_QUESTION_IDS,
  getQuestionById,
  PAST_QUESTIONS,
  sortPastQuestions,
  stripAnswerForQuiz,
} from './server/questionBank';
import {
  FREE_PREVIEW_VIDEO_IDS,
  SERVER_VIDEO_LESSONS,
} from './server/videoLessons';
import {
  ExamType,
  OptionLetter,
  PaymentProvider,
  PaymentReceipt,
  PlanId,
  PreferredLang,
  QuizMode,
} from './src/types';

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const VALID_OPTIONS = new Set<OptionLetter>(['A', 'B', 'C', 'D']);
const SUBJECT_IDS_BY_EXAM: Record<ExamType, string[]> = {
  WASSCE: [
    'wassce-math',
    'wassce-english',
    'wassce-biology',
    'wassce-chemistry',
    'wassce-physics',
    'wassce-economics',
    'wassce-government',
    'wassce-agric',
  ],
  BECE: [
    'bece-science',
    'bece-social',
    'bece-business',
    'bece-math',
    'bece-english',
  ],
};

const ALL_QUIZ_SAMPLER_IDS = new Set<string>(
  Object.values(FREE_QUIZ_POOL_IDS).flat()
);
const VALID_QUESTION_IDS = new Set<string>(PAST_QUESTIONS.map((q) => q.id));
const VALID_VIDEO_IDS = new Set<string>(SERVER_VIDEO_LESSONS.map((v) => v.id));

interface RateBucket {
  count: number;
  resetAt: number;
}

function createRateLimiter(options: {
  windowMs: number;
  max: number;
  message: string;
}) {
  const buckets = new Map<string, RateBucket>();
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, 5 * 60 * 1000);
  cleanupTimer.unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = buckets.get(ip);
    if (!existing || existing.resetAt <= now) {
      buckets.set(ip, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }
    if (existing.count >= options.max) {
      const retrySec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      res.status(429).json({ error: options.message });
      return;
    }
    existing.count += 1;
    next();
  };
}

function signToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: userId,
      iat: Date.now(),
      exp: Date.now() + TOKEN_TTL_MS,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as { sub?: string; exp?: number };
    if (!parsed.sub || !parsed.exp || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed.sub;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  authUser?: DbUser;
}

const SESSION_COOKIE_NAME = 'salone_session';

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https';
  const sameSite = isHttps
    ? 'SameSite=None; Secure; Partitioned'
    : 'SameSite=Lax';
  const maxAge = Math.floor(TOKEN_TTL_MS / 1000);
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(
      token
    )}; Path=/; HttpOnly; Max-Age=${maxAge}; ${sameSite}`
  );
}

function clearSessionCookie(req: Request, res: Response) {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https';
  const sameSite = isHttps
    ? 'SameSite=None; Secure; Partitioned'
    : 'SameSite=Lax';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0; ${sameSite}`
  );
}

function verifyMutationRequest(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return true;
  }
  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  if (!origin || !host) {
    return true;
  }
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function resolveUserFromRequest(req: Request): DbUser | null {
  let token: string | null = null;
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    token = header.slice(7).trim();
  } else {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies[SESSION_COOKIE_NAME] ?? null;
  }
  if (!token) return null;
  const userId = verifyToken(token);
  if (!userId) return null;
  const db = readDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return null;
  refreshUserEntitlement(user, db);
  return user;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = resolveUserFromRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please log in.' });
    return;
  }
  req.authUser = user;
  next();
}

const ADMIN_COOKIE_NAME = 'salone_admin_session';

function signAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({
      role: 'admin',
      iat: Date.now(),
      exp: Date.now() + 1000 * 60 * 60 * 12,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`admin:${payload}`)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`admin:${payload}`)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false;

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as { role?: string; exp?: number };
    return Boolean(
      parsed.role === 'admin' && parsed.exp && parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

function isAdminAuthenticated(req: Request): boolean {
  const headerToken = req.headers['x-admin-token'];
  let token: string | null =
    typeof headerToken === 'string' && headerToken.trim()
      ? headerToken.trim()
      : null;
  if (!token) {
    const cookies = parseCookies(req.headers.cookie);
    token = cookies[ADMIN_COOKIE_NAME] ?? null;
  }
  return Boolean(token && verifyAdminToken(token));
}

function setNamedCookie(
  req: Request,
  res: Response,
  name: string,
  value: string,
  maxAgeSeconds: number
) {
  const isHttps =
    req.secure || req.headers['x-forwarded-proto'] === 'https';
  const sameSite = isHttps
    ? 'SameSite=None; Secure; Partitioned'
    : 'SameSite=Lax';
  const existing = res.getHeader('Set-Cookie');
  const nextCookie = `${name}=${encodeURIComponent(
    value
  )}; Path=/; HttpOnly; Max-Age=${maxAgeSeconds}; ${sameSite}`;
  if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, nextCookie]);
  } else if (typeof existing === 'string') {
    res.setHeader('Set-Cookie', [existing, nextCookie]);
  } else {
    res.setHeader('Set-Cookie', nextCookie);
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!isAdminAuthenticated(req)) {
    res.status(401).json({ error: 'Merchant Admin authentication required.' });
    return;
  }
  next();
}

function toReceipt(tx: DbTransaction): PaymentReceipt {
  let merchantAccountName = tx.merchantAccountName;
  let merchantPhoneNumber = tx.merchantPhoneNumber;
  if (!merchantPhoneNumber || !merchantAccountName) {
    const merchant = getEffectiveMerchantConfig(readDb());
    merchantAccountName = merchantAccountName || merchant.accountName;
    merchantPhoneNumber =
      merchantPhoneNumber ||
      (tx.provider === 'Orange Money'
        ? merchant.orangeMoneyNumber
        : merchant.africellMoneyNumber);
  }
  return {
    id: tx.id,
    planName: tx.planName,
    planId: tx.planId,
    amountLabel: `Le ${tx.amountLe}`,
    provider: tx.provider,
    phoneNumber: tx.phoneNumber,
    merchantAccountName,
    merchantPhoneNumber,
    smsReference: tx.smsReference,
    reference: tx.reference,
    validUntil: tx.validUntilLabel,
    outcome: tx.status === 'failed' ? 'failed' : 'success',
    status: tx.status,
    failureReason: tx.failureReason,
    createdAt: tx.createdAt,
    submittedAt: tx.submittedAt,
  };
}

function expireStalePendingTransactions(db: ReturnType<typeof readDb>, userId: string) {
  const now = Date.now();
  let changed = false;
  for (const existing of db.transactions) {
    if (existing.userId !== userId || existing.status !== 'pending') continue;
    const isLegacy = !existing.merchantPhoneNumber;
    const createdMs = Date.parse(existing.createdAt);
    const isExpired = !Number.isFinite(createdMs) || now - createdMs > 30 * 60 * 1000;
    if (isLegacy || isExpired) {
      existing.status = 'failed';
      existing.failureReason = isLegacy
        ? 'Session replaced by direct Mobile Money transfer checkout.'
        : 'Transfer instructions expired before SMS reference submission.';
      existing.validUntilLabel = 'Expired';
      existing.verifiedAt = new Date().toISOString();
      changed = true;
    }
  }
  if (changed) {
    saveDb(db);
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.use(express.json({ limit: '256kb' }));

  const apiGeneralLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 240,
    message: 'Too many requests right now. Please wait a moment and try again.',
  });
  const authLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 20,
    message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
  });
  const adminAuthLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many admin sign-in attempts. Please wait 15 minutes and try again.',
  });
  const paymentLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 25,
    message: 'Too many payment requests. Please wait a few minutes and try again.',
  });

  app.use('/api', apiGeneralLimiter, (req, res, next) => {
    if (
      req.method === 'POST' ||
      req.method === 'PUT' ||
      req.method === 'PATCH' ||
      req.method === 'DELETE'
    ) {
      if (!verifyMutationRequest(req)) {
        res.status(403).json({ error: 'Cross-site request blocked.' });
        return;
      }
      if (
        req.body !== undefined &&
        (req.body === null || typeof req.body !== 'object' || Array.isArray(req.body))
      ) {
        res.status(400).json({ error: 'Invalid request payload.' });
        return;
      }
    }
    next();
  });

  // ==================== HEALTH ====================
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      totalQuestions: PAST_QUESTIONS.length,
      timestamp: new Date().toISOString(),
    });
  });

  // ==================== AUTH ====================
  app.post('/api/auth/register', authLimiter, (req, res) => {
    const body = (req.body ?? {}) as Partial<{
      fullName: string;
      contact: string;
      schoolName: string;
      examType: ExamType;
      preferredLang: PreferredLang;
      password: string;
    }>;

    const fullName = String(body.fullName ?? '').trim();
    const contact = String(body.contact ?? '').trim();
    const schoolName =
      String(body.schoolName ?? '').trim().slice(0, 140) ||
      'Annie Walsh Memorial School, Freetown';
    const examType: ExamType = body.examType === 'BECE' ? 'BECE' : 'WASSCE';
    const preferredLang: PreferredLang =
      body.preferredLang === 'English' || body.preferredLang === 'Krio'
        ? body.preferredLang
        : 'Both';
    const password = String(body.password ?? '');

    if (!fullName || fullName.length < 2 || fullName.length > 100) {
      res.status(400).json({ error: 'Please enter your full name (2 to 100 characters).' });
      return;
    }
    if (contact.length > 120 || !isValidContact(contact)) {
      res.status(400).json({
        error: 'Enter a valid phone number (e.g. 076 412 890) or email address.',
      });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res
        .status(400)
        .json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }

    const db = readDb();
    const norm = normalizeContact(contact);
    if (
      db.users.some(
        (u) =>
          u.normalizedContact === norm || normalizeContact(u.contact) === norm
      )
    ) {
      res.status(409).json({
        error: 'An account with this phone number or email already exists. Please log in.',
      });
      return;
    }

    const { salt, hash } = hashPassword(password);
    const newUser: DbUser = {
      id: `stu_${crypto.randomUUID()}`,
      fullName,
      contact,
      normalizedContact: norm,
      schoolName,
      examType,
      preferredLang,
      passwordHash: hash,
      salt,
      activePlanId: 'free',
      activePlanName: 'Free Plan',
      planExpiresAt: null,
      streakDays: 1,
      createdAt: new Date().toISOString(),
    };

    db.users.push(newUser);
    const progress = getUserProgress(db, newUser.id);
    saveDb(db);

    const token = signToken(newUser.id);
    setSessionCookie(req, res, token);
    res.status(201).json({
      token,
      user: sanitizeUser(newUser),
      progress,
      transactions: [],
    });
  });

  app.post('/api/auth/login', authLimiter, (req, res) => {
    const body = (req.body ?? {}) as Partial<{ contact: string; password: string }>;
    const contact = String(body.contact ?? '').trim();
    const password = String(body.password ?? '');

    if (!contact || !password || contact.length > 120 || password.length > 128) {
      res
        .status(400)
        .json({ error: 'Valid phone number/email and password are required.' });
      return;
    }

    const db = readDb();
    const norm = normalizeContact(contact);
    const user = db.users.find(
      (u) =>
        u.normalizedContact === norm || normalizeContact(u.contact) === norm
    );

    if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
      res
        .status(401)
        .json({ error: 'Invalid phone number/email or password.' });
      return;
    }

    refreshUserEntitlement(user, db);
    expireStalePendingTransactions(db, user.id);
    const progress = getUserProgress(db, user.id);
    const transactions = db.transactions
      .filter((t) => t.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toReceipt);

    const token = signToken(user.id);
    setSessionCookie(req, res, token);
    res.json({
      token,
      user: sanitizeUser(user),
      progress,
      transactions,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const db = readDb();
    const user = req.authUser!;
    expireStalePendingTransactions(db, user.id);
    const progress = getUserProgress(db, user.id);
    const transactions = db.transactions
      .filter((t) => t.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toReceipt);
    res.json({
      user: sanitizeUser(user),
      progress,
      transactions,
    });
  });

  app.patch('/api/auth/profile', requireAuth, (req: AuthedRequest, res) => {
    const body = req.body as Partial<{
      fullName: string;
      schoolName: string;
      examType: ExamType;
      preferredLang: PreferredLang;
    }>;
    const db = readDb();
    const user = db.users.find((u) => u.id === req.authUser!.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    if (typeof body.fullName === 'string') {
      const nextName = body.fullName.trim();
      if (nextName.length >= 2 && nextName.length <= 100) {
        user.fullName = nextName;
      }
    }
    if (typeof body.schoolName === 'string' && body.schoolName.trim()) {
      user.schoolName = body.schoolName.trim().slice(0, 140);
    }
    if (body.examType === 'BECE' || body.examType === 'WASSCE') {
      user.examType = body.examType;
    }
    if (
      body.preferredLang === 'English' ||
      body.preferredLang === 'Krio' ||
      body.preferredLang === 'Both'
    ) {
      user.preferredLang = body.preferredLang;
    }

    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });

  // ==================== PAST QUESTIONS (STRICT PAYMENT GATE) ====================
  app.get('/api/questions', (req, res) => {
    const db = readDb();
    const user = resolveUserFromRequest(req);
    const unlocked = Boolean(user && refreshUserEntitlement(user, db));

    const examParam = String(req.query.exam ?? 'ALL').toUpperCase();
    const examScope: 'ALL' | ExamType =
      examParam === 'WASSCE' || examParam === 'BECE' ? examParam : 'ALL';

    const yearParam = String(req.query.year ?? 'ALL').toUpperCase();
    const selectedYear: 'ALL' | number =
      yearParam !== 'ALL' && /^\d{4}$/.test(yearParam)
        ? Number(yearParam)
        : 'ALL';

    const paperParam = String(req.query.paper ?? 'ALL').slice(0, 20);
    const searchQ = String(req.query.q ?? '').trim().slice(0, 120).toLowerCase();

    // Parse subjectIds: undefined => all subjects in scope; empty string '' => none selected
    let selectedSubjectIds: string[] | null = null;
    if (typeof req.query.subjectIds === 'string') {
      const raw = req.query.subjectIds.trim();
      if (raw === '') {
        selectedSubjectIds = [];
      } else if (raw !== 'ALL') {
        selectedSubjectIds = raw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }
    }

    const scopeQuestions = PAST_QUESTIONS.filter(
      (item) => examScope === 'ALL' || item.exam === examScope
    );

    const subjectFiltered =
      selectedSubjectIds === null
        ? scopeQuestions
        : scopeQuestions.filter((item) =>
            selectedSubjectIds!.includes(item.subjectId)
          );

    // Subject counts (across scope + selectedYear)
    const subjectCounts: Record<string, number> = {};
    for (const item of scopeQuestions) {
      if (selectedYear === 'ALL' || item.year === selectedYear) {
        subjectCounts[item.subjectId] = (subjectCounts[item.subjectId] ?? 0) + 1;
      }
    }

    // Year counts (for currently selected subjects in exam scope)
    const yearCounts: Record<number, number> = {};
    for (const yr of AVAILABLE_YEARS) {
      yearCounts[yr] = subjectFiltered.filter((q) => q.year === yr).length;
    }

    // Apply year, paper, search filters and natural sorting
    const matching = sortPastQuestions(
      subjectFiltered.filter((item) => {
        if (selectedYear !== 'ALL' && item.year !== selectedYear) return false;
        if (paperParam !== 'ALL' && !item.paper.startsWith(paperParam)) {
          return false;
        }
        if (!searchQ) return true;
        return (
          item.subjectName.toLowerCase().includes(searchQ) ||
          item.topic.toLowerCase().includes(searchQ) ||
          item.questionText.toLowerCase().includes(searchQ) ||
          item.paper.toLowerCase().includes(searchQ) ||
          item.exam.toLowerCase().includes(searchQ) ||
          String(item.year).includes(searchQ)
        );
      })
    );

    const deliveredQuestions = unlocked
      ? matching
      : matching.filter((item) => FREE_SAMPLE_QUESTION_IDS.has(item.id));

    res.json({
      unlocked,
      activePlanId: user ? sanitizeUser(user).activePlanId : 'free',
      activePlanName: user ? sanitizeUser(user).activePlanName : 'Free Plan',
      planValidUntil: user ? sanitizeUser(user).planValidUntil : 'Forever',
      totalBankCount: PAST_QUESTIONS.length,
      totalScopeBankCount: scopeQuestions.length,
      totalSelectedSubjectCount: subjectFiltered.length,
      totalMatching: matching.length,
      unlockedCount: deliveredQuestions.length,
      lockedCount: matching.length - deliveredQuestions.length,
      freePreviewTotal: FREE_SAMPLE_QUESTION_IDS.size,
      yearCounts,
      subjectCounts,
      questions: deliveredQuestions,
    });
  });

  // ==================== INTERACTIVE QUIZ (FREE SAMPLER + PAID FULL SETS) ====================
  app.get('/api/quiz', (req, res) => {
    const db = readDb();
    const user = resolveUserFromRequest(req);
    const unlocked = Boolean(user && refreshUserEntitlement(user, db));

    const modeParam = String(req.query.mode ?? 'subject') as QuizMode;
    const mode: QuizMode =
      modeParam === 'daily-challenge' || modeParam === 'mock-exam'
        ? modeParam
        : 'subject';

    const examParam = String(req.query.exam ?? 'WASSCE').toUpperCase();
    const exam: ExamType = examParam === 'BECE' ? 'BECE' : 'WASSCE';
    const subjectId = String(req.query.subjectId ?? '').trim() || null;

    let fullPool = PAST_QUESTIONS.filter((q) => q.exam === exam);
    if (mode === 'subject' && subjectId) {
      const bySubject = PAST_QUESTIONS.filter((q) => q.subjectId === subjectId);
      if (bySubject.length > 0) {
        fullPool = bySubject;
      }
    }

    let selected;
    let totalAvailableInSet = fullPool.length;

    if (unlocked) {
      if (mode === 'daily-challenge') {
        totalAvailableInSet = Math.min(10, fullPool.length);
        selected = fullPool.slice(0, 10);
      } else if (mode === 'mock-exam') {
        totalAvailableInSet = Math.min(12, fullPool.length);
        selected = fullPool.slice(0, 12);
      } else {
        selected = sortPastQuestions(fullPool);
      }
    } else {
      // Unpaid visitors can play curated 5-question quizzes cleanly without leaking full bank
      if (mode === 'subject' && subjectId && FREE_QUIZ_POOL_IDS[subjectId]) {
        const ids = FREE_QUIZ_POOL_IDS[subjectId];
        selected = ids
          .map((id) => getQuestionById(id))
          .filter((q): q is NonNullable<typeof q> => Boolean(q));
      } else {
        const examSubjects = SUBJECT_IDS_BY_EXAM[exam];
        const mixedIds = examSubjects
          .map((sid) => FREE_QUIZ_POOL_IDS[sid]?.[0])
          .filter((id): id is string => Boolean(id))
          .slice(0, 5);
        selected = mixedIds
          .map((id) => getQuestionById(id))
          .filter((q): q is NonNullable<typeof q> => Boolean(q));
      }
    }

    res.json({
      unlocked,
      mode,
      exam,
      subjectId,
      totalAvailableInSet,
      questions: selected.map(stripAnswerForQuiz),
    });
  });

  app.post('/api/quiz/check', (req, res) => {
    const db = readDb();
    const user = resolveUserFromRequest(req);
    const unlocked = Boolean(user && refreshUserEntitlement(user, db));

    const body = req.body as Partial<{
      questionId: string;
      choice: OptionLetter;
    }>;
    const questionId = String(body.questionId ?? '').trim();
    const choice = body.choice;

    if (!questionId || !choice || !VALID_OPTIONS.has(choice)) {
      res.status(400).json({ error: 'Valid questionId and choice (A-D) required.' });
      return;
    }

    const question = getQuestionById(questionId);
    if (!question) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }

    const isFreeQuizQuestion =
      FREE_SAMPLE_QUESTION_IDS.has(questionId) ||
      ALL_QUIZ_SAMPLER_IDS.has(questionId);

    if (!unlocked && !isFreeQuizQuestion) {
      res.status(403).json({
        error: 'Subscription required to check answers for this past paper question.',
      });
      return;
    }

    const isCorrect = choice === question.correctOption;

    if (user) {
      const progress = getUserProgress(db, user.id);
      progress.answeredMap[question.id] = choice;
      progress.correctIds = progress.correctIds.filter((id) => id !== question.id);
      if (isCorrect) {
        progress.correctIds.push(question.id);
      }
      saveDb(db);
    }

    res.json({
      questionId: question.id,
      choice,
      isCorrect,
      correctOption: question.correctOption,
      englishExplanation: question.englishExplanation,
      krioExplanation: question.krioExplanation,
    });
  });

  app.post('/api/quiz/complete', (req, res) => {
    const user = resolveUserFromRequest(req);
    const body = (req.body ?? {}) as Partial<{
      mode: string;
      exam: ExamType;
      subjectId: string | null;
      score: number;
      total: number;
    }>;

    if (!user) {
      res.json({ saved: false });
      return;
    }

    const rawMode = String(body.mode ?? 'subject');
    const mode: QuizMode =
      rawMode === 'daily-challenge' || rawMode === 'mock-exam'
        ? rawMode
        : 'subject';
    const rawTotal = Number(body.total ?? 1);
    const total = Number.isFinite(rawTotal)
      ? Math.min(100, Math.max(1, Math.trunc(rawTotal)))
      : 1;
    const rawScore = Number(body.score ?? 0);
    const score = Number.isFinite(rawScore)
      ? Math.min(total, Math.max(0, Math.trunc(rawScore)))
      : 0;
    const subjectId =
      typeof body.subjectId === 'string' && body.subjectId.trim()
        ? body.subjectId.trim().slice(0, 64)
        : null;

    const db = readDb();
    const progress = getUserProgress(db, user.id);
    progress.quizHistory.unshift({
      id: `quiz_${crypto.randomUUID()}`,
      mode,
      exam: body.exam === 'BECE' ? 'BECE' : 'WASSCE',
      subjectId,
      score,
      total,
      createdAt: new Date().toISOString(),
    });
    progress.quizHistory = progress.quizHistory.slice(0, 25);
    saveDb(db);
    res.json({ saved: true, progress });
  });

  // ==================== USER PROGRESS (BOOKMARKS & SAVED VIDEOS) ====================
  app.post('/api/progress/answer', requireAuth, (req: AuthedRequest, res) => {
    const body = req.body as Partial<{
      questionId: string;
      choice: OptionLetter;
    }>;
    const questionId = String(body.questionId ?? '').trim();
    const choice = body.choice;

    if (!questionId || !choice || !VALID_OPTIONS.has(choice)) {
      res.status(400).json({ error: 'Valid questionId and choice (A-D) required.' });
      return;
    }

    const question = getQuestionById(questionId);
    if (!question) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }

    const db = readDb();
    const user = db.users.find((u) => u.id === req.authUser!.id)!;
    const unlocked = refreshUserEntitlement(user, db);
    if (!unlocked && !FREE_SAMPLE_QUESTION_IDS.has(questionId)) {
      res.status(403).json({ error: 'Active subscription required.' });
      return;
    }

    const progress = getUserProgress(db, user.id);
    const isCorrect = choice === question.correctOption;
    progress.answeredMap[question.id] = choice;
    progress.correctIds = progress.correctIds.filter((id) => id !== question.id);
    if (isCorrect) {
      progress.correctIds.push(question.id);
    }
    saveDb(db);
    res.json({ isCorrect, progress });
  });

  app.post('/api/progress/bookmark', requireAuth, (req: AuthedRequest, res) => {
    const questionId = String((req.body as { questionId?: string }).questionId ?? '').trim();
    if (!questionId || !VALID_QUESTION_IDS.has(questionId)) {
      res.status(400).json({ error: 'Valid questionId required.' });
      return;
    }
    const db = readDb();
    const progress = getUserProgress(db, req.authUser!.id);
    if (progress.bookmarkedIds.includes(questionId)) {
      progress.bookmarkedIds = progress.bookmarkedIds.filter((id) => id !== questionId);
    } else {
      progress.bookmarkedIds.push(questionId);
    }
    saveDb(db);
    res.json({ bookmarkedIds: progress.bookmarkedIds });
  });

  app.post('/api/progress/video', requireAuth, (req: AuthedRequest, res) => {
    const videoId = String((req.body as { videoId?: string }).videoId ?? '').trim();
    if (!videoId || !VALID_VIDEO_IDS.has(videoId)) {
      res.status(400).json({ error: 'Valid videoId required.' });
      return;
    }
    const db = readDb();
    const progress = getUserProgress(db, req.authUser!.id);
    if (progress.savedVideoIds.includes(videoId)) {
      progress.savedVideoIds = progress.savedVideoIds.filter((id) => id !== videoId);
    } else {
      progress.savedVideoIds.push(videoId);
    }
    saveDb(db);
    res.json({ savedVideoIds: progress.savedVideoIds });
  });

  // ==================== KRIO VIDEO LESSONS (PAYMENT GATED) ====================
  app.get('/api/videos', (req, res) => {
    const db = readDb();
    const user = resolveUserFromRequest(req);
    const unlocked = Boolean(user && refreshUserEntitlement(user, db));

    const lessons = SERVER_VIDEO_LESSONS.map((lesson) => {
      const isFree = FREE_PREVIEW_VIDEO_IDS.has(lesson.id);
      const locked = !unlocked && !isFree;
      if (locked) {
        return {
          ...lesson,
          captions: [],
          locked: true,
        };
      }
      return {
        ...lesson,
        locked: false,
      };
    });

    const unlockedCount = lessons.filter((l) => !l.locked).length;
    res.json({
      unlocked,
      totalCount: lessons.length,
      unlockedCount,
      lockedCount: lessons.length - unlockedCount,
      lessons,
    });
  });

  // ==================== MOBILE MONEY DIRECT TRANSFER PAYMENTS ====================
  app.get('/api/payments/merchant', (_req, res) => {
    const db = readDb();
    const merchant = getEffectiveMerchantConfig(db);
    res.json({
      configured: merchant.configured,
      accountName: merchant.accountName,
      orangeMoneyNumber: merchant.orangeMoneyNumber,
      africellMoneyNumber: merchant.africellMoneyNumber,
    });
  });

  app.post('/api/payments/checkout', paymentLimiter, requireAuth, (req: AuthedRequest, res) => {
    const body = req.body as Partial<{
      planId: PlanId;
      provider: PaymentProvider;
      phoneNumber: string;
    }>;

    const planId: PlanId =
      body.planId === 'daily' || body.planId === 'free' ? body.planId : 'monthly';
    const provider: PaymentProvider =
      body.provider === 'Africell Money' ? 'Africell Money' : 'Orange Money';
    const rawPhone = String(body.phoneNumber ?? '').trim();

    const db = readDb();
    const user = db.users.find((u) => u.id === req.authUser!.id);
    if (!user) {
      res.status(404).json({ error: 'Student account not found.' });
      return;
    }

    const currentlyPaid = refreshUserEntitlement(user, db);

    if (planId === 'free') {
      if (currentlyPaid) {
        res.status(400).json({
          error: `Your ${user.activePlanName} is active until ${formatPlanValidUntil(
            user.activePlanId,
            user.planExpiresAt
          )}.`,
        });
        return;
      }
      user.activePlanId = 'free';
      user.activePlanName = 'Free Plan';
      user.planExpiresAt = null;
      saveDb(db);
      res.json({
        immediate: true,
        user: sanitizeUser(user),
      });
      return;
    }

    const merchant = getEffectiveMerchantConfig(db);
    const merchantPhoneNumber =
      provider === 'Orange Money'
        ? merchant.orangeMoneyNumber
        : merchant.africellMoneyNumber;

    if (!merchantPhoneNumber) {
      res.status(400).json({
        error: `The site owner has not set a receiving ${provider} number yet. Add it in Merchant Admin or pick the other provider.`,
      });
      return;
    }

    const formattedPhone = formatSaloneMomoNumber(rawPhone);
    if (!formattedPhone) {
      res.status(400).json({
        error:
          'Enter your 9-digit Sierra Leone sender number (e.g. 076 412 890, 077 510 220, or +232 76 412 890).',
      });
      return;
    }

    // Expire stale or legacy unsubmitted pending instructions
    expireStalePendingTransactions(db, user.id);
    const now = Date.now();

    // Reuse an identical unsubmitted pending instruction created recently
    const recentPending = db.transactions.find(
      (t) =>
        t.userId === user.id &&
        t.status === 'pending' &&
        t.planId === planId &&
        t.provider === provider &&
        t.phoneNumber === formattedPhone &&
        t.merchantPhoneNumber === merchantPhoneNumber &&
        now - Date.parse(t.createdAt) <= 5 * 60 * 1000
    );

    if (recentPending) {
      saveDb(db);
      res.status(200).json({
        immediate: false,
        transaction: toReceipt(recentPending),
      });
      return;
    }

    const planName = planId === 'monthly' ? 'Monthly Premium' : 'Daily Pass';
    const amountLe = planId === 'monthly' ? 25 : 5;
    const prefix = provider === 'Orange Money' ? 'OM' : 'AM';
    const reference = `${prefix}-${crypto.randomInt(100000, 999999)}`;

    const tx: DbTransaction = {
      id: `tx_${crypto.randomUUID()}`,
      userId: user.id,
      planId,
      planName,
      amountLe,
      provider,
      phoneNumber: formattedPhone,
      merchantAccountName: merchant.accountName,
      merchantPhoneNumber,
      reference,
      status: 'pending',
      attempts: 0,
      validUntilLabel: planId === 'monthly' ? 'Pending · 30 Days' : 'Pending · 24 Hours',
      createdAt: new Date().toISOString(),
    };

    db.transactions.unshift(tx);
    saveDb(db);

    res.status(201).json({
      immediate: false,
      transaction: toReceipt(tx),
    });
  });

  app.post('/api/payments/submit-transfer', paymentLimiter, requireAuth, (req: AuthedRequest, res) => {
    const body = req.body as Partial<{
      transactionId: string;
      smsReference: string;
    }>;

    const transactionId = String(body.transactionId ?? '').trim();
    const smsReference = String(body.smsReference ?? '').trim();

    if (!transactionId) {
      res.status(400).json({ error: 'transactionId is required.' });
      return;
    }
    if (
      smsReference.length < 5 ||
      smsReference.length > 64 ||
      !/^[A-Za-z0-9._\-/\s]+$/.test(smsReference)
    ) {
      res.status(400).json({
        error:
          'Enter the valid Transaction ID from your Orange/Africell SMS (at least 5 characters).',
      });
      return;
    }

    const db = readDb();
    const tx = db.transactions.find((t) => t.id === transactionId);
    if (!tx) {
      res.status(404).json({ error: 'Payment instruction not found.' });
      return;
    }
    if (tx.userId !== req.authUser!.id) {
      res.status(403).json({ error: 'Access denied for this transaction.' });
      return;
    }
    if (tx.status !== 'pending') {
      res.status(400).json({ error: `This transfer is already ${tx.status}.` });
      return;
    }

    const normalizedSms = smsReference.toLowerCase().replace(/\s+/g, '');
    const duplicateSms = db.transactions.find(
      (other) =>
        other.id !== tx.id &&
        (other.status === 'submitted' || other.status === 'success') &&
        other.smsReference &&
        other.smsReference.toLowerCase().replace(/\s+/g, '') === normalizedSms
    );
    if (duplicateSms) {
      res.status(409).json({
        error: 'This Mobile Money SMS Transaction ID has already been submitted.',
      });
      return;
    }

    const user = db.users.find((u) => u.id === tx.userId);
    if (!user) {
      res.status(404).json({ error: 'Student account not found.' });
      return;
    }

    tx.status = 'submitted';
    tx.smsReference = smsReference;
    tx.submittedAt = new Date().toISOString();
    tx.validUntilLabel = 'Awaiting Merchant Approval';
    saveDb(db);

    const transactions = db.transactions
      .filter((t) => t.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toReceipt);

    res.json({
      receipt: toReceipt(tx),
      user: sanitizeUser(user),
      transactions,
    });
  });

  app.post('/api/payments/cancel', requireAuth, (req: AuthedRequest, res) => {
    const transactionId = String(
      (req.body as { transactionId?: string }).transactionId ?? ''
    ).trim();
    if (!transactionId) {
      res.status(400).json({ error: 'transactionId is required.' });
      return;
    }

    const db = readDb();
    const tx = db.transactions.find((t) => t.id === transactionId);
    if (!tx) {
      res.status(404).json({ error: 'Payment instruction not found.' });
      return;
    }
    if (tx.userId !== req.authUser!.id) {
      res.status(403).json({ error: 'Access denied for this transaction.' });
      return;
    }
    if (tx.status !== 'pending') {
      res.status(400).json({ error: 'Only unsubmitted instructions can be cancelled.' });
      return;
    }

    tx.status = 'failed';
    tx.failureReason = 'Transfer instruction cancelled before sending.';
    tx.verifiedAt = new Date().toISOString();
    tx.validUntilLabel = 'Cancelled';
    saveDb(db);

    const user = db.users.find((u) => u.id === tx.userId)!;
    const transactions = db.transactions
      .filter((t) => t.userId === user.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toReceipt);

    res.json({
      receipt: toReceipt(tx),
      user: sanitizeUser(user),
      transactions,
    });
  });

  app.get('/api/payments/history', requireAuth, (req: AuthedRequest, res) => {
    const db = readDb();
    const transactions = db.transactions
      .filter((t) => t.userId === req.authUser!.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(toReceipt);
    res.json({ transactions });
  });

  function isOwnerContact(user: DbUser | null): boolean {
    const ownerRaw = process.env.ADMIN_OWNER_CONTACT?.trim();
    if (!ownerRaw || !user) return false;
    const ownerNorm = normalizeContact(ownerRaw);
    return (
      user.normalizedContact === ownerNorm ||
      normalizeContact(user.contact) === ownerNorm
    );
  }

  // ==================== MERCHANT ADMIN (PAYOUT NUMBERS & APPROVAL) ====================
  app.get('/api/admin/status', (req, res) => {
    const db = readDb();
    const authedAdmin = isAdminAuthenticated(req);
    const authedStudent = resolveUserFromRequest(req);
    res.json({
      adminClaimed: isAdminClaimed(db),
      usingEnvPasscode: Boolean(
        process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0
      ),
      authenticated: authedAdmin,
      showAdminEntry: authedAdmin || isOwnerContact(authedStudent),
    });
  });

  app.post('/api/admin/claim', adminAuthLimiter, (req, res) => {
    const db = readDb();
    if (isAdminClaimed(db)) {
      res.status(409).json({
        error: 'Merchant Admin passcode is already set. Please log in instead.',
      });
      return;
    }

    const body = (req.body ?? {}) as Partial<{
      passcode: string;
      accountName: string;
      orangeMoneyNumber: string;
      africellMoneyNumber: string;
    }>;

    const passcode = String(body.passcode ?? '').trim();
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({
        error: 'Choose an Admin Passcode between 6 and 128 characters.',
      });
      return;
    }

    const accountName =
      String(body.accountName ?? '').trim().slice(0, 100) ||
      'SALONEpassQUESTION Merchant';
    const rawOrange = String(body.orangeMoneyNumber ?? '').trim();
    const rawAfricell = String(body.africellMoneyNumber ?? '').trim();

    let orangeMoneyNumber = '';
    if (rawOrange) {
      const formatted = formatSaloneMomoNumber(rawOrange);
      if (!formatted) {
        res.status(400).json({
          error: 'Orange Money number must be a valid 9-digit Sierra Leone number (e.g. 076 412 890).',
        });
        return;
      }
      orangeMoneyNumber = formatted;
    }

    let africellMoneyNumber = '';
    if (rawAfricell) {
      const formatted = formatSaloneMomoNumber(rawAfricell);
      if (!formatted) {
        res.status(400).json({
          error: 'Africell Money number must be a valid 9-digit Sierra Leone number (e.g. 077 510 220).',
        });
        return;
      }
      africellMoneyNumber = formatted;
    }

    const { salt, hash } = hashPassword(passcode);
    db.merchantConfig = {
      accountName,
      orangeMoneyNumber,
      africellMoneyNumber,
      adminPasswordHash: hash,
      adminSalt: salt,
      updatedAt: new Date().toISOString(),
    };
    saveDb(db);

    const adminToken = signAdminToken();
    setNamedCookie(req, res, ADMIN_COOKIE_NAME, adminToken, 60 * 60 * 12);
    res.status(201).json({
      adminToken,
      merchant: getEffectiveMerchantConfig(db),
    });
  });

  app.post('/api/admin/login', adminAuthLimiter, (req, res) => {
    const db = readDb();
    if (!isAdminClaimed(db)) {
      res.status(400).json({
        error: 'Claim your Merchant Admin passcode first.',
      });
      return;
    }

    const passcode = String(
      (req.body as { passcode?: string }).passcode ?? ''
    ).trim();
    if (!passcode || passcode.length > 128) {
      res.status(400).json({ error: 'Valid Admin passcode is required.' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    let valid = false;
    if (envPasscode) {
      valid = verifyEnvPasscode(passcode, envPasscode);
    } else if (db.merchantConfig.adminPasswordHash && db.merchantConfig.adminSalt) {
      valid = verifyPassword(
        passcode,
        db.merchantConfig.adminSalt,
        db.merchantConfig.adminPasswordHash
      );
    }

    if (!valid) {
      res.status(401).json({ error: 'Invalid Merchant Admin passcode.' });
      return;
    }

    const adminToken = signAdminToken();
    setNamedCookie(req, res, ADMIN_COOKIE_NAME, adminToken, 60 * 60 * 12);
    res.json({ adminToken });
  });

  app.post('/api/admin/logout', (req, res) => {
    setNamedCookie(req, res, ADMIN_COOKIE_NAME, '', 0);
    res.json({ ok: true });
  });

  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const db = readDb();
    const merchant = getEffectiveMerchantConfig(db);
    const userMap = new Map(db.users.map((u) => [u.id, u]));

    const transactions = [...db.transactions]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((tx) => {
        const stu = userMap.get(tx.userId);
        return {
          ...toReceipt(tx),
          id: tx.id,
          userId: tx.userId,
          amountLe: tx.amountLe,
          studentName: stu?.fullName || 'Unknown Student',
          studentContact: stu?.contact || '',
        };
      });

    res.json({
      merchant,
      transactions,
    });
  });

  app.patch('/api/admin/merchant', requireAdmin, (req, res) => {
    const body = req.body as Partial<{
      accountName: string;
      orangeMoneyNumber: string;
      africellMoneyNumber: string;
    }>;

    const db = readDb();
    const accountName =
      String(body.accountName ?? '').trim().slice(0, 100) ||
      db.merchantConfig.accountName ||
      'SALONEpassQUESTION Merchant';

    const rawOrange = String(body.orangeMoneyNumber ?? '').trim();
    const rawAfricell = String(body.africellMoneyNumber ?? '').trim();

    let orangeMoneyNumber = '';
    if (rawOrange) {
      const formatted = formatSaloneMomoNumber(rawOrange);
      if (!formatted) {
        res.status(400).json({
          error: 'Orange Money number must be a valid 9-digit Sierra Leone number (e.g. 076 412 890).',
        });
        return;
      }
      orangeMoneyNumber = formatted;
    }

    let africellMoneyNumber = '';
    if (rawAfricell) {
      const formatted = formatSaloneMomoNumber(rawAfricell);
      if (!formatted) {
        res.status(400).json({
          error: 'Africell Money number must be a valid 9-digit Sierra Leone number (e.g. 077 510 220).',
        });
        return;
      }
      africellMoneyNumber = formatted;
    }

    db.merchantConfig.accountName = accountName;
    db.merchantConfig.orangeMoneyNumber = orangeMoneyNumber;
    db.merchantConfig.africellMoneyNumber = africellMoneyNumber;
    db.merchantConfig.updatedAt = new Date().toISOString();
    saveDb(db);

    res.json({
      merchant: getEffectiveMerchantConfig(db),
    });
  });

  app.post('/api/admin/payments/:id/approve', requireAdmin, (req, res) => {
    const txId = String(req.params.id ?? '').trim();
    const db = readDb();
    const tx = db.transactions.find((t) => t.id === txId);
    if (!tx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    if (tx.status !== 'submitted' && tx.status !== 'pending') {
      res.status(400).json({ error: `Transaction is already ${tx.status}.` });
      return;
    }

    const user = db.users.find((u) => u.id === tx.userId);
    if (!user) {
      res.status(404).json({ error: 'Student account not found.' });
      return;
    }

    const durationMs =
      tx.planId === 'monthly' ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
    const activeBase =
      user.planExpiresAt && user.planExpiresAt > Date.now()
        ? user.planExpiresAt
        : Date.now();
    const expiresAt = activeBase + durationMs;

    const effectivePlanId: PlanId =
      user.activePlanId === 'monthly' &&
      user.planExpiresAt &&
      user.planExpiresAt > Date.now()
        ? 'monthly'
        : tx.planId;
    const effectivePlanName =
      effectivePlanId === 'monthly' ? 'Monthly Premium' : 'Daily Pass';

    user.activePlanId = effectivePlanId;
    user.activePlanName = effectivePlanName;
    user.planExpiresAt = expiresAt;

    tx.status = 'success';
    tx.verifiedAt = new Date().toISOString();
    tx.validUntilLabel = formatPlanValidUntil(effectivePlanId, expiresAt);
    saveDb(db);

    res.json({
      ok: true,
      transaction: {
        ...toReceipt(tx),
        id: tx.id,
        userId: tx.userId,
        amountLe: tx.amountLe,
        studentName: user.fullName,
        studentContact: user.contact,
      },
    });
  });

  app.post('/api/admin/payments/:id/reject', requireAdmin, (req, res) => {
    const txId = String(req.params.id ?? '').trim();
    const reason = String(
      (req.body as { reason?: string }).reason ?? ''
    ).trim().slice(0, 300);

    const db = readDb();
    const tx = db.transactions.find((t) => t.id === txId);
    if (!tx) {
      res.status(404).json({ error: 'Transaction not found.' });
      return;
    }
    if (tx.status !== 'submitted' && tx.status !== 'pending') {
      res.status(400).json({ error: `Transaction is already ${tx.status}.` });
      return;
    }

    const user = db.users.find((u) => u.id === tx.userId);
    tx.status = 'failed';
    tx.failureReason =
      reason ||
      'Transfer SMS reference could not be matched in the merchant Mobile Money wallet.';
    tx.verifiedAt = new Date().toISOString();
    tx.validUntilLabel = 'Not Activated';
    saveDb(db);

    res.json({
      ok: true,
      transaction: {
        ...toReceipt(tx),
        id: tx.id,
        userId: tx.userId,
        amountLe: tx.amountLe,
        studentName: user?.fullName || 'Unknown Student',
        studentContact: user?.contact || '',
      },
    });
  });

  // Unknown API routes return JSON 404 (Express 4 wildcard)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  // Ensure API errors always return JSON instead of HTML error pages
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith('/api')) {
      if (err instanceof SyntaxError && 'status' in err) {
        res.status(400).json({ error: 'Invalid request data.' });
        return;
      }
      res.status(500).json({ error: 'Server error. Please try again.' });
      return;
    }
    next(err);
  });

  // ==================== VITE DEV / PROD STATIC SERVING ====================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `SALONEpassQUESTION full-stack server running on http://0.0.0.0:${PORT}`
    );
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught server exception:', err);
});

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
