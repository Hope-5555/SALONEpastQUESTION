import {
  AdminTransactionItem,
  ExamType,
  MerchantPayoutInfo,
  OptionLetter,
  PaymentProvider,
  PaymentReceipt,
  PlanId,
  PreferredLang,
  QuestionsApiResponse,
  QuizCheckResult,
  QuizMode,
  QuizQuestionPublic,
  StudentProfile,
  UserProgressState,
  VideosApiResponse,
} from '../types';

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 15000);

  let res: Response;
  try {
    res = await fetch(url, {
      ...options,
      headers,
      credentials: 'same-origin',
      signal: options.signal ?? controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error(
        'Request timed out. Please check your internet connection and try again.'
      );
    }
    throw new Error(
      'Unable to reach the server. Please check your internet connection and try again.'
    );
  } finally {
    window.clearTimeout(timeoutId);
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
  } & T;

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function isValidContactInput(contact: string): boolean {
  const trimmed = contact.trim();
  if (!trimmed) return false;
  if (trimmed.includes('@')) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
  }
  if (!/^[+\d\s\-().]+$/.test(trimmed)) {
    return false;
  }
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15;
}

export interface AuthPayload {
  token?: string;
  user: StudentProfile;
  progress: UserProgressState;
  transactions: PaymentReceipt[];
}

export async function apiRegister(params: {
  fullName: string;
  contact: string;
  schoolName: string;
  examType: ExamType;
  preferredLang: PreferredLang;
  password: string;
}): Promise<AuthPayload> {
  const data = await apiRequest<AuthPayload>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  if (data.token) {
    setAuthToken(data.token);
  }
  return data;
}

export async function apiLogin(params: {
  contact: string;
  password: string;
}): Promise<AuthPayload> {
  const data = await apiRequest<AuthPayload>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  if (data.token) {
    setAuthToken(data.token);
  }
  return data;
}

export async function apiLogout(): Promise<void> {
  setAuthToken(null);
  await fetch('/api/auth/logout', {
    method: 'POST',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
    credentials: 'same-origin',
  }).catch(() => {});
}

export async function apiGetMe(): Promise<AuthPayload> {
  return apiRequest<AuthPayload>('/api/auth/me');
}

export async function apiUpdateProfile(updates: {
  fullName?: string;
  schoolName?: string;
  examType?: ExamType;
  preferredLang?: PreferredLang;
}): Promise<{ user: StudentProfile }> {
  return apiRequest<{ user: StudentProfile }>('/api/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
}

export async function apiFetchQuestions(params: {
  exam: 'ALL' | ExamType;
  subjectIds: string[] | 'ALL';
  year: number | 'ALL';
  paper: string;
  q: string;
}): Promise<QuestionsApiResponse> {
  const qs = new URLSearchParams();
  qs.set('exam', params.exam);
  qs.set(
    'subjectIds',
    params.subjectIds === 'ALL' ? 'ALL' : params.subjectIds.join(',')
  );
  qs.set('year', String(params.year));
  qs.set('paper', params.paper);
  if (params.q.trim()) {
    qs.set('q', params.q.trim());
  }
  return apiRequest<QuestionsApiResponse>(`/api/questions?${qs.toString()}`);
}

export interface QuizFetchResponse {
  unlocked: boolean;
  mode: QuizMode;
  exam: ExamType;
  subjectId: string | null;
  totalAvailableInSet: number;
  questions: QuizQuestionPublic[];
}

export async function apiFetchQuiz(params: {
  mode: QuizMode;
  exam: ExamType;
  subjectId: string | null;
}): Promise<QuizFetchResponse> {
  const qs = new URLSearchParams();
  qs.set('mode', params.mode);
  qs.set('exam', params.exam);
  if (params.subjectId) {
    qs.set('subjectId', params.subjectId);
  }
  return apiRequest<QuizFetchResponse>(`/api/quiz?${qs.toString()}`);
}

export async function apiCheckQuizAnswer(params: {
  questionId: string;
  choice: OptionLetter;
}): Promise<QuizCheckResult> {
  return apiRequest<QuizCheckResult>('/api/quiz/check', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function apiCompleteQuiz(params: {
  mode: QuizMode;
  exam: ExamType;
  subjectId: string | null;
  score: number;
  total: number;
}): Promise<{ saved: boolean; progress?: UserProgressState }> {
  return apiRequest<{ saved: boolean; progress?: UserProgressState }>(
    '/api/quiz/complete',
    {
      method: 'POST',
      body: JSON.stringify(params),
    }
  );
}

export async function apiAnswerPastQuestion(params: {
  questionId: string;
  choice: OptionLetter;
}): Promise<{ isCorrect: boolean; progress: UserProgressState }> {
  return apiRequest<{ isCorrect: boolean; progress: UserProgressState }>(
    '/api/progress/answer',
    {
      method: 'POST',
      body: JSON.stringify(params),
    }
  );
}

export async function apiToggleBookmark(
  questionId: string
): Promise<{ bookmarkedIds: string[] }> {
  return apiRequest<{ bookmarkedIds: string[] }>('/api/progress/bookmark', {
    method: 'POST',
    body: JSON.stringify({ questionId }),
  });
}

export async function apiToggleSavedVideo(
  videoId: string
): Promise<{ savedVideoIds: string[] }> {
  return apiRequest<{ savedVideoIds: string[] }>('/api/progress/video', {
    method: 'POST',
    body: JSON.stringify({ videoId }),
  });
}

export async function apiGetMerchantInfo(): Promise<MerchantPayoutInfo> {
  return apiRequest<MerchantPayoutInfo>('/api/payments/merchant');
}

export async function apiCheckoutPayment(params: {
  planId: PlanId;
  provider: PaymentProvider;
  phoneNumber: string;
}): Promise<
  | { immediate: true; user: StudentProfile }
  | { immediate: false; transaction: PaymentReceipt }
> {
  return apiRequest('/api/payments/checkout', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function apiSubmitTransfer(params: {
  transactionId: string;
  smsReference: string;
}): Promise<{
  receipt: PaymentReceipt;
  user: StudentProfile;
  transactions: PaymentReceipt[];
}> {
  return apiRequest('/api/payments/submit-transfer', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function apiCancelPayment(transactionId: string): Promise<{
  receipt: PaymentReceipt;
  user: StudentProfile;
  transactions: PaymentReceipt[];
}> {
  return apiRequest('/api/payments/cancel', {
    method: 'POST',
    body: JSON.stringify({ transactionId }),
  });
}

export async function apiFetchVideos(): Promise<VideosApiResponse> {
  return apiRequest<VideosApiResponse>('/api/videos');
}

// ==================== MERCHANT ADMIN API ====================
let adminToken: string | null = null;

async function adminRequest<T>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  if (adminToken) {
    headers.set('X-Admin-Token', adminToken);
  }
  return apiRequest<T>(url, {
    ...options,
    headers,
  });
}

export interface AdminStatusResponse {
  adminClaimed: boolean;
  usingEnvPasscode: boolean;
  authenticated: boolean;
  showAdminEntry?: boolean;
}

export interface AdminMerchantResponse extends MerchantPayoutInfo {
  lockedByEnv: {
    accountName: boolean;
    orangeMoneyNumber: boolean;
    africellMoneyNumber: boolean;
  };
}

export async function apiAdminStatus(): Promise<AdminStatusResponse> {
  return adminRequest<AdminStatusResponse>('/api/admin/status');
}

export async function apiAdminClaim(params: {
  passcode: string;
  accountName: string;
  orangeMoneyNumber: string;
  africellMoneyNumber: string;
}): Promise<{ adminToken: string; merchant: AdminMerchantResponse }> {
  const res = await adminRequest<{
    adminToken: string;
    merchant: AdminMerchantResponse;
  }>('/api/admin/claim', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  adminToken = res.adminToken;
  return res;
}

export async function apiAdminLogin(
  passcode: string
): Promise<{ adminToken: string }> {
  const res = await adminRequest<{ adminToken: string }>('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ passcode }),
  });
  adminToken = res.adminToken;
  return res;
}

export async function apiAdminLogout(): Promise<void> {
  adminToken = null;
  await fetch('/api/admin/logout', {
    method: 'POST',
    headers: { 'X-Requested-With': 'XMLHttpRequest' },
    credentials: 'same-origin',
  }).catch(() => {});
}

export async function apiAdminGetOverview(): Promise<{
  merchant: AdminMerchantResponse;
  transactions: AdminTransactionItem[];
}> {
  return adminRequest('/api/admin/overview');
}

export async function apiAdminUpdateMerchant(params: {
  accountName: string;
  orangeMoneyNumber: string;
  africellMoneyNumber: string;
}): Promise<{ merchant: AdminMerchantResponse }> {
  return adminRequest('/api/admin/merchant', {
    method: 'PATCH',
    body: JSON.stringify(params),
  });
}

export async function apiAdminApprovePayment(transactionId: string): Promise<{
  ok: boolean;
  transaction: AdminTransactionItem;
}> {
  return adminRequest(`/api/admin/payments/${encodeURIComponent(transactionId)}/approve`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function apiAdminRejectPayment(
  transactionId: string,
  reason: string
): Promise<{
  ok: boolean;
  transaction: AdminTransactionItem;
}> {
  return adminRequest(`/api/admin/payments/${encodeURIComponent(transactionId)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}


