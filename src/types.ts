export type ScreenId =
  | 'onboarding'
  | 'register'
  | 'login'
  | 'home'
  | 'quiz'
  | 'subjects'
  | 'videos'
  | 'subscription'
  | 'payment-status'
  | 'admin';

export type ExamType = 'BECE' | 'WASSCE';
export type PreferredLang = 'English' | 'Krio' | 'Both';
export type OptionLetter = 'A' | 'B' | 'C' | 'D';
export type QuizMode = 'subject' | 'daily-challenge' | 'mock-exam';
export type PaymentProvider = 'Orange Money' | 'Africell Money';
export type PaymentOutcome = 'success' | 'failed';
export type PlanId = 'monthly' | 'daily' | 'free';

export interface StudentProfile {
  id?: string;
  fullName: string;
  contact: string;
  schoolName: string;
  examType: ExamType;
  preferredLang: PreferredLang;
  activePlanId: PlanId;
  activePlanName: string;
  planValidUntil: string;
  planExpiresAt?: number | null;
  hasPaidAccess?: boolean;
  streakDays?: number;
}

export interface SubjectItem {
  id: string;
  name: string;
  exam: ExamType;
  questionCount: number;
  category: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  progress: number;
  icon: 'calculate' | 'menu_book' | 'biotech' | 'science' | 'bolt' | 'analytics' | 'public' | 'storefront' | 'gavel' | 'eco';
  accentTone: 'primary' | 'secondary' | 'success' | 'tertiary';
}

export interface PastQuestion {
  id: string;
  exam: ExamType;
  subjectId: string;
  subjectName: string;
  topic: string;
  year: number;
  paper: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  questionText: string;
  options: Record<OptionLetter, string>;
  correctOption: OptionLetter;
  englishExplanation: string;
  krioExplanation: string;
  relatedVideoId: string;
}

export interface QuizQuestionPublic {
  id: string;
  exam: ExamType;
  subjectId: string;
  subjectName: string;
  topic: string;
  year: number;
  paper: string;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  questionText: string;
  options: Record<OptionLetter, string>;
  relatedVideoId: string;
}

export interface QuizCheckResult {
  questionId: string;
  choice: OptionLetter;
  isCorrect: boolean;
  correctOption: OptionLetter;
  englishExplanation: string;
  krioExplanation: string;
}

export interface QuestionsApiResponse {
  unlocked: boolean;
  activePlanId: PlanId;
  activePlanName: string;
  planValidUntil: string;
  totalBankCount: number;
  totalScopeBankCount: number;
  totalSelectedSubjectCount: number;
  totalMatching: number;
  unlockedCount: number;
  lockedCount: number;
  freePreviewTotal: number;
  yearCounts: Record<number, number>;
  subjectCounts: Record<string, number>;
  questions: PastQuestion[];
}

export interface VideoCaptionCue {
  atSeconds: number;
  english: string;
  krio: string;
  boardTitle?: string;
  boardLines?: string[];
}

export interface VideoLesson {
  id: string;
  title: string;
  category: 'Mathematics in Krio' | 'English in Krio' | 'Science in Krio';
  subjectId: string;
  teacher: string;
  examLabel: string;
  durationSeconds: number;
  durationLabel: string;
  progress: number;
  thumbnailUrl?: string;
  relatedQuestionIds: string[];
  captions: VideoCaptionCue[];
  locked?: boolean;
}

export interface VideosApiResponse {
  unlocked: boolean;
  totalCount: number;
  unlockedCount: number;
  lockedCount: number;
  lessons: VideoLesson[];
}

export interface SubscriptionPlan {
  id: PlanId;
  name: string;
  priceLabel: string;
  priceAmount: number;
  periodLabel: string;
  popular?: boolean;
  summary: string;
  features: string[];
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  targetScreen: ScreenId;
  unread: boolean;
  tone: 'primary' | 'surface' | 'tertiary';
}

export interface PaymentReceipt {
  id?: string;
  planName: string;
  planId: PlanId;
  amountLabel: string;
  provider: PaymentProvider;
  phoneNumber: string;
  merchantAccountName?: string;
  merchantPhoneNumber?: string;
  smsReference?: string;
  reference: string;
  validUntil: string;
  outcome: PaymentOutcome;
  status?: 'pending' | 'submitted' | PaymentOutcome;
  failureReason?: string;
  createdAt?: string;
  submittedAt?: string;
}

export interface MerchantPayoutInfo {
  configured: boolean;
  accountName: string;
  orangeMoneyNumber: string;
  africellMoneyNumber: string;
}

export interface AdminTransactionItem extends PaymentReceipt {
  id: string;
  userId: string;
  studentName: string;
  studentContact: string;
  amountLe: number;
}

export interface QuizAttemptSummary {
  id: string;
  mode: string;
  exam: ExamType;
  subjectId: string | null;
  score: number;
  total: number;
  createdAt: string;
}

export interface UserProgressState {
  answeredMap: Record<string, OptionLetter>;
  correctIds: string[];
  bookmarkedIds: string[];
  savedVideoIds: string[];
  quizHistory: QuizAttemptSummary[];
}
