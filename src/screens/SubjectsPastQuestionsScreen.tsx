import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpenCheck,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  Eye,
  EyeOff,
  FileText,
  Languages,
  Lock,
  Play,
  Plus,
  Search,
  Sparkles,
  Unlock,
  XCircle,
} from 'lucide-react';
import { apiFetchQuestions } from '../api/client';
import {
  AVAILABLE_YEARS,
  SUBJECTS_LIST,
  TOTAL_PAST_QUESTIONS_COUNT,
  VIDEO_LESSONS,
} from '../data/saloneData';
import {
  ExamType,
  OptionLetter,
  PlanId,
  PreferredLang,
  QuestionsApiResponse,
} from '../types';
import { SubjectGlyph } from '../components/ScreenIcon';

interface SubjectsPastQuestionsScreenProps {
  activeExam: ExamType;
  activePlanId: PlanId;
  hasPaidAccess: boolean;
  selectedSubjectIds: string[];
  preferredLang: PreferredLang;
  bookmarkedIds: string[];
  answeredMap: Record<string, OptionLetter>;
  onChangeExam: (exam: ExamType) => void;
  onToggleSubject: (subjectId: string) => void;
  onSetSelectedSubjects: (subjectIds: string[]) => void;
  onToggleBookmark: (questionId: string) => void;
  onAnswerQuestion: (
    questionId: string,
    choice: OptionLetter,
    isCorrect: boolean
  ) => void;
  onStartSubjectQuiz: (subjectId: string) => void;
  onWatchRelatedVideo: (videoId: string) => void;
  onOpenSubscription: () => void;
}

const LETTERS: OptionLetter[] = ['A', 'B', 'C', 'D'];

type PaperFilter = 'ALL' | 'Paper 1' | 'Paper 2' | 'Paper 3';
type ExamScope = 'ALL' | 'WASSCE' | 'BECE';

export function SubjectsPastQuestionsScreen({
  activeExam: _activeExam,
  activePlanId,
  hasPaidAccess,
  selectedSubjectIds,
  preferredLang,
  bookmarkedIds,
  answeredMap,
  onChangeExam,
  onToggleSubject,
  onSetSelectedSubjects,
  onToggleBookmark,
  onAnswerQuestion,
  onStartSubjectQuiz,
  onWatchRelatedVideo,
  onOpenSubscription,
}: SubjectsPastQuestionsScreenProps) {
  const [examScope, setExamScope] = useState<ExamScope>('ALL');
  const [selectedYear, setSelectedYear] = useState<number | 'ALL'>('ALL');
  const [paperFilter, setPaperFilter] = useState<PaperFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [revealAllSolutions, setRevealAllSolutions] = useState(false);
  const [expandedExplanations, setExpandedExplanations] = useState<
    Record<string, boolean>
  >({});
  const [explanationLang, setExplanationLang] =
    useState<PreferredLang>(preferredLang);

  const [apiData, setApiData] = useState<QuestionsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  const examSubjects = useMemo(
    () =>
      examScope === 'ALL'
        ? SUBJECTS_LIST
        : SUBJECTS_LIST.filter((s) => s.exam === examScope),
    [examScope]
  );

  const activeScopeSelectedIds = useMemo(() => {
    const validIds = examSubjects.map((s) => s.id);
    return selectedSubjectIds.filter((id) => validIds.includes(id));
  }, [examSubjects, selectedSubjectIds]);

  const isAllScopeSelected =
    activeScopeSelectedIds.length === examSubjects.length &&
    examSubjects.length > 0;

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(
      async () => {
        setLoading(true);
        setFetchError('');
        try {
          const res = await apiFetchQuestions({
            exam: examScope,
            subjectIds: isAllScopeSelected ? 'ALL' : activeScopeSelectedIds,
            year: selectedYear,
            paper: paperFilter,
            q: searchQuery,
          });
          if (!cancelled) {
            setApiData(res);
          }
        } catch (err) {
          if (!cancelled) {
            setFetchError(
              err instanceof Error
                ? err.message
                : 'Unable to load past paper questions.'
            );
          }
        } finally {
          if (!cancelled) {
            setLoading(false);
          }
        }
      },
      searchQuery ? 180 : 0
    );

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    examScope,
    isAllScopeSelected,
    activeScopeSelectedIds,
    selectedYear,
    paperFilter,
    searchQuery,
    activePlanId,
    hasPaidAccess,
  ]);

  const selectedSubjectLabel = useMemo(() => {
    const scopeName = examScope === 'ALL' ? 'BECE & WASSCE' : examScope;
    if (activeScopeSelectedIds.length === 0) return 'No subjects selected';
    if (isAllScopeSelected) {
      return `All ${scopeName} Subjects`;
    }
    if (activeScopeSelectedIds.length === 1) {
      const sub = examSubjects.find((s) => s.id === activeScopeSelectedIds[0]);
      return sub ? `${sub.exam} ${sub.name}` : scopeName;
    }
    return `${activeScopeSelectedIds.length} Selected ${scopeName} Subjects`;
  }, [examScope, activeScopeSelectedIds, examSubjects, isAllScopeSelected]);

  const toggleExplanation = (questionId: string) => {
    setExpandedExplanations((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  };

  const selectAllForScope = () => {
    if (examScope === 'ALL') {
      onSetSelectedSubjects(SUBJECTS_LIST.map((s) => s.id));
      return;
    }
    const otherExamIds = selectedSubjectIds.filter(
      (id) => !examSubjects.some((s) => s.id === id)
    );
    onSetSelectedSubjects([
      ...otherExamIds,
      ...examSubjects.map((s) => s.id),
    ]);
  };

  const handleSubjectChipClick = (subjectId: string) => {
    const isSoleSelected =
      activeScopeSelectedIds.length === 1 &&
      activeScopeSelectedIds[0] === subjectId;
    if (isSoleSelected) {
      selectAllForScope();
      return;
    }
    if (examScope === 'ALL') {
      onSetSelectedSubjects([subjectId]);
      return;
    }
    const otherExamIds = selectedSubjectIds.filter(
      (id) => !examSubjects.some((s) => s.id === id)
    );
    onSetSelectedSubjects([...otherExamIds, subjectId]);
  };

  const clearScopeSubjects = () => {
    if (examScope === 'ALL') {
      onSetSelectedSubjects([]);
      return;
    }
    const otherExamIds = selectedSubjectIds.filter(
      (id) => !examSubjects.some((s) => s.id === id)
    );
    onSetSelectedSubjects(otherExamIds);
  };

  const handleExamTabChange = (nextScope: ExamScope) => {
    setExamScope(nextScope);
    if (nextScope === 'WASSCE' || nextScope === 'BECE') {
      onChangeExam(nextScope);
      const nextExamIds = SUBJECTS_LIST.filter(
        (s) => s.exam === nextScope
      ).map((s) => s.id);
      const hasAny = selectedSubjectIds.some((id) => nextExamIds.includes(id));
      if (!hasAny) {
        onSetSelectedSubjects([...selectedSubjectIds, ...nextExamIds]);
      }
    } else if (selectedSubjectIds.length < SUBJECTS_LIST.length) {
      onSetSelectedSubjects(SUBJECTS_LIST.map((s) => s.id));
    }
  };

  const handleYearDropdownChange = (value: string) => {
    if (value === 'ALL') {
      setSelectedYear('ALL');
    } else {
      setSelectedYear(Number(value));
    }
  };

  const unlocked = apiData?.unlocked ?? hasPaidAccess;
  const totalScopeBankCount =
    apiData?.totalScopeBankCount ??
    (examScope === 'ALL'
      ? TOTAL_PAST_QUESTIONS_COUNT
      : SUBJECTS_LIST.filter((s) => s.exam === examScope).reduce(
          (acc, s) => acc + s.questionCount,
          0
        ));
  const totalMatching = apiData?.totalMatching ?? 0;
  const lockedCount = apiData?.lockedCount ?? 0;
  const questions = apiData?.questions ?? [];
  const yearCounts = apiData?.yearCounts ?? {};
  const subjectCounts = apiData?.subjectCounts ?? {};
  const focusedSubjectId =
    activeScopeSelectedIds.length === 1 ? activeScopeSelectedIds[0] : null;

  return (
    <div className="flex flex-col">
      {/* Header */}
      <header className="px-4 lg:px-0 pt-4 pb-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-headline text-2xl font-bold text-light-on-surface">
                Past Questions Archive
              </h1>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-label text-xs font-bold ${
                  unlocked
                    ? 'bg-light-success-container text-light-on-success-container'
                    : 'bg-light-tertiary-container text-light-on-tertiary-container'
                }`}
              >
                {unlocked ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>All {TOTAL_PAST_QUESTIONS_COUNT} Unlocked</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>5 Free Preview · Pay to Unlock All</span>
                  </>
                )}
              </span>
            </div>
            <p className="font-body text-xs sm:text-sm text-light-on-surface-variant tabular-nums mt-0.5">
              {unlocked
                ? `Complete ${examScope === 'ALL' ? 'BECE & WASSCE' : examScope} bank (${totalScopeBankCount} verified questions across 2019–2024)`
                : `Preview 5 free sample questions or unlock all ${totalScopeBankCount} ${examScope === 'ALL' ? 'BECE & WASSCE' : examScope} past questions (2019–2024)`}
            </p>
          </div>

          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-light-surface-container w-64 shrink-0"
            role="tablist"
            aria-label="Exam Syllabus"
          >
            {(['ALL', 'WASSCE', 'BECE'] as ExamScope[]).map((scope) => (
              <button
                key={scope}
                type="button"
                role="tab"
                aria-selected={examScope === scope}
                onClick={() => handleExamTabChange(scope)}
                className={`min-h-[38px] px-2 rounded-lg font-label text-xs font-bold whitespace-nowrap ${
                  examScope === scope
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {scope === 'ALL' ? 'All Exams' : scope}
              </button>
            ))}
          </div>
        </div>

        {/* 1. Subjects Selector Bar */}
        <section
          aria-label="Select subjects"
          className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 shadow-sm flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-title text-sm font-bold text-light-on-surface tabular-nums">
                {examScope === 'ALL'
                  ? 'All BECE & WASSCE Subjects'
                  : `${examScope} Subjects`}{' '}
                ({activeScopeSelectedIds.length} of {examSubjects.length} active)
              </h2>
              <p className="font-body text-xs text-light-on-surface-variant">
                Tap any subject to inspect its past papers, or use + / ✓ to combine multiple subjects
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAllForScope}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-light-primary-container text-light-on-primary-container font-label text-xs font-bold whitespace-nowrap"
              >
                Show All ({totalScopeBankCount})
              </button>
              <button
                type="button"
                onClick={clearScopeSubjects}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-light-surface border border-light-outline-variant text-light-on-surface font-label text-xs font-semibold whitespace-nowrap hover:border-bright-blue"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={selectAllForScope}
              aria-pressed={isAllScopeSelected}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl border flex items-center gap-2 font-label text-xs font-bold whitespace-nowrap ${
                isAllScopeSelected
                  ? 'bg-light-primary text-light-on-primary border-light-primary'
                  : 'bg-light-surface text-light-on-surface border-light-outline-variant hover:border-bright-blue'
              }`}
            >
              <span>All Subjects</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  isAllScopeSelected
                    ? 'text-golden-yellow'
                    : 'text-light-on-surface-variant'
                }`}
              >
                ({totalScopeBankCount})
              </span>
            </button>

            {examSubjects.map((sub) => {
              const isSelected = activeScopeSelectedIds.includes(sub.id);
              const isFocusedOnly =
                activeScopeSelectedIds.length === 1 &&
                activeScopeSelectedIds[0] === sub.id;
              const yearCount = subjectCounts[sub.id] ?? sub.questionCount;

              return (
                <div
                  key={sub.id}
                  className={`inline-flex items-center rounded-xl overflow-hidden border ${
                    isFocusedOnly
                      ? 'border-light-primary ring-2 ring-light-primary-container'
                      : 'border-light-outline-variant'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSubjectChipClick(sub.id)}
                    aria-pressed={isFocusedOnly}
                    title={`View ${sub.exam} ${sub.name} past questions`}
                    className={`min-h-[40px] px-3 py-1.5 flex items-center gap-1.5 font-label text-xs font-semibold whitespace-nowrap ${
                      isFocusedOnly
                        ? 'bg-light-primary text-light-on-primary'
                        : isSelected
                          ? 'bg-light-primary-container/70 text-light-on-surface hover:bg-light-primary hover:text-light-on-primary'
                          : 'bg-light-surface text-light-on-surface hover:bg-light-primary-container/40'
                    }`}
                  >
                    <SubjectGlyph icon={sub.icon} className="w-4 h-4 shrink-0" />
                    {examScope === 'ALL' && (
                      <span
                        className={`font-mono text-[10px] font-bold px-1 py-0.5 rounded ${
                          isFocusedOnly
                            ? 'bg-white/15 text-golden-yellow'
                            : sub.exam === 'WASSCE'
                              ? 'bg-light-primary/10 text-light-primary'
                              : 'bg-light-tertiary-container text-light-on-tertiary-container'
                        }`}
                      >
                        {sub.exam}
                      </span>
                    )}
                    <span>{sub.name}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isFocusedOnly
                          ? 'text-golden-yellow'
                          : 'text-light-on-surface-variant'
                      }`}
                    >
                      ({yearCount})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleSubject(sub.id)}
                    aria-label={`${isSelected ? 'Remove' : 'Add'} ${sub.name} to combined view`}
                    title={`${isSelected ? 'Uncheck' : 'Include'} ${sub.name} in combined list`}
                    className={`min-h-[40px] w-9 flex items-center justify-center border-l ${
                      isSelected
                        ? 'bg-light-primary text-golden-yellow border-light-secondary hover:bg-light-secondary'
                        : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:bg-light-primary-container'
                    }`}
                  >
                    {isSelected ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Academic Year Dropdown + Paper Filter + Search + Language */}
        <div className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-3.5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 lg:w-[440px] shrink-0">
            {/* Academic Year Dropdown */}
            <label className="flex items-center">
              <span className="sr-only">Filter by academic year</span>
              <div className="relative flex items-center w-full">
                <Calendar
                  className="w-4 h-4 text-light-primary absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  aria-label="Filter by academic year"
                  value={selectedYear === 'ALL' ? 'ALL' : String(selectedYear)}
                  onChange={(e) => handleYearDropdownChange(e.target.value)}
                  className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-xl bg-light-surface border border-light-outline-variant text-light-on-surface font-label text-xs font-bold appearance-none cursor-pointer focus:border-bright-blue focus:ring-2 focus:ring-light-primary-container focus:outline-none tabular-nums"
                >
                  <option value="ALL">
                    All Years 2019–2024 ({apiData?.totalSelectedSubjectCount ?? totalScopeBankCount})
                  </option>
                  {AVAILABLE_YEARS.map((yr) => (
                    <option key={yr} value={String(yr)}>
                      {yr} Year ({yearCounts[yr] ?? 0} questions)
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-4 h-4 text-light-on-surface-variant absolute right-3 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </label>

            {/* Paper Filter Dropdown */}
            <label className="flex items-center">
              <span className="sr-only">Filter by exam paper</span>
              <div className="relative flex items-center w-full">
                <FileText
                  className="w-4 h-4 text-light-secondary absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  aria-label="Filter by exam paper"
                  value={paperFilter}
                  onChange={(e) => setPaperFilter(e.target.value as PaperFilter)}
                  className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-xl bg-light-surface border border-light-outline-variant text-light-on-surface font-label text-xs font-bold appearance-none cursor-pointer focus:border-bright-blue focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                >
                  <option value="ALL">All Papers (1, 2 &amp; 3)</option>
                  <option value="Paper 1">Paper 1 · Objective</option>
                  <option value="Paper 2">Paper 2 · Theory / Essay</option>
                  <option value="Paper 3">Paper 3 · Oral English</option>
                </select>
                <ChevronDown
                  className="w-4 h-4 text-light-on-surface-variant absolute right-3 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </label>
          </div>

          <div className="flex flex-1 flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex items-center flex-1 min-w-[180px]">
              <Search
                className="w-4 h-4 text-light-on-surface-variant absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search topic, question, or paper..."
                className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl bg-light-surface border border-light-outline-variant text-light-on-surface font-body text-xs placeholder:text-light-outline focus:border-bright-blue focus:ring-2 focus:ring-light-primary-container focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-light-surface-container shrink-0">
              {(['Both', 'English', 'Krio'] as PreferredLang[]).map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setExplanationLang(lang)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg font-label text-[11px] font-bold whitespace-nowrap ${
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
        </div>

        {/* Active Results Summary Banner */}
        <div className="bg-light-primary-container/50 border border-light-outline-variant rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <BookOpenCheck
              className="w-4 h-4 text-light-primary shrink-0"
              aria-hidden="true"
            />
            <p className="font-label font-bold text-light-on-surface tabular-nums">
              {selectedSubjectLabel} ·{' '}
              {selectedYear !== 'ALL'
                ? `${selectedYear} Academic Year`
                : '2019–2024'}{' '}
              —{' '}
              {unlocked
                ? `Showing all ${questions.length} ${questions.length === 1 ? 'question' : 'questions'}`
                : `${questions.length} preview ${questions.length === 1 ? 'question' : 'questions'} · ${lockedCount} locked`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!unlocked && (
              <button
                type="button"
                onClick={onOpenSubscription}
                className="min-h-[34px] px-3 py-1 rounded-lg bg-golden-yellow text-on-golden-yellow font-label text-[11px] font-bold inline-flex items-center gap-1.5 shadow-sm hover:bg-tertiary-90"
              >
                <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Unlock All {TOTAL_PAST_QUESTIONS_COUNT} Papers</span>
              </button>
            )}

            {questions.length > 0 && (
              <button
                type="button"
                onClick={() => setRevealAllSolutions((prev) => !prev)}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-light-surface-container-lowest border border-light-outline-variant font-label text-[11px] font-bold text-light-primary inline-flex items-center gap-1.5 hover:border-bright-blue"
              >
                {revealAllSolutions ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hide Solutions</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reveal Answers &amp; Krio</span>
                  </>
                )}
              </button>
            )}

            {(selectedYear !== 'ALL' ||
              paperFilter !== 'ALL' ||
              searchQuery ||
              !isAllScopeSelected) && (
              <button
                type="button"
                onClick={() => {
                  selectAllForScope();
                  setSelectedYear('ALL');
                  setPaperFilter('ALL');
                  setSearchQuery('');
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-lg font-label text-[11px] font-bold text-light-secondary hover:underline"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Past Questions Feed */}
      <main className="px-4 lg:px-0 pt-1 flex flex-col gap-4">
        {fetchError && (
          <div
            role="alert"
            className="bg-light-error-container text-light-on-error-container rounded-2xl p-4 font-label text-xs font-semibold"
          >
            {fetchError}
          </div>
        )}

        {activeScopeSelectedIds.length === 0 ? (
          <div className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-8 text-center flex flex-col items-center gap-2">
            <p className="font-title text-base font-bold text-light-on-surface">
              No subjects selected
            </p>
            <p className="font-body text-xs text-light-on-surface-variant">
              Tap a subject chip above or show all subjects to view the BECE &amp; WASSCE past question archive.
            </p>
            <button
              type="button"
              onClick={selectAllForScope}
              className="mt-2 min-h-[44px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-xs font-bold"
            >
              Show All {examScope === 'ALL' ? 'BECE & WASSCE' : examScope} Subjects
            </button>
          </div>
        ) : loading && !apiData ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="h-56 rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant animate-pulse"
              />
            ))}
          </div>
        ) : totalMatching === 0 ? (
          <div className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-8 text-center flex flex-col items-center gap-2">
            <p className="font-title text-base font-bold text-light-on-surface">
              No past questions match this paper or search filter
            </p>
            <p className="font-body text-xs text-light-on-surface-variant">
              Switch the paper filter back to All Papers or reset your search query.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedYear('ALL');
                setPaperFilter('ALL');
                setSearchQuery('');
              }}
              className="mt-2 min-h-[44px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-xs font-bold"
            >
              Show All Years &amp; Papers
            </button>
          </div>
        ) : (
          <>
            {questions.length > 0 && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {questions.map((question, idx) => {
                  const userChoice = answeredMap[question.id];
                  const isBookmarked = bookmarkedIds.includes(question.id);
                  const showExplanation =
                    revealAllSolutions ||
                    Boolean(userChoice) ||
                    Boolean(expandedExplanations[question.id]);
                  const relatedVideo =
                    VIDEO_LESSONS.find((v) => v.id === question.relatedVideoId) ??
                    VIDEO_LESSONS[0];

                  return (
                    <article
                      key={question.id}
                      className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 lg:p-5 shadow-sm flex flex-col justify-between gap-4"
                    >
                      <div className="flex flex-col gap-3">
                        {/* Metadata Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-light-primary bg-light-primary-container px-2 py-0.5 rounded tabular-nums">
                                {question.exam} {question.year}
                              </span>
                              <span className="font-label font-semibold text-light-secondary">
                                {question.subjectName}
                              </span>
                              <span className="text-light-outline" aria-hidden="true">
                                ·
                              </span>
                              <span className="font-body text-light-on-surface-variant tabular-nums">
                                #{idx + 1} · {question.paper} · {question.difficulty}
                              </span>
                            </div>
                            <h2 className="font-title text-sm font-bold text-light-on-surface mt-1.5">
                              {question.topic}
                            </h2>
                          </div>

                          <button
                            type="button"
                            onClick={() => onToggleBookmark(question.id)}
                            aria-label={
                              isBookmarked
                                ? 'Remove bookmark'
                                : 'Bookmark past question'
                            }
                            className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 ${
                              isBookmarked
                                ? 'bg-light-primary-container border-light-primary text-light-primary'
                                : 'bg-light-surface border-light-outline-variant text-light-on-surface-variant hover:border-bright-blue'
                            }`}
                          >
                            <Bookmark
                              className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`}
                              aria-hidden="true"
                            />
                          </button>
                        </div>

                        {/* Question Body */}
                        <p className="font-body text-sm font-medium leading-relaxed text-light-on-surface text-pretty">
                          {question.questionText}
                        </p>

                        {/* Interactive Options A-D */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {LETTERS.map((letter) => {
                            const isRevealed = showExplanation;
                            const isCorrect = letter === question.correctOption;
                            const isPicked = userChoice === letter;

                            let optClass =
                              'border border-light-outline-variant bg-light-surface hover:border-bright-blue text-light-on-surface';
                            if (isRevealed) {
                              if (isCorrect) {
                                optClass =
                                  'border-2 border-light-success bg-light-success-container text-light-on-success-container font-bold';
                              } else if (isPicked) {
                                optClass =
                                  'border-2 border-light-error bg-light-error-container text-light-on-error-container font-semibold';
                              }
                            }

                            return (
                              <button
                                key={letter}
                                type="button"
                                onClick={() =>
                                  onAnswerQuestion(
                                    question.id,
                                    letter,
                                    letter === question.correctOption
                                  )
                                }
                                className={`min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-left text-xs ${optClass}`}
                              >
                                <span>
                                  <strong className="font-label mr-1.5">
                                    {letter}.
                                  </strong>
                                  {question.options[letter]}
                                </span>
                                {isRevealed && isCorrect && (
                                  <CheckCircle2
                                    className="w-4 h-4 text-light-success shrink-0"
                                    aria-hidden="true"
                                  />
                                )}
                                {isRevealed && isPicked && !isCorrect && (
                                  <XCircle
                                    className="w-4 h-4 text-light-error shrink-0"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {/* Dual-Language Answer Explanation */}
                        {showExplanation && (
                          <div className="flex flex-col gap-2 pt-1">
                            {(explanationLang === 'English' ||
                              explanationLang === 'Both') && (
                              <div className="p-3 rounded-xl bg-light-surface flex flex-col gap-1">
                                <span className="font-label text-[11px] font-bold text-light-primary">
                                  Simple English ({question.year} Solution)
                                </span>
                                <p className="font-body text-xs text-light-on-surface">
                                  {question.englishExplanation}
                                </p>
                              </div>
                            )}
                            {(explanationLang === 'Krio' ||
                              explanationLang === 'Both') && (
                              <div className="p-3 rounded-xl bg-light-primary-container flex flex-col gap-1">
                                <div className="flex items-center gap-1.5">
                                  <Languages
                                    className="w-3.5 h-3.5 text-light-on-primary-container"
                                    aria-hidden="true"
                                  />
                                  <span className="font-label text-[11px] font-bold text-light-on-primary-container">
                                    Krio Explanation
                                  </span>
                                </div>
                                <p className="font-body text-xs text-light-on-primary-container">
                                  {question.krioExplanation}
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Card Footer Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
                        <button
                          type="button"
                          onClick={() => toggleExplanation(question.id)}
                          className="min-h-[36px] inline-flex items-center gap-1 font-label text-xs font-bold text-light-primary hover:underline"
                        >
                          {showExplanation ? (
                            <>
                              <ChevronUp className="w-4 h-4" aria-hidden="true" />
                              <span>Hide Answer</span>
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-4 h-4" aria-hidden="true" />
                              <span>Show Answer &amp; Krio</span>
                            </>
                          )}
                        </button>

                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onWatchRelatedVideo(relatedVideo.id)}
                            className="min-h-[36px] inline-flex items-center gap-1 font-label text-xs font-semibold text-light-on-surface-variant hover:text-light-primary"
                          >
                            <Play className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Krio Video</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartSubjectQuiz(question.subjectId)}
                            className="min-h-[36px] px-3 py-1 rounded-lg bg-light-primary-container text-light-on-primary-container font-label text-xs font-bold inline-flex items-center gap-1 hover:bg-light-primary hover:text-light-on-primary"
                          >
                            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Take Quiz</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Payment Gate Paywall Card whenever locked questions exist */}
            {!unlocked && lockedCount > 0 && (
              <section
                aria-label="Unlock full past paper archive"
                className="rounded-2xl bg-light-primary text-light-on-primary p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                <div className="flex items-start gap-4 max-w-2xl">
                  <div className="w-12 h-12 rounded-xl bg-golden-yellow text-on-golden-yellow flex items-center justify-center shrink-0">
                    <Lock className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="font-label text-xs font-bold text-golden-yellow tabular-nums">
                      {lockedCount}{' '}
                      {selectedYear !== 'ALL' ? `${selectedYear} ` : ''}
                      {selectedSubjectLabel} Past Paper Questions Locked
                    </span>
                    <h2 className="font-headline text-lg sm:text-xl font-bold text-light-on-primary text-balance">
                      Pay with Mobile Money to View All {TOTAL_PAST_QUESTIONS_COUNT} Past Paper Questions
                    </h2>
                    <p className="font-body text-xs sm:text-sm text-primary-90 text-pretty">
                      Every verified BECE &amp; WASSCE question from 2019–2024 (Paper 1, Paper 2 &amp; Oral English) with full English and Krio solutions unlocks immediately after payment with Orange Money or Africell Money.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={onOpenSubscription}
                    className="min-h-[48px] px-5 py-3 rounded-xl bg-golden-yellow text-on-golden-yellow font-label text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-tertiary-90 shadow-sm whitespace-nowrap"
                  >
                    <Crown className="w-4 h-4" aria-hidden="true" />
                    <span>Unlock All (Le 5 Day / Le 25 Month)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onStartSubjectQuiz(focusedSubjectId ?? 'wassce-math')
                    }
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white/15 text-light-on-primary font-label text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:bg-white/25 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Play Free 5-Question Quiz Instead</span>
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
