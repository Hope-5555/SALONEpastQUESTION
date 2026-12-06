import { ReactNode } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Crown,
  GraduationCap,
  Home,
  Lock,
  LogIn,
  LogOut,
  PlayCircle,
  Unlock,
  User,
} from 'lucide-react';
import { APP_IMAGES } from '../data/saloneData';
import { ExamType, ScreenId, StudentProfile } from '../types';
import { PWAInstallButton } from './PWAInstallButton';
import { SafeImage } from './SafeImage';

interface AppShellProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  student: StudentProfile;
  isAuthenticated: boolean;
  showAdminLink?: boolean;
  onChangeExam: (exam: ExamType) => void;
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_ITEMS: { id: ScreenId; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'subjects', label: 'Past Papers', icon: BookOpen },
  { id: 'quiz', label: 'Quiz', icon: ClipboardCheck },
  { id: 'videos', label: 'Videos', icon: PlayCircle },
  { id: 'subscription', label: 'Unlock', icon: Crown },
];

export function AppShell({
  activeScreen,
  onNavigate,
  student,
  isAuthenticated,
  showAdminLink = false,
  onChangeExam,
  onSignOut,
  children,
}: AppShellProps) {
  const hasPaid = Boolean(student.hasPaidAccess);

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col lg:flex-row">
      {/* Desktop Sidebar Rail */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-light-surface-container-lowest border-r border-light-outline-variant p-5 justify-between">
        <div className="flex flex-col gap-6">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bright-blue rounded-lg p-1"
          >
            <div className="w-10 h-10 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm shrink-0">
              <GraduationCap className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="font-headline text-sm font-bold text-light-primary truncate">
                SALONEpassQUESTION
              </p>
              <p className="font-body text-xs text-light-on-surface-variant truncate">
                Sierra Leone Exam Prep
              </p>
            </div>
          </button>

          {/* Exam Track Switcher */}
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-xs font-semibold text-light-on-surface-variant px-1">
              Active Exam Track
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-light-surface-container">
              {(['WASSCE', 'BECE'] as ExamType[]).map((exam) => {
                const active = student.examType === exam;
                return (
                  <button
                    key={exam}
                    type="button"
                    onClick={() => onChangeExam(exam)}
                    className={`min-h-9 rounded-md font-label text-xs font-bold whitespace-nowrap ${
                      active
                        ? 'bg-light-primary text-light-on-primary shadow-sm'
                        : 'text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {exam}
                  </button>
                );
              })}
            </div>
          </div>

          <nav aria-label="Primary navigation" className="flex flex-col gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isCurrent =
                activeScreen === item.id ||
                (activeScreen === 'payment-status' && item.id === 'subscription');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-lg flex items-center justify-between gap-2 font-label text-sm font-semibold whitespace-nowrap text-left ${
                    isCurrent
                      ? 'bg-light-primary-container text-light-on-primary-container'
                      : 'text-light-on-surface-variant hover:bg-light-surface hover:text-light-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'subjects' && (
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        hasPaid
                          ? 'bg-light-success-container text-light-on-success-container'
                          : 'bg-light-tertiary-container text-light-on-tertiary-container'
                      }`}
                    >
                      {hasPaid ? (
                        <>
                          <Unlock className="w-3 h-3" aria-hidden="true" />
                          <span>Full</span>
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          <span>Preview</span>
                        </>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-light-outline-variant flex flex-col gap-3">
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <SafeImage
                src={APP_IMAGES.studentAvatar}
                alt={student.fullName}
                className="w-10 h-10 rounded-full object-cover border border-light-outline-variant shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-light-surface-container text-light-on-surface-variant flex items-center justify-center shrink-0">
                <User className="w-5 h-5" aria-hidden="true" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-title text-sm font-semibold text-light-on-surface truncate">
                {isAuthenticated ? student.fullName : 'Guest Visitor'}
              </p>
              <p className="font-body text-xs text-light-on-surface-variant truncate">
                {hasPaid ? student.activePlanName : 'Free Preview · 5 Samples'}
              </p>
            </div>
          </div>

          {isAuthenticated ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onNavigate('subscription')}
                className="min-h-[38px] px-2.5 rounded-lg bg-light-primary-container text-light-on-primary-container font-label text-xs font-bold whitespace-nowrap"
              >
                {hasPaid ? 'Plan Active' : 'Upgrade'}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[38px] px-2.5 rounded-lg border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface font-label text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="min-h-[38px] px-2.5 rounded-lg border border-light-outline-variant text-light-on-surface hover:border-bright-blue font-label text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log In</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="min-h-[38px] px-2.5 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-secondary font-label text-xs font-bold whitespace-nowrap"
              >
                Register
              </button>
            </div>
          )}

          <PWAInstallButton variant="sidebar" />

          {showAdminLink && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="w-full text-left px-2 py-1 font-label text-[11px] font-semibold text-light-primary hover:underline"
            >
              Merchant Payout Admin
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 pb-24 lg:pb-10">
        <div className="max-w-md mx-auto lg:max-w-5xl lg:px-8 lg:py-6">{children}</div>
      </div>

      {/* Mobile Shared 5-Tab Bottom Navigation */}
      <nav
        aria-label="Primary navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-light-surface-container-lowest/95 backdrop-blur-md border-t border-light-outline-variant"
      >
        <div className="max-w-md mx-auto grid grid-cols-5 h-[68px]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isCurrent =
              activeScreen === item.id ||
              (activeScreen === 'payment-status' && item.id === 'subscription');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isCurrent ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] ${
                  isCurrent
                    ? 'text-light-primary font-bold'
                    : 'text-light-on-surface-variant hover:text-light-primary font-semibold'
                }`}
              >
                <Icon
                  className="w-[22px] h-[22px]"
                  strokeWidth={isCurrent ? 2.4 : 1.9}
                  aria-hidden="true"
                />
                <span className="font-label text-[11px] leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
