import { useEffect, useState } from 'react';
import {
  AuthPayload,
  apiAdminStatus,
  apiAnswerPastQuestion,
  apiGetMe,
  apiLogout,
  apiToggleBookmark,
  apiToggleSavedVideo,
  apiUpdateProfile,
} from './api/client';
import { AppShell } from './components/AppShell';
import {
  INITIAL_NOTIFICATIONS,
  SUBJECTS_LIST,
  VIDEO_LESSONS,
} from './data/saloneData';
import { HomeDashboardScreen } from './screens/HomeDashboardScreen';
import { KrioVideosScreen } from './screens/KrioVideosScreen';
import { LoginScreen } from './screens/LoginScreen';
import { MerchantAdminScreen } from './screens/MerchantAdminScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { PaymentStatusScreen } from './screens/PaymentStatusScreen';
import { QuizScreen } from './screens/QuizScreen';
import { RegisterScreen } from './screens/RegisterScreen';
import { SubjectsPastQuestionsScreen } from './screens/SubjectsPastQuestionsScreen';
import { SubscriptionScreen } from './screens/SubscriptionScreen';
import {
  ExamType,
  NotificationItem,
  OptionLetter,
  PaymentReceipt,
  PreferredLang,
  QuizMode,
  ScreenId,
  StudentProfile,
} from './types';

const DEFAULT_GUEST_STUDENT: StudentProfile = {
  fullName: 'Guest Visitor',
  contact: '',
  schoolName: 'Sierra Leone Secondary School',
  examType: 'WASSCE',
  preferredLang: 'Both',
  activePlanId: 'free',
  activePlanName: 'Free Plan',
  planValidUntil: 'Forever',
  hasPaidAccess: false,
  streakDays: 1,
};

const ALL_SUBJECT_IDS = SUBJECTS_LIST.map((s) => s.id);

function isAdminUrlRequested(): boolean {
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  return (
    path === '/merchant-admin' ||
    path === '/merchant-admin/' ||
    hash === '#merchant-admin' ||
    hash === '#/merchant-admin'
  );
}

export default function App() {
  const [screen, setScreen] = useState<ScreenId>(() =>
    isAdminUrlRequested() ? 'admin' : 'home'
  );
  const [showAdminLink, setShowAdminLink] = useState(false);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [student, setStudent] = useState<StudentProfile>(DEFAULT_GUEST_STUDENT);
  const [selectedSubjectIds, setSelectedSubjectIds] =
    useState<string[]>(ALL_SUBJECT_IDS);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([]);
  const [savedVideoIds, setSavedVideoIds] = useState<string[]>([
    'vid-math-linear',
  ]);
  const [answeredMap, setAnsweredMap] = useState<Record<string, OptionLetter>>(
    {}
  );
  const [correctIds, setCorrectIds] = useState<string[]>([]);
  const [transactions, setTransactions] = useState<PaymentReceipt[]>([]);

  const [quizSubjectId, setQuizSubjectId] = useState<string | null>(null);
  const [quizMode, setQuizMode] = useState<QuizMode | null>(null);
  const [quizAutoStartSignal, setQuizAutoStartSignal] = useState(0);
  const [activeVideoId, setActiveVideoId] = useState<string>(
    VIDEO_LESSONS[0].id
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    INITIAL_NOTIFICATIONS
  );
  const [latestReceipt, setLatestReceipt] = useState<PaymentReceipt>({
    planName: 'Monthly Premium',
    planId: 'monthly',
    amountLabel: 'Le 25',
    provider: 'Orange Money',
    phoneNumber: '076 412 890',
    reference: 'OM-000000',
    validUntil: '30 Days',
    outcome: 'success',
  });

  const isAuthenticated = Boolean(student.id);
  const hasPaidAccess = Boolean(student.hasPaidAccess);

  const syncAdminLinkVisibility = async () => {
    try {
      const st = await apiAdminStatus();
      setShowAdminLink(Boolean(st.showAdminEntry));
    } catch {
      setShowAdminLink(false);
    }
  };

  const handleAuthSuccess = (payload: AuthPayload) => {
    setStudent(payload.user);
    setAnsweredMap(payload.progress.answeredMap ?? {});
    setCorrectIds(payload.progress.correctIds ?? []);
    setBookmarkedIds(payload.progress.bookmarkedIds ?? []);
    setSavedVideoIds(payload.progress.savedVideoIds ?? ['vid-math-linear']);
    setTransactions(payload.transactions ?? []);
    void syncAdminLinkVisibility();
  };

  const refreshStudentSession = async (): Promise<AuthPayload | null> => {
    try {
      const payload = await apiGetMe();
      handleAuthSuccess(payload);
      if (latestReceipt.id) {
        const updated = payload.transactions.find(
          (t) => t.id === latestReceipt.id
        );
        if (updated) {
          setLatestReceipt(updated);
        }
      }
      return payload;
    } catch {
      return null;
    }
  };

  // Hydrate persistent HttpOnly cookie session on page load / refresh
  useEffect(() => {
    let cancelled = false;
    void apiGetMe()
      .then((payload) => {
        if (!cancelled) {
          handleAuthSuccess(payload);
        }
      })
      .catch(() => {
        if (!cancelled) {
          void syncAdminLinkVisibility();
        }
      });

    const handleUrlChange = () => {
      if (isAdminUrlRequested()) {
        setScreen('admin');
      }
    };
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('hashchange', handleUrlChange);
    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      cancelled = true;
      window.removeEventListener('hashchange', handleUrlChange);
      window.removeEventListener('popstate', handleUrlChange);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const navigate = (nextScreen: ScreenId) => {
    if (nextScreen !== 'admin' && isAdminUrlRequested()) {
      window.history.replaceState(null, '', '/');
    }
    setScreen(nextScreen);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleSignOut = () => {
    void apiLogout();
    setStudent(DEFAULT_GUEST_STUDENT);
    setAnsweredMap({});
    setCorrectIds([]);
    setBookmarkedIds([]);
    setSavedVideoIds(['vid-math-linear']);
    setTransactions([]);
    void syncAdminLinkVisibility();
    navigate('home');
  };

  const handleSelectExam = (exam: ExamType) => {
    setStudent((prev) => ({ ...prev, examType: exam }));
    if (isAuthenticated) {
      void apiUpdateProfile({ examType: exam }).catch(() => {});
    }
  };

  const handleSelectLang = (lang: PreferredLang) => {
    setStudent((prev) => ({ ...prev, preferredLang: lang }));
    if (isAuthenticated) {
      void apiUpdateProfile({ preferredLang: lang }).catch(() => {});
    }
  };

  const handleStartQuiz = (opts?: { subjectId?: string; mode?: QuizMode }) => {
    setQuizSubjectId(opts?.subjectId ?? null);
    setQuizMode(opts?.mode ?? 'subject');
    setQuizAutoStartSignal((n) => n + 1);
    navigate('quiz');
  };

  const handleToggleSubjectSelection = (subjectId: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(subjectId)
        ? prev.filter((id) => id !== subjectId)
        : [...prev, subjectId]
    );
  };

  const handleToggleBookmark = (questionId: string) => {
    setBookmarkedIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId]
    );
    if (isAuthenticated) {
      void apiToggleBookmark(questionId)
        .then((res) => setBookmarkedIds(res.bookmarkedIds))
        .catch(() => {});
    }
  };

  const handleToggleSaveVideo = (videoId: string) => {
    setSavedVideoIds((prev) =>
      prev.includes(videoId)
        ? prev.filter((id) => id !== videoId)
        : [...prev, videoId]
    );
    if (isAuthenticated) {
      void apiToggleSavedVideo(videoId)
        .then((res) => setSavedVideoIds(res.savedVideoIds))
        .catch(() => {});
    }
  };

  const handleAnswerQuestion = (
    questionId: string,
    choice: OptionLetter,
    isCorrect: boolean
  ) => {
    setAnsweredMap((prev) => ({ ...prev, [questionId]: choice }));
    setCorrectIds((prev) => {
      const without = prev.filter((id) => id !== questionId);
      return isCorrect ? [...without, questionId] : without;
    });
    if (isAuthenticated) {
      void apiAnswerPastQuestion({ questionId, choice }).catch(() => {});
    }
  };

  const handlePaymentComplete = (result: {
    receipt: PaymentReceipt;
    user: StudentProfile;
    transactions: PaymentReceipt[];
  }) => {
    setLatestReceipt(result.receipt);
    setStudent(result.user);
    setTransactions(result.transactions);
    navigate('payment-status');
  };

  const answeredTotal = Object.keys(answeredMap).length;
  const quizAverage =
    answeredTotal > 0
      ? Math.round((correctIds.length / answeredTotal) * 100)
      : 0;
  const syllabusProgress = Math.min(
    100,
    Math.round((answeredTotal / 252) * 100)
  );

  if (screen === 'onboarding') {
    return (
      <OnboardingScreen
        selectedExam={student.examType}
        selectedLang={student.preferredLang}
        onSelectExam={handleSelectExam}
        onSelectLang={handleSelectLang}
        onNavigate={navigate}
      />
    );
  }

  if (screen === 'register') {
    return (
      <RegisterScreen
        student={student}
        onAuthSuccess={handleAuthSuccess}
        onNavigate={navigate}
      />
    );
  }

  if (screen === 'login') {
    return (
      <LoginScreen
        student={student}
        streakDays={student.streakDays ?? 1}
        onAuthSuccess={handleAuthSuccess}
        onNavigate={navigate}
      />
    );
  }

  if (screen === 'payment-status') {
    return (
      <PaymentStatusScreen
        receipt={latestReceipt}
        studentName={student.fullName}
        onRefreshStatus={async () => {
          await refreshStudentSession();
        }}
        onNavigate={navigate}
      />
    );
  }

  if (screen === 'admin') {
    return (
      <MerchantAdminScreen
        onNavigate={navigate}
        onRefreshStudentSession={async () => {
          await refreshStudentSession();
        }}
        onAdminSessionChange={syncAdminLinkVisibility}
      />
    );
  }

  return (
    <AppShell
      activeScreen={screen}
      onNavigate={navigate}
      student={student}
      isAuthenticated={isAuthenticated}
      showAdminLink={showAdminLink}
      onChangeExam={handleSelectExam}
      onSignOut={handleSignOut}
    >
      {isOffline && (
        <div
          role="status"
          className="mx-4 lg:mx-0 mt-3 mb-1 px-4 py-2.5 rounded-xl bg-light-tertiary-container text-light-on-tertiary-container font-body text-xs font-semibold text-center"
        >
          You are currently offline. Check your mobile data or Wi-Fi to load questions or submit payments.
        </div>
      )}
      {screen === 'home' && (
        <HomeDashboardScreen
          student={student}
          isAuthenticated={isAuthenticated}
          completedCount={answeredTotal}
          quizAverage={quizAverage}
          streakDays={student.streakDays ?? 1}
          syllabusProgress={syllabusProgress}
          notifications={notifications}
          onDismissNotification={(id) =>
            setNotifications((prev) => prev.filter((n) => n.id !== id))
          }
          onStartQuiz={handleStartQuiz}
          onOpenSubjectPastQuestions={(subjectId) => {
            if (subjectId) {
              setSelectedSubjectIds([subjectId]);
            } else {
              setSelectedSubjectIds(ALL_SUBJECT_IDS);
            }
            navigate('subjects');
          }}
          onNavigate={navigate}
        />
      )}

      {screen === 'quiz' && (
        <QuizScreen
          initialExam={student.examType}
          activePlanId={student.activePlanId}
          hasPaidAccess={hasPaidAccess}
          preferredLang={student.preferredLang}
          preselectedSubjectId={quizSubjectId}
          preselectedMode={quizMode}
          autoStartSignal={quizAutoStartSignal}
          bookmarkedIds={bookmarkedIds}
          answeredMap={answeredMap}
          onToggleBookmark={handleToggleBookmark}
          onAnswerQuestion={handleAnswerQuestion}
          onWatchRelatedVideo={(videoId) => {
            setActiveVideoId(videoId);
            navigate('videos');
          }}
          onChangeExam={handleSelectExam}
          onOpenSubscription={() => navigate('subscription')}
        />
      )}

      {screen === 'subjects' && (
        <SubjectsPastQuestionsScreen
          activeExam={student.examType}
          activePlanId={student.activePlanId}
          hasPaidAccess={hasPaidAccess}
          selectedSubjectIds={selectedSubjectIds}
          preferredLang={student.preferredLang}
          bookmarkedIds={bookmarkedIds}
          answeredMap={answeredMap}
          onChangeExam={handleSelectExam}
          onToggleSubject={handleToggleSubjectSelection}
          onSetSelectedSubjects={setSelectedSubjectIds}
          onToggleBookmark={handleToggleBookmark}
          onAnswerQuestion={handleAnswerQuestion}
          onStartSubjectQuiz={(subjectId) =>
            handleStartQuiz({ subjectId, mode: 'subject' })
          }
          onWatchRelatedVideo={(videoId) => {
            setActiveVideoId(videoId);
            navigate('videos');
          }}
          onOpenSubscription={() => navigate('subscription')}
        />
      )}

      {screen === 'videos' && (
        <KrioVideosScreen
          activeVideoId={activeVideoId}
          hasPaidAccess={hasPaidAccess}
          savedVideoIds={savedVideoIds}
          onSelectVideo={(videoId) => setActiveVideoId(videoId)}
          onToggleSaveVideo={handleToggleSaveVideo}
          onPracticeRelated={(subjectId) =>
            handleStartQuiz({ subjectId, mode: 'subject' })
          }
          onOpenSubscription={() => navigate('subscription')}
        />
      )}

      {screen === 'subscription' && (
        <SubscriptionScreen
          student={student}
          isAuthenticated={isAuthenticated}
          showAdminLink={showAdminLink}
          transactions={transactions}
          onAuthSuccess={handleAuthSuccess}
          onPaymentComplete={handlePaymentComplete}
          onActivateFreePlan={(user) => setStudent(user)}
          onRefreshSession={refreshStudentSession}
          onViewReceipt={(receipt) => {
            setLatestReceipt(receipt);
            navigate('payment-status');
          }}
          onSignOut={handleSignOut}
          onNavigate={navigate}
        />
      )}
    </AppShell>
  );
}
