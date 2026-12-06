import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crown,
  Languages,
  Play,
  RotateCcw,
  Search,
  Timer,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  apiCheckQuizAnswer,
  apiCompleteQuiz,
  apiFetchQuiz,
} from '../api/client';
import { SUBJECTS_LIST, VIDEO_LESSONS } from '../data/saloneData';
import {
  ExamType,
  OptionLetter,
  PlanId,
  PreferredLang,
  QuizCheckResult,
  QuizMode,
  QuizQuestionPublic,
  SubjectItem,
} from '../types';
import { SubjectGlyph } from '../components/ScreenIcon';

interface QuizScreenProps {
  initialExam: ExamType;
  activePlanId: PlanId;
  hasPaidAccess: boolean;
  preferredLang: PreferredLang;
  preselectedSubjectId: string | null;
  preselectedMode: QuizMode | null;
  autoStartSignal: number;
  bookmarkedIds: string[];
  answeredMap: Record<string, OptionLetter>;
  onToggleBookmark: (questionId: string) => void;
  onAnswerQuestion: (
    questionId: string,
    choice: OptionLetter,
    isCorrect: boolean
  ) => void;
  onWatchRelatedVideo: (videoId: string) => void;
  onChangeExam: (exam: ExamType) => void;
  onOpenSubscription: () => void;
}

const LETTERS: OptionLetter[] = ['A', 'B', 'C', 'D'];

const ACCENT_ICON_MAP: Record<SubjectItem['accentTone'], string> = {
  primary: 'bg-light-primary-container text-light-on-primary-container',
  secondary: 'bg-light-secondary-container text-light-on-secondary-container',
  success: 'bg-light-success-container text-light-on-success-container',
  tertiary: 'bg-light-tertiary-container text-light-on-tertiary-container',
};

const DIFFICULTY_TEXT_MAP: Record<SubjectItem['difficulty'], string> = {
  Foundational: 'text-light-success',
  Intermediate: 'text-light-tertiary',
  Advanced: 'text-light-error',
};

export function QuizScreen({
  initialExam,
  activePlanId,
  hasPaidAccess,
  preferredLang,
  preselectedSubjectId,
  preselectedMode,
  autoStartSignal,
  bookmarkedIds,
  answeredMap,
  onToggleBookmark,
  onAnswerQuestion,
  onWatchRelatedVideo,
  onChangeExam,
  onOpenSubscription,
}: QuizScreenProps) {
  const [activeExam, setActiveExam] = useState<ExamType>(initialExam);
  const [query, setQuery] = useState('');

  // Active quiz session state
  const [sessionActive, setSessionActive] = useState(false);
  const [sessionFinished, setSessionFinished] = useState(false);
  const [sessionMode, setSessionMode] = useState<QuizMode>('subject');
  const [sessionSubjectId, setSessionSubjectId] = useState<string | null>(null);
  const [sessionQuestions, setSessionQuestions] = useState<QuizQuestionPublic[]>([]);
  const [totalAvailableInSet, setTotalAvailableInSet] = useState(0);
  const [quizUnlocked, setQuizUnlocked] = useState(hasPaidAccess);
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [quizError, setQuizError] = useState('');

  const [questionIdx, setQuestionIdx] = useState(0);
  const [sessionAnswers, setSessionAnswers] = useState<Record<string, OptionLetter>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, QuizCheckResult>>({});
  const [checkingAnswer, setCheckingAnswer] = useState(false);
  const [explanationLang, setExplanationLang] =
    useState<PreferredLang>(preferredLang);
  const [mockSecondsLeft, setMockSecondsLeft] = useState(15 * 60);

  useEffect(() => {
    setActiveExam(initialExam);
  }, [initialExam]);

  const startQuizSession = async (opts: {
    mode: QuizMode;
    subjectId: string | null;
    examOverride?: ExamType;
  }) => {
    const examToUse = opts.examOverride ?? activeExam;
    if (opts.examOverride) {
      setActiveExam(opts.examOverride);
    }
    setSessionMode(opts.mode);
    setSessionSubjectId(opts.subjectId);
    setQuestionIdx(0);
    setSessionAnswers({});
    setFeedbackMap({});
    setSessionFinished(false);
    setMockSecondsLeft(15 * 60);
    setQuizError('');
    setLoadingQuiz(true);
    setSessionActive(true);

    try {
      const data = await apiFetchQuiz({
        mode: opts.mode,
        exam: examToUse,
        subjectId: opts.subjectId,
      });
      setSessionQuestions(data.questions);
      setTotalAvailableInSet(data.totalAvailableInSet);
      setQuizUnlocked(data.unlocked);
    } catch (err) {
      setQuizError(
        err instanceof Error ? err.message : 'Unable to start quiz.'
      );
      setSessionQuestions([]);
    } finally {
      setLoadingQuiz(false);
    }
  };

  useEffect(() => {
    if (autoStartSignal === 0) return;
    void startQuizSession({
      mode: preselectedMode ?? 'subject',
      subjectId: preselectedSubjectId,
      examOverride: initialExam,
    });
  }, [autoStartSignal]);

  useEffect(() => {
    if (!sessionActive || sessionFinished || sessionMode !== 'mock-exam') return;
    const timer = window.setInterval(() => {
      setMockSecondsLeft((prev) => {
        if (prev <= 1) {
          setSessionFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sessionActive, sessionFinished, sessionMode]);

  useEffect(() => {
    if (!sessionActive || !sessionFinished || sessionQuestions.length === 0) return;
    const correctCount = sessionQuestions.filter(
      (q) => feedbackMap[q.id]?.isCorrect
    ).length;
    void apiCompleteQuiz({
      mode: sessionMode,
      exam: activeExam,
      subjectId: sessionSubjectId,
      score: correctCount,
      total: sessionQuestions.length,
    }).catch(() => {});
  }, [sessionFinished]);

  const filteredSubjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SUBJECTS_LIST.filter((s) => {
      if (s.exam !== activeExam) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.difficulty.toLowerCase().includes(q)
      );
    });
  }, [activeExam, query]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // ==================== QUIZ RESULTS SUMMARY VIEW ====================
  if (sessionActive && sessionFinished) {
    const total = sessionQuestions.length;
    const correctCount = sessionQuestions.filter(
      (q) => feedbackMap[q.id]?.isCorrect
    ).length;
    const scorePct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const xpEarned = correctCount * 10 + 10;

    return (
      <div className="px-4 lg:px-0 pt-4 flex flex-col gap-5">
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSessionActive(false)}
            className="min-h-[44px] inline-flex items-center gap-2 font-label text-xs font-bold text-light-primary hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Quiz Center</span>
          </button>
          <span className="font-label text-xs font-bold text-light-secondary">
            {activeExam} Quiz Complete
          </span>
        </header>

        <section className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-6 shadow-sm flex flex-col items-center text-center gap-4">
          <div className="w-16 h-16 rounded-full bg-light-success-container text-light-success flex items-center justify-center">
            <Award className="w-8 h-8" aria-hidden="true" />
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-xs font-bold text-light-secondary tabular-nums">
              +{xpEarned} XP Earned
            </span>
            <h1 className="font-headline text-2xl font-bold text-light-on-surface tabular-nums">
              You Scored {correctCount} out of {total} ({scorePct}%)
            </h1>
            <p className="font-body text-sm text-light-on-surface-variant">
              {scorePct >= 75
                ? 'Strong work, Salone scholar! Keep building your exam confidence.'
                : 'Good practice! Review the Krio explanations below to lock in every topic.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-md pt-2">
            <button
              type="button"
              onClick={() =>
                void startQuizSession({
                  mode: sessionMode,
                  subjectId: sessionSubjectId,
                })
              }
              className="min-h-[48px] px-4 py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-sm font-bold flex items-center justify-center gap-2 hover:bg-light-secondary"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Retake Quiz</span>
            </button>
            <button
              type="button"
              onClick={() => setSessionActive(false)}
              className="min-h-[48px] px-4 py-2.5 rounded-xl bg-light-surface border border-light-outline-variant text-light-on-surface font-label text-sm font-bold hover:border-bright-blue"
            >
              All Quizzes
            </button>
          </div>

          {!quizUnlocked && totalAvailableInSet > total && (
            <div className="w-full max-w-md mt-2 p-3.5 rounded-xl bg-light-primary-container text-light-on-primary-container flex flex-wrap items-center justify-between gap-2 text-left">
              <p className="font-body text-xs">
                Want all <strong>{totalAvailableInSet}</strong> questions in this set plus full past papers?
              </p>
              <button
                type="button"
                onClick={onOpenSubscription}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-light-primary text-light-on-primary font-label text-xs font-bold whitespace-nowrap"
              >
                Unlock All
              </button>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="font-headline text-lg font-bold text-light-on-surface">
            Answer Review
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {sessionQuestions.map((q, idx) => {
              const fb = feedbackMap[q.id];
              const isCorrect = fb?.isCorrect;
              return (
                <article
                  key={q.id}
                  className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 shadow-sm flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-xs font-bold text-light-secondary">
                      Q{idx + 1} · {q.subjectName} ({q.year})
                    </span>
                    {fb ? (
                      <span
                        className={`inline-flex items-center gap-1 font-label text-xs font-bold ${
                          isCorrect ? 'text-light-success' : 'text-light-error'
                        }`}
                      >
                        {isCorrect ? (
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <XCircle className="w-4 h-4" aria-hidden="true" />
                        )}
                        {isCorrect ? 'Correct' : `Ans: ${fb.correctOption}`}
                      </span>
                    ) : (
                      <span className="font-label text-xs font-semibold text-light-on-surface-variant">
                        Not answered
                      </span>
                    )}
                  </div>
                  <p className="font-body text-xs text-light-on-surface font-medium">
                    {q.questionText}
                  </p>
                  {fb && (
                    <p className="font-body text-xs text-light-on-surface-variant">
                      {fb.krioExplanation}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // ==================== ACTIVE QUIZ RUNNER VIEW ====================
  if (sessionActive) {
    if (loadingQuiz) {
      return (
        <div className="px-4 lg:px-0 pt-6 flex flex-col gap-4">
          <div className="h-12 w-40 rounded-xl bg-light-surface-container animate-pulse" />
          <div className="h-64 rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant animate-pulse" />
        </div>
      );
    }

    if (quizError || sessionQuestions.length === 0) {
      return (
        <div className="px-4 lg:px-0 pt-6">
          <div className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-6 text-center flex flex-col items-center gap-3">
            <p className="font-title text-base font-bold text-light-on-surface">
              {quizError || 'No questions available for this quiz.'}
            </p>
            <button
              type="button"
              onClick={() => setSessionActive(false)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-xs font-bold"
            >
              Back to Quiz Center
            </button>
          </div>
        </div>
      );
    }

    const currentQuestion = sessionQuestions[questionIdx] ?? sessionQuestions[0];
    const userChoice = sessionAnswers[currentQuestion.id];
    const currentFeedback = feedbackMap[currentQuestion.id];
    const isBookmarked = bookmarkedIds.includes(currentQuestion.id);
    const relatedVideo =
      VIDEO_LESSONS.find((v) => v.id === currentQuestion.relatedVideoId) ??
      VIDEO_LESSONS[0];
    const progressPct = Math.round(
      ((questionIdx + 1) / Math.max(sessionQuestions.length, 1)) * 100
    );
    const currentScore = sessionQuestions.filter(
      (q) => feedbackMap[q.id]?.isCorrect
    ).length;

    const subjectObj = SUBJECTS_LIST.find((s) => s.id === sessionSubjectId);
    const sessionHeaderTitle =
      sessionMode === 'daily-challenge'
        ? quizUnlocked
          ? 'Daily 10-Question Quiz'
          : 'Daily 5-Question Free Quiz'
        : sessionMode === 'mock-exam'
          ? `Timed ${activeExam} Mock Quiz`
          : subjectObj
            ? `${subjectObj.name} Quiz`
            : `${activeExam} Quiz`;

    const handlePick = async (letter: OptionLetter) => {
      if (userChoice || checkingAnswer) return;
      setCheckingAnswer(true);
      try {
        const result = await apiCheckQuizAnswer({
          questionId: currentQuestion.id,
          choice: letter,
        });
        setSessionAnswers((prev) => ({
          ...prev,
          [currentQuestion.id]: letter,
        }));
        setFeedbackMap((prev) => ({
          ...prev,
          [currentQuestion.id]: result,
        }));
        onAnswerQuestion(currentQuestion.id, letter, result.isCorrect);
      } catch (err) {
        setQuizError(
          err instanceof Error ? err.message : 'Unable to score answer.'
        );
      } finally {
        setCheckingAnswer(false);
      }
    };

    return (
      <div className="flex flex-col">
        <header className="px-4 lg:px-0 pt-4 pb-3 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSessionActive(false)}
              className="min-h-[40px] inline-flex items-center gap-1.5 font-label text-xs font-bold text-light-primary hover:underline"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>All Quizzes</span>
            </button>

            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-light-on-surface bg-light-surface-container-lowest border border-light-outline-variant px-2.5 py-1 rounded-lg tabular-nums">
                Score: {currentScore}/{Object.keys(feedbackMap).length}
              </span>
              {sessionMode === 'mock-exam' && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-light-tertiary-container text-light-on-tertiary-container font-mono text-xs font-bold tabular-nums">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  {formatTimer(mockSecondsLeft)}
                </span>
              )}
              <button
                type="button"
                onClick={() => onToggleBookmark(currentQuestion.id)}
                aria-label={
                  isBookmarked ? 'Remove bookmark' : 'Bookmark question'
                }
                className={`w-10 h-10 rounded-full border flex items-center justify-center ${
                  isBookmarked
                    ? 'bg-light-primary-container border-light-primary text-light-primary'
                    : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface-variant'
                }`}
              >
                <Bookmark
                  className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-label text-xs font-bold text-light-secondary">
                {sessionHeaderTitle} · {currentQuestion.exam}{' '}
                {currentQuestion.year}
              </p>
              <h1 className="font-headline text-xl font-bold text-light-on-surface">
                {currentQuestion.topic}
              </h1>
            </div>
            {!quizUnlocked && totalAvailableInSet > sessionQuestions.length && (
              <button
                type="button"
                onClick={onOpenSubscription}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-golden-yellow text-on-golden-yellow font-label text-[11px] font-bold inline-flex items-center gap-1.5"
              >
                <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Free Sampler · Unlock {totalAvailableInSet} Sets</span>
              </button>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono font-medium text-light-on-surface tabular-nums">
                Question {questionIdx + 1} of {sessionQuestions.length}
              </span>
              <span className="font-label font-semibold text-light-tertiary">
                {currentQuestion.difficulty}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-light-surface-container overflow-hidden">
              <div
                className="h-full bg-bright-blue rounded-full transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </header>

        <main className="px-4 lg:px-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-6 flex flex-col gap-4">
            <section className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 lg:p-5 shadow-sm flex flex-col gap-4">
              <p className="font-body text-base font-medium leading-relaxed text-light-on-surface text-pretty">
                {currentQuestion.questionText}
              </p>

              <div className="flex flex-col gap-2.5">
                {LETTERS.map((letter) => {
                  const isRevealed = Boolean(currentFeedback);
                  const isCorrect =
                    currentFeedback?.correctOption === letter;
                  const isPicked = userChoice === letter;

                  let btnStyle =
                    'border border-light-outline-variant bg-light-surface-container-lowest hover:border-bright-blue text-light-on-surface';
                  if (isRevealed) {
                    if (isCorrect) {
                      btnStyle =
                        'border-2 border-light-success bg-light-success-container text-light-on-success-container font-bold';
                    } else if (isPicked) {
                      btnStyle =
                        'border-2 border-light-error bg-light-error-container text-light-on-error-container font-semibold';
                    }
                  }

                  return (
                    <button
                      key={letter}
                      type="button"
                      disabled={checkingAnswer}
                      onClick={() => void handlePick(letter)}
                      className={`w-full min-h-[48px] px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-left ${btnStyle}`}
                    >
                      <span className="font-body text-sm">
                        <strong className="font-label mr-2">{letter}.</strong>
                        {currentQuestion.options[letter]}
                      </span>
                      {isRevealed && isCorrect && (
                        <CheckCircle2
                          className="w-5 h-5 text-light-success shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      {isRevealed && isPicked && !isCorrect && (
                        <XCircle
                          className="w-5 h-5 text-light-error shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={questionIdx === 0}
                onClick={() => setQuestionIdx((prev) => Math.max(0, prev - 1))}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-sm font-bold flex items-center justify-center gap-1.5 disabled:opacity-40"
              >
                <ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (questionIdx + 1 < sessionQuestions.length) {
                    setQuestionIdx((prev) => prev + 1);
                  } else {
                    setSessionFinished(true);
                  }
                }}
                className="min-h-[48px] px-4 py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-sm font-bold flex items-center justify-center gap-1.5 hover:bg-light-secondary"
              >
                <span>
                  {questionIdx + 1 < sessionQuestions.length
                    ? 'Next Question'
                    : 'Finish Quiz'}
                </span>
                <ArrowRight className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right Explanation Panel */}
          <section className="lg:col-span-6 bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 lg:p-5 shadow-sm flex flex-col gap-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {currentFeedback ? (
                <span
                  role="status"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-label text-xs font-bold ${
                    currentFeedback.isCorrect
                      ? 'bg-light-success-container text-light-on-success-container'
                      : 'bg-light-error-container text-light-on-error-container'
                  }`}
                >
                  {currentFeedback.isCorrect
                    ? `Correct: ${currentFeedback.correctOption} (${currentQuestion.options[currentFeedback.correctOption]})`
                    : `Answer: ${currentFeedback.correctOption} (${currentQuestion.options[currentFeedback.correctOption]})`}
                </span>
              ) : (
                <span className="font-label text-xs font-semibold text-light-on-surface-variant">
                  Select A–D to score this question
                </span>
              )}

              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-light-surface-container">
                {(['Both', 'English', 'Krio'] as PreferredLang[]).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setExplanationLang(lang)}
                    className={`px-2.5 py-1 rounded-md font-label text-[11px] font-bold whitespace-nowrap ${
                      explanationLang === lang
                        ? 'bg-light-primary text-light-on-primary'
                        : 'text-light-on-surface-variant'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            {currentFeedback ? (
              <>
                {(explanationLang === 'English' ||
                  explanationLang === 'Both') && (
                  <div className="p-3.5 rounded-xl bg-light-surface flex flex-col gap-1">
                    <span className="font-label text-xs font-bold text-light-primary">
                      Simple English Explanation
                    </span>
                    <p className="font-body text-sm text-light-on-surface text-pretty">
                      {currentFeedback.englishExplanation}
                    </p>
                  </div>
                )}

                {(explanationLang === 'Krio' ||
                  explanationLang === 'Both') && (
                  <div className="p-3.5 rounded-xl bg-light-primary-container flex flex-col gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <Languages
                        className="w-[18px] h-[18px] text-light-on-primary-container"
                        aria-hidden="true"
                      />
                      <span className="font-label text-xs font-bold text-light-on-primary-container">
                        Krio Explanation
                      </span>
                    </div>
                    <p className="font-body text-sm text-light-on-primary-container text-pretty">
                      {currentFeedback.krioExplanation}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <div className="p-3.5 rounded-xl bg-light-surface border border-dashed border-light-outline-variant">
                <p className="font-body text-xs text-light-on-surface-variant">
                  Pick an option to check your answer and unlock the English &amp; Krio step-by-step walkthrough.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => onWatchRelatedVideo(relatedVideo.id)}
              className="p-3 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-between gap-3 hover:border-bright-blue text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                  <Play className="w-[18px] h-[18px] fill-current" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-label text-xs font-bold text-light-on-surface">
                    Watch Related Krio Video
                  </p>
                  <p className="font-body text-xs text-light-on-surface-variant truncate tabular-nums">
                    {relatedVideo.title} · {relatedVideo.durationLabel}
                  </p>
                </div>
              </div>
              <ChevronRight
                className="w-5 h-5 text-light-on-surface-variant shrink-0"
                aria-hidden="true"
              />
            </button>
          </section>
        </main>
      </div>
    );
  }

  // ==================== QUIZ HUB VIEW ====================
  return (
    <div className="flex flex-col">
      <header className="px-4 lg:px-0 pt-4 pb-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-headline text-2xl font-bold text-light-on-surface">
              Interactive Quizzes
            </h1>
            <p className="font-body text-xs sm:text-sm text-light-on-surface-variant">
              {hasPaidAccess || activePlanId !== 'free'
                ? 'Full subject quizzes, 10-question daily challenges & timed mock exams unlocked'
                : 'Play 5-question interactive sampler quizzes free, or upgrade for full subject banks'}
            </p>
          </div>
          {!hasPaidAccess && (
            <button
              type="button"
              onClick={onOpenSubscription}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-golden-yellow text-on-golden-yellow font-label text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Crown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unlock Full Quizzes</span>
            </button>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-light-surface-container sm:w-64 shrink-0"
            role="tablist"
            aria-label="Examination Type"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeExam === 'WASSCE'}
              onClick={() => {
                setActiveExam('WASSCE');
                onChangeExam('WASSCE');
              }}
              className={`min-h-[40px] px-3 rounded-lg font-label text-xs font-bold whitespace-nowrap ${
                activeExam === 'WASSCE'
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              WASSCE (8)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeExam === 'BECE'}
              onClick={() => {
                setActiveExam('BECE');
                onChangeExam('BECE');
              }}
              className={`min-h-[40px] px-3 rounded-lg font-label text-xs font-bold whitespace-nowrap ${
                activeExam === 'BECE'
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              BECE (5)
            </button>
          </div>

          <label className="flex-1 flex flex-col">
            <span className="sr-only">Search quizzes by subject</span>
            <div className="relative flex items-center">
              <span
                aria-hidden="true"
                className="absolute left-3.5 text-light-on-surface-variant flex items-center pointer-events-none"
              >
                <Search className="w-[18px] h-[18px]" />
              </span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Mathematics, Biology, Economics quiz..."
                className="w-full min-h-[48px] pl-11 pr-4 py-2.5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-body text-sm placeholder:text-light-outline focus:border-bright-blue focus:ring-2 focus:ring-light-primary-container focus:outline-none"
              />
            </div>
          </label>
        </div>
      </header>

      <main className="px-4 lg:px-0 flex flex-col gap-5 pt-1">
        {/* Featured Quick Quiz Modes */}
        <section
          aria-label="Featured quiz modes"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <button
            type="button"
            onClick={() =>
              void startQuizSession({ mode: 'daily-challenge', subjectId: null })
            }
            className="text-left rounded-2xl bg-light-primary text-light-on-primary p-4 shadow-sm flex items-center justify-between gap-3 hover:bg-light-secondary"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-11 h-11 rounded-xl bg-golden-yellow text-on-golden-yellow flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-title text-base font-bold truncate">
                  Daily {activeExam} Quiz
                </p>
                <p className="font-body text-xs text-primary-90 truncate">
                  {hasPaidAccess ? '10 Mixed Questions' : '5 Free Sampler Questions'} · Instant Krio walkthroughs
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() =>
              void startQuizSession({ mode: 'mock-exam', subjectId: null })
            }
            className="text-left rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-4 shadow-sm flex items-center justify-between gap-3 hover:border-bright-blue"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-11 h-11 rounded-xl bg-light-secondary-container text-light-on-secondary-container flex items-center justify-center shrink-0">
                <Timer className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-title text-base font-bold text-light-on-surface truncate">
                  Timed Mock Exam
                </p>
                <p className="font-body text-xs text-light-on-surface-variant truncate tabular-nums">
                  15:00 countdown · {activeExam} exam simulation
                </p>
              </div>
            </div>
            <ChevronRight
              className="w-5 h-5 text-light-on-surface-variant shrink-0"
              aria-hidden="true"
            />
          </button>
        </section>

        {/* Subject Quiz Cards */}
        <section aria-label="Subject quizzes" className="flex flex-col gap-3">
          <h2 className="font-headline text-lg font-bold text-light-on-surface">
            {activeExam} Subject Quizzes
          </h2>

          {filteredSubjects.length === 0 ? (
            <div className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-8 text-center flex flex-col items-center gap-2">
              <p className="font-title text-base font-bold text-light-on-surface">
                No quizzes found for &quot;{query}&quot;
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="mt-1 min-h-[44px] px-4 py-2 rounded-xl bg-light-primary-container text-light-on-primary-container font-label text-xs font-bold"
              >
                Clear Search
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredSubjects.map((subject) => {
                const answeredForSubject = Object.keys(answeredMap).filter((id) =>
                  id.includes(
                    subject.id.replace('wassce-', '').replace('bece-', '')
                  )
                ).length;

                return (
                  <button
                    key={subject.id}
                    type="button"
                    onClick={() =>
                      void startQuizSession({
                        mode: 'subject',
                        subjectId: subject.id,
                      })
                    }
                    className="text-left bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-4 shadow-sm flex flex-col justify-between gap-3 hover:border-bright-blue"
                  >
                    <div className="flex items-start justify-between gap-3 w-full">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
                            ACCENT_ICON_MAP[subject.accentTone]
                          }`}
                        >
                          <SubjectGlyph
                            icon={subject.icon}
                            className="w-[22px] h-[22px]"
                          />
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-title text-base font-semibold text-light-on-surface truncate">
                            {subject.name} Quiz
                          </h3>
                          <p className="font-body text-xs text-light-on-surface-variant tabular-nums">
                            {hasPaidAccess
                              ? `${subject.questionCount} Full Sets`
                              : `5 Free · ${subject.questionCount} Full`}{' '}
                            · {subject.category}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 w-full">
                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={`font-label font-semibold ${DIFFICULTY_TEXT_MAP[subject.difficulty]}`}
                        >
                          {subject.difficulty}
                        </span>
                        <span className="font-label font-bold text-light-primary tabular-nums">
                          {answeredForSubject > 0
                            ? `${answeredForSubject} answered`
                            : 'Play Quiz'}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-light-surface-container overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            subject.progress >= 75
                              ? 'bg-success-green'
                              : 'bg-bright-blue'
                          }`}
                          style={{ width: `${subject.progress}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
