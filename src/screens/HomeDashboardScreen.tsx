import { useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Calculator,
  CalendarDays,
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  PieChart,
  Play,
  Quote,
  Timer,
  TrendingUp,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import {
  APP_IMAGES,
  TOTAL_PAST_QUESTIONS_COUNT,
  WEEKLY_TIMETABLE,
} from '../data/saloneData';
import {
  NotificationItem,
  QuizMode,
  ScreenId,
  StudentProfile,
} from '../types';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { SafeImage } from '../components/SafeImage';

interface HomeDashboardScreenProps {
  student: StudentProfile;
  isAuthenticated: boolean;
  completedCount: number;
  quizAverage: number;
  streakDays: number;
  syllabusProgress: number;
  notifications: NotificationItem[];
  onDismissNotification: (id: string) => void;
  onStartQuiz: (opts?: { subjectId?: string; mode?: QuizMode }) => void;
  onOpenSubjectPastQuestions: (subjectId?: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export function HomeDashboardScreen({
  student,
  isAuthenticated,
  completedCount,
  quizAverage,
  streakDays,
  syllabusProgress,
  notifications,
  onDismissNotification,
  onStartQuiz,
  onOpenSubjectPastQuestions,
  onNavigate,
}: HomeDashboardScreenProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [timetableOpen, setTimetableOpen] = useState(false);

  const firstName = isAuthenticated
    ? student.fullName.trim().split(' ')[0] || 'Scholar'
    : 'Scholar';
  const unreadCount = notifications.filter((n) => n.unread).length;
  const classLabel = student.examType === 'WASSCE' ? 'SSS 3' : 'JSS 3';
  const hasPaid = Boolean(student.hasPaidAccess);

  return (
    <div className="flex flex-col">
      {/* Top Header */}
      <header className="px-4 lg:px-0 pt-4 pb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <SafeImage
            src={APP_IMAGES.studentAvatar}
            alt={isAuthenticated ? student.fullName : 'Student avatar'}
            className="w-11 h-11 rounded-full object-cover border-2 border-light-primary shrink-0"
          />
          <div className="min-w-0">
            <p className="font-body text-xs text-light-on-surface-variant truncate">
              Welcome, {firstName}!
            </p>
            <h1 className="font-headline text-base lg:text-lg font-bold text-light-on-surface truncate">
              SALONEpassQUESTION
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span
            className={`hidden sm:inline-flex items-center gap-1 font-label text-xs font-bold px-2.5 py-1 rounded-md ${
              hasPaid
                ? 'bg-light-success-container text-light-on-success-container'
                : 'bg-light-tertiary-container text-light-on-tertiary-container'
            }`}
          >
            {hasPaid ? (
              <>
                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{student.activePlanName}</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Free Preview</span>
              </>
            )}
          </span>
          <PWAInstallButton variant="header" />
          {!isAuthenticated && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="min-h-[40px] px-2.5 sm:px-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-xs font-bold hover:border-bright-blue whitespace-nowrap"
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="min-h-[40px] px-2.5 sm:px-3 rounded-lg bg-light-primary text-light-on-primary font-label text-xs font-bold hover:bg-light-secondary whitespace-nowrap"
              >
                Register
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label={`Notifications (${unreadCount} unread)`}
            className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:border-bright-blue"
          >
            <Bell className="w-5 h-5" aria-hidden="true" />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-full bg-light-error text-light-on-error font-label text-[11px] font-bold tabular-nums"
              >
                {unreadCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Expandable Notifications Drawer */}
      {notifOpen && (
        <section
          aria-label="Notifications"
          className="mx-4 lg:mx-0 mb-4 p-4 rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant shadow-sm flex flex-col gap-3"
        >
          <div className="flex items-center justify-between">
            <span className="font-title text-sm font-bold text-light-on-surface">
              Study Notifications
            </span>
            <button
              type="button"
              onClick={() => setNotifOpen(false)}
              className="min-h-[36px] px-2 font-label text-xs font-semibold text-light-secondary hover:underline"
            >
              Close
            </button>
          </div>
          {notifications.length === 0 ? (
            <p className="font-body text-xs text-light-on-surface-variant">
              You are all caught up for today!
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {notifications.map((item) => (
                <div
                  key={item.id}
                  className={`p-3 rounded-xl flex items-center justify-between gap-3 ${
                    item.tone === 'primary'
                      ? 'bg-light-primary-container text-light-on-primary-container'
                      : item.tone === 'tertiary'
                        ? 'bg-light-tertiary-container text-light-on-tertiary-container'
                        : 'bg-light-surface text-light-on-surface'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onDismissNotification(item.id);
                      setNotifOpen(false);
                      onNavigate(item.targetScreen);
                    }}
                    className="text-left flex-1 min-w-0"
                  >
                    <p className="font-label text-xs font-bold">{item.title}</p>
                    <p className="font-body text-xs opacity-90">{item.body}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDismissNotification(item.id)}
                    aria-label={`Dismiss ${item.title}`}
                    className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-black/5 shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Main Content */}
      <main className="px-4 lg:px-0 flex flex-col gap-5">
        {/* Top Grid: Hero + Stats */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* Hero Welcome Card */}
          <section className="lg:col-span-6 rounded-2xl bg-light-primary text-light-on-primary p-5 lg:p-6 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-2">
              <span className="font-label text-xs font-bold text-golden-yellow">
                {student.examType} · {classLabel} · {TOTAL_PAST_QUESTIONS_COUNT} Verified Past Questions
              </span>
              <h2 className="font-headline text-2xl lg:text-[26px] font-bold leading-snug text-light-on-primary text-balance">
                View BECE &amp; WASSCE Past Papers &amp; Play Quizzes.
              </h2>
              <p className="font-body text-sm text-primary-90 text-pretty">
                {hasPaid
                  ? 'All 2019–2024 past paper questions with English & Krio solutions are unlocked on your account.'
                  : 'Preview 5 sample questions and play interactive quizzes free. Unlock all 252 past papers anytime with Mobile Money.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onOpenSubjectPastQuestions()}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-golden-yellow text-on-golden-yellow shadow-sm hover:bg-tertiary-90 font-label text-sm font-bold"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
                <span>{hasPaid ? 'Browse All Past Papers' : 'Past Papers'}</span>
              </button>
              <button
                type="button"
                onClick={() => onStartQuiz({ mode: 'daily-challenge' })}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-4 py-3 rounded-xl bg-white/15 text-light-on-primary hover:bg-white/25 font-label text-sm font-bold"
              >
                <span>Play Quiz</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* Dashboard Statistics (2x2 Grid) */}
          <section
            aria-label="Study statistics"
            className="lg:col-span-6 grid grid-cols-2 gap-3"
          >
            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 shadow-sm flex flex-col justify-between gap-1">
              <div className="flex items-center justify-between">
                <span className="font-label text-xs font-semibold text-light-on-surface-variant">
                  Answered
                </span>
                <CheckCircle2 className="w-[18px] h-[18px] text-light-secondary" aria-hidden="true" />
              </div>
              <p className="font-headline text-xl font-bold text-light-on-surface tabular-nums">
                {completedCount}
              </p>
              <p className="font-body text-xs text-light-success font-medium">
                {hasPaid ? 'Full bank active' : '5 free samples ready'}
              </p>
            </article>

            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 shadow-sm flex flex-col justify-between gap-1">
              <div className="flex items-center justify-between">
                <span className="font-label text-xs font-semibold text-light-on-surface-variant">
                  Quiz Average
                </span>
                <TrendingUp className="w-[18px] h-[18px] text-light-success" aria-hidden="true" />
              </div>
              <p className="font-headline text-xl font-bold text-light-on-surface tabular-nums">
                {quizAverage}%
              </p>
              <p className="font-body text-xs text-light-on-surface-variant">Target: 85%</p>
            </article>

            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 shadow-sm flex flex-col justify-between gap-1">
              <div className="flex items-center justify-between">
                <span className="font-label text-xs font-semibold text-light-on-surface-variant">
                  Study Streak
                </span>
                <Flame className="w-[18px] h-[18px] text-light-tertiary" aria-hidden="true" />
              </div>
              <p className="font-headline text-xl font-bold text-light-on-surface tabular-nums">
                {streakDays} {streakDays === 1 ? 'Day' : 'Days'}
              </p>
              <p className="font-body text-xs text-light-on-surface-variant">Keep going</p>
            </article>

            <article className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 shadow-sm flex flex-col justify-between gap-1">
              <div className="flex items-center justify-between">
                <span className="font-label text-xs font-semibold text-light-on-surface-variant">
                  Archive Access
                </span>
                <PieChart className="w-[18px] h-[18px] text-light-primary" aria-hidden="true" />
              </div>
              <p className="font-headline text-xl font-bold text-light-on-surface tabular-nums">
                {hasPaid ? '100%' : `${syllabusProgress}%`}
              </p>
              <div className="w-full h-1.5 rounded-full bg-light-surface-container overflow-hidden mt-0.5">
                <div
                  className="h-full bg-bright-blue rounded-full"
                  style={{ width: `${hasPaid ? 100 : syllabusProgress}%` }}
                />
              </div>
            </article>
          </section>
        </div>

        {/* Unlock Banner for Free Visitors */}
        {!hasPaid && (
          <section className="rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-light-tertiary-container text-light-on-tertiary-container flex items-center justify-center shrink-0">
                <Crown className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-title text-sm font-bold text-light-on-surface">
                  Unlock All {TOTAL_PAST_QUESTIONS_COUNT} Past Paper Questions (2019–2024)
                </p>
                <p className="font-body text-xs text-light-on-surface-variant">
                  Daily Pass (Le 5) or Monthly Premium (Le 25) via Orange Money or Africell Money
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('subscription')}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-xs font-bold hover:bg-light-secondary whitespace-nowrap"
            >
              Pay &amp; Unlock All
            </button>
          </section>
        )}

        {/* Quick Access Cards */}
        <section aria-label="Quick access" className="flex flex-col gap-2.5">
          <h2 className="font-headline text-lg font-bold text-light-on-surface">
            Quick Access
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <button
              type="button"
              onClick={() => onOpenSubjectPastQuestions()}
              className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-3.5 shadow-sm flex items-center gap-3 text-left hover:border-bright-blue"
            >
              <span className="w-10 h-10 rounded-lg bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-title text-sm font-bold text-light-on-surface truncate">
                  Past Questions
                </p>
                <p className="font-body text-xs text-light-on-surface-variant truncate">
                  2019–2024 Years
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onStartQuiz({ mode: 'daily-challenge' })}
              className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-3.5 shadow-sm flex items-center gap-3 text-left hover:border-bright-blue"
            >
              <span className="w-10 h-10 rounded-lg bg-light-tertiary-container text-light-on-tertiary-container flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-title text-sm font-bold text-light-on-surface truncate">
                  Daily Quiz
                </p>
                <p className="font-body text-xs text-light-on-surface-variant truncate">
                  {hasPaid ? '10 Questions' : '5 Free Questions'}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onStartQuiz({ mode: 'mock-exam' })}
              className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-3.5 shadow-sm flex items-center gap-3 text-left hover:border-bright-blue"
            >
              <span className="w-10 h-10 rounded-lg bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                <Timer className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-title text-sm font-bold text-light-on-surface truncate">
                  Mock Exam
                </p>
                <p className="font-body text-xs text-light-on-surface-variant truncate">
                  Timed Mode
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTimetableOpen((prev) => !prev)}
              className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-3.5 shadow-sm flex items-center gap-3 text-left hover:border-bright-blue"
            >
              <span className="w-10 h-10 rounded-lg bg-light-success-container text-light-on-success-container flex items-center justify-center shrink-0">
                <CalendarDays className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-title text-sm font-bold text-light-on-surface truncate">
                  Timetable
                </p>
                <p className="font-body text-xs text-light-on-surface-variant truncate">
                  Today: Math
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Expandable Study Timetable Drawer */}
        {timetableOpen && (
          <section
            aria-label="Weekly Study Timetable"
            className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 lg:p-5 shadow-sm flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-title text-base font-bold text-light-on-surface">
                  Weekly Study Timetable ({student.examType})
                </h3>
                <p className="font-body text-xs text-light-on-surface-variant">
                  Tap any day to jump straight into that subject&apos;s quiz
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTimetableOpen(false)}
                className="min-h-[36px] px-2.5 font-label text-xs font-semibold text-light-secondary hover:underline"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {WEEKLY_TIMETABLE.map((slot) => (
                <button
                  key={slot.day}
                  type="button"
                  onClick={() => {
                    setTimetableOpen(false);
                    onStartQuiz({ subjectId: slot.subjectId, mode: 'subject' });
                  }}
                  className="p-3 rounded-xl border border-light-outline-variant bg-light-surface text-left hover:border-bright-blue flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-xs font-bold text-light-primary">
                      {slot.day}
                    </span>
                    <span className="font-mono text-xs text-light-on-surface-variant tabular-nums">
                      {slot.duration}
                    </span>
                  </div>
                  <p className="font-body text-xs font-medium text-light-on-surface">
                    {slot.focus}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Daily Challenge & Continue Learning Split on Desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Daily Challenge */}
          <article className="lg:col-span-6 bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 lg:p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex flex-col gap-2">
              <header className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-label text-xs font-semibold text-light-secondary tabular-nums">
                    Interactive Quiz · {student.examType}
                  </span>
                  <h3 className="font-title text-lg font-bold text-light-on-surface mt-0.5">
                    Daily Mixed Challenge
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-golden-yellow text-on-golden-yellow font-label text-xs font-bold tabular-nums shrink-0">
                  +50 XP
                </span>
              </header>
              <p className="font-body text-sm text-light-on-surface-variant">
                Mixed {student.examType} questions across Mathematics, English, and Science with instant Krio explanations.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onStartQuiz({ mode: 'daily-challenge' })}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-sm font-bold hover:bg-light-secondary"
            >
              Start Daily Quiz
            </button>
          </article>

          {/* Continue Learning + Quote */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-4">
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-headline text-lg font-bold text-light-on-surface">
                  Past Paper Spotlight
                </h2>
                <button
                  type="button"
                  onClick={() => onOpenSubjectPastQuestions()}
                  className="font-label text-xs font-semibold text-light-secondary hover:underline"
                >
                  See all 13 subjects
                </button>
              </div>
              <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 shadow-sm flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="w-11 h-11 rounded-lg bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                    <Calculator className="w-[22px] h-[22px]" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-title text-base font-semibold text-light-on-surface truncate">
                      Mathematics ({student.examType} 2019–2024)
                    </p>
                    <p className="font-body text-xs text-light-on-surface-variant tabular-nums">
                      {student.examType === 'WASSCE'
                        ? '67 verified questions (26 in 2020 alone)'
                        : '22 verified BECE questions (12 in 2020)'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onOpenSubjectPastQuestions(
                      student.examType === 'WASSCE' ? 'wassce-math' : 'bece-math'
                    )
                  }
                  aria-label="Open Mathematics past questions"
                  className="w-11 h-11 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0 hover:bg-light-secondary"
                >
                  <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                </button>
              </div>
            </section>

            <section className="rounded-xl bg-light-tertiary-container border border-tertiary-90 p-4 flex items-start gap-3">
              <Quote
                className="w-[22px] h-[22px] text-light-on-tertiary-container shrink-0"
                aria-hidden="true"
              />
              <div>
                <p className="font-body text-sm text-light-on-tertiary-container italic">
                  &quot;Small steps every day build big results on exam day. Keep pushing, Salone scholar!&quot;
                </p>
                <p className="font-label text-[11px] font-semibold text-light-tertiary mt-1">
                  Quote of the Day
                </p>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
