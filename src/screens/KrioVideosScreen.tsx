import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ClipboardCheck,
  Crown,
  Lock,
  Pause,
  Play,
  PlayCircle,
  RotateCcw,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { apiFetchVideos } from '../api/client';
import { VIDEO_LESSONS } from '../data/saloneData';
import { VideoLesson } from '../types';
import { SafeImage } from '../components/SafeImage';

interface KrioVideosScreenProps {
  activeVideoId: string;
  hasPaidAccess: boolean;
  savedVideoIds: string[];
  onSelectVideo: (videoId: string) => void;
  onToggleSaveVideo: (videoId: string) => void;
  onPracticeRelated: (subjectId: string) => void;
  onOpenSubscription: () => void;
}

const CATEGORIES: ('All Lessons' | VideoLesson['category'])[] = [
  'All Lessons',
  'Mathematics in Krio',
  'English in Krio',
  'Science in Krio',
];

const SPEEDS = [1, 1.25, 1.5, 0.75];

export function KrioVideosScreen({
  activeVideoId,
  hasPaidAccess,
  savedVideoIds,
  onSelectVideo,
  onToggleSaveVideo,
  onPracticeRelated,
  onOpenSubscription,
}: KrioVideosScreenProps) {
  const [lessons, setLessons] = useState<VideoLesson[]>(VIDEO_LESSONS);
  const [unlockedAll, setUnlockedAll] = useState(hasPaidAccess);
  const [category, setCategory] = useState<'All Lessons' | VideoLesson['category']>('All Lessons');
  const [savedOnly, setSavedOnly] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [ccLang, setCcLang] = useState<'English' | 'Krio'>('English');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [speedIdx, setSpeedIdx] = useState(0);

  const lastSpokenCueRef = useRef<string>('');

  useEffect(() => {
    let cancelled = false;
    void apiFetchVideos()
      .then((res) => {
        if (!cancelled) {
          setLessons(res.lessons);
          setUnlockedAll(res.unlocked);
        }
      })
      .catch(() => {
        // Keep metadata fallback on transient fetch error
      });
    return () => {
      cancelled = true;
    };
  }, [hasPaidAccess]);

  const activeLesson =
    lessons.find((v) => v.id === activeVideoId) ?? lessons[0];
  const isLockedLesson = Boolean(activeLesson.locked);
  const speed = SPEEDS[speedIdx];

  const stopSpeech = () => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore speech synthesis failures on restricted WebViews
    }
  };

  useEffect(() => {
    setIsPlaying(false);
    setElapsedSeconds(0);
    lastSpokenCueRef.current = '';
    stopSpeech();
    return () => stopSpeech();
  }, [activeLesson.id]);

  useEffect(() => {
    if (!isPlaying || isLockedLesson) {
      stopSpeech();
      return;
    }
    const intervalMs = Math.round(1000 / speed);
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        if (prev + 1 >= activeLesson.durationSeconds) {
          setIsPlaying(false);
          return activeLesson.durationSeconds;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, isLockedLesson, speed, activeLesson.durationSeconds]);

  const currentCue = useMemo(() => {
    const cues = activeLesson.captions;
    if (!cues || cues.length === 0) return null;
    let activeCue = cues[0];
    for (const cue of cues) {
      if (elapsedSeconds >= cue.atSeconds) {
        activeCue = cue;
      }
    }
    return activeCue;
  }, [activeLesson.captions, elapsedSeconds]);

  // Speak lesson narration via Web Speech API when enabled and playing
  useEffect(() => {
    if (
      !isPlaying ||
      isLockedLesson ||
      !voiceEnabled ||
      !currentCue ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      return;
    }

    const cueKey = `${activeLesson.id}:${currentCue.atSeconds}:${ccLang}`;
    if (lastSpokenCueRef.current === cueKey) return;
    lastSpokenCueRef.current = cueKey;

    try {
      if (typeof SpeechSynthesisUtterance === 'undefined') return;
      const text = ccLang === 'English' ? currentCue.english : currentCue.krio;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = speed;
      utter.lang = 'en-GB';
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis failures on restricted mobile browsers
    }
  }, [isPlaying, isLockedLesson, voiceEnabled, currentCue, ccLang, speed, activeLesson.id]);

  const filteredList = useMemo(() => {
    return lessons.filter((v) => {
      if (category !== 'All Lessons' && v.category !== category) return false;
      if (savedOnly && !savedVideoIds.includes(v.id)) return false;
      return true;
    });
  }, [lessons, category, savedOnly, savedVideoIds]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const isSaved = savedVideoIds.includes(activeLesson.id);
  const playbackPct = Math.min(
    100,
    Math.round((elapsedSeconds / Math.max(activeLesson.durationSeconds, 1)) * 100)
  );
  const showChalkboard =
    !isLockedLesson &&
    currentCue &&
    (isPlaying || elapsedSeconds > 0);

  return (
    <div className="flex flex-col">
      <header className="px-4 lg:px-0 pt-4 pb-3 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-headline text-2xl font-bold text-light-on-surface">
                Learn It In Krio.
              </h1>
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-label text-xs font-bold ${
                  unlockedAll
                    ? 'bg-light-success-container text-light-on-success-container'
                    : 'bg-light-tertiary-container text-light-on-tertiary-container'
                }`}
              >
                {unlockedAll ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>All {lessons.length} Lessons Unlocked</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>1 Free Preview · {lessons.length - 1} Locked</span>
                  </>
                )}
              </span>
            </div>
            <p className="font-body text-xs sm:text-sm text-light-on-surface-variant mt-0.5">
              Interactive chalkboard lessons with English &amp; Krio voice explanations
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSavedOnly((prev) => !prev)}
            aria-label="Filter saved videos"
            className={`min-h-[44px] px-3 rounded-full border flex items-center gap-1.5 font-label text-xs font-semibold ${
              savedOnly
                ? 'bg-light-primary-container border-light-primary text-light-primary'
                : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${savedOnly ? 'fill-current' : ''}`} aria-hidden="true" />
            <span className="whitespace-nowrap">Saved ({savedVideoIds.length})</span>
          </button>
        </div>

        {/* Category Filter Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-lg font-label text-xs font-semibold whitespace-nowrap ${
                  active
                    ? 'bg-light-primary text-light-on-primary'
                    : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:border-bright-blue'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </header>

      <main className="px-4 lg:px-0 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Featured Video Player Card */}
        <section className="lg:col-span-7 bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant overflow-hidden shadow-sm flex flex-col">
          <div className="relative h-60 sm:h-72 bg-dark-navy">
            {isLockedLesson ? (
              <>
                <SafeImage
                  src={activeLesson.thumbnailUrl}
                  alt={activeLesson.title}
                  className="w-full h-full object-cover opacity-30"
                  fallbackLabel={activeLesson.title}
                />
                <div className="absolute inset-0 bg-dark-navy/80 p-5 flex flex-col items-center justify-center text-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-golden-yellow text-on-golden-yellow flex items-center justify-center">
                    <Lock className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div className="max-w-md flex flex-col gap-1">
                    <p className="font-headline text-base sm:text-lg font-bold text-pure-white">
                      {activeLesson.title} is Locked
                    </p>
                    <p className="font-body text-xs text-primary-90">
                      Free visitors can watch Solving Linear Equations free. Pay with Orange Money or Africell Money to unlock all {lessons.length} Krio chalkboard lessons &amp; 252 past paper questions.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenSubscription}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-golden-yellow text-on-golden-yellow font-label text-xs font-bold inline-flex items-center gap-2 hover:bg-tertiary-90"
                  >
                    <Crown className="w-4 h-4" aria-hidden="true" />
                    <span>Unlock All Lessons (Le 5 / Le 25)</span>
                  </button>
                </div>
              </>
            ) : showChalkboard && currentCue ? (
              <div className="w-full h-full p-5 sm:p-6 flex flex-col justify-between bg-dark-navy text-pure-white">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-xs font-bold text-golden-yellow">
                    {currentCue.boardTitle || activeLesson.category}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsPlaying((prev) => !prev)}
                    aria-label={isPlaying ? 'Pause lesson' : 'Play lesson'}
                    className="w-10 h-10 rounded-full bg-golden-yellow text-on-golden-yellow flex items-center justify-center shrink-0"
                  >
                    {isPlaying ? (
                      <Pause className="w-5 h-5 fill-current" aria-hidden="true" />
                    ) : (
                      <Play className="w-5 h-5 fill-current ml-0.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                <div className="my-auto flex flex-col gap-2 py-2">
                  {(currentCue.boardLines ?? []).map((line) => (
                    <p
                      key={line}
                      className="font-mono text-sm sm:text-base font-semibold text-pure-white bg-white/10 px-3.5 py-2 rounded-lg"
                    >
                      {line}
                    </p>
                  ))}
                </div>

                <div className="flex items-center justify-between text-xs text-primary-90 font-mono tabular-nums">
                  <span>{activeLesson.teacher}</span>
                  <span>
                    {formatTime(elapsedSeconds)} / {activeLesson.durationLabel}
                  </span>
                </div>
              </div>
            ) : (
              <>
                <SafeImage
                  src={activeLesson.thumbnailUrl}
                  alt={activeLesson.title}
                  className="w-full h-full object-cover"
                  fallbackLabel={activeLesson.title}
                />
                <div className="absolute inset-0 bg-dark-navy/40 flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsPlaying(true)}
                    aria-label="Play video lesson"
                    className="w-16 h-16 rounded-full bg-golden-yellow text-on-golden-yellow shadow-md flex items-center justify-center hover:scale-105 transition-transform"
                  >
                    <Play className="w-8 h-8 fill-current ml-0.5" aria-hidden="true" />
                  </button>
                </div>
                <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-md bg-dark-navy/90 text-pure-white font-mono text-xs font-medium tabular-nums">
                  {activeLesson.durationLabel}
                </span>
              </>
            )}
          </div>

          {/* Interactive Timeline Scrubber */}
          <div className="px-4 pt-3 bg-light-surface-container-lowest">
            <input
              type="range"
              aria-label="Lesson playback timeline"
              min={0}
              max={activeLesson.durationSeconds}
              value={isLockedLesson ? 0 : elapsedSeconds}
              disabled={isLockedLesson}
              onChange={(e) => {
                lastSpokenCueRef.current = '';
                setElapsedSeconds(Number(e.target.value));
              }}
              className="w-full accent-light-primary cursor-pointer disabled:opacity-40"
            />
            <div className="w-full h-1 rounded-full bg-light-surface-container overflow-hidden -mt-1">
              <div
                className="h-full bg-bright-blue transition-all"
                style={{ width: `${isLockedLesson ? 0 : playbackPct}%` }}
              />
            </div>
          </div>

          <div className="p-4 lg:p-5 flex flex-col gap-3">
            {/* Live English / Krio Subtitles */}
            {!isLockedLesson && currentCue && (
              <div className="p-3 rounded-xl bg-dark-navy text-pure-white font-body text-xs sm:text-sm leading-relaxed">
                <span className="font-label text-[11px] font-bold text-golden-yellow block mb-0.5">
                  {ccLang} Subtitles
                </span>
                &quot;{ccLang === 'English' ? currentCue.english : currentCue.krio}&quot;
              </div>
            )}

            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="font-label text-xs font-bold text-light-secondary">
                  {activeLesson.category}
                </span>
                <h2 className="font-title text-lg font-bold text-light-on-surface mt-0.5">
                  {activeLesson.title}
                </h2>
                <p className="font-body text-xs text-light-on-surface-variant">
                  {activeLesson.teacher} · {activeLesson.examLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleSaveVideo(activeLesson.id)}
                aria-label={isSaved ? 'Remove video bookmark' : 'Save video'}
                className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 ${
                  isSaved
                    ? 'bg-light-primary-container border-light-primary text-light-primary'
                    : 'bg-light-surface border-light-outline-variant text-light-on-surface-variant'
                }`}
              >
                <Bookmark
                  className={`w-[18px] h-[18px] ${isSaved ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            {/* Player Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isLockedLesson}
                  onClick={() => setIsPlaying((prev) => !prev)}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-light-primary text-light-on-primary font-label text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    lastSpokenCueRef.current = '';
                    setCcLang((prev) => (prev === 'English' ? 'Krio' : 'English'));
                  }}
                  className="min-h-[36px] px-3 py-1 rounded-lg bg-light-primary-container text-light-on-primary-container font-label text-xs font-bold whitespace-nowrap"
                >
                  CC: {ccLang}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    setVoiceEnabled((prev) => !prev);
                  }}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-light-surface-container text-light-on-surface font-label text-xs font-semibold inline-flex items-center gap-1"
                >
                  {voiceEnabled ? (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                      <span>Voice On</span>
                    </>
                  ) : (
                    <>
                      <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Muted</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSpeedIdx((prev) => (prev + 1) % SPEEDS.length)}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-light-surface-container text-light-on-surface font-mono text-xs font-medium tabular-nums whitespace-nowrap"
                >
                  {speed.toFixed(speed % 1 === 0 ? 1 : 2)}x
                </button>
                {elapsedSeconds > 0 && !isLockedLesson && (
                  <button
                    type="button"
                    onClick={() => {
                      lastSpokenCueRef.current = '';
                      setElapsedSeconds(0);
                      setIsPlaying(true);
                    }}
                    aria-label="Restart lesson"
                    className="min-h-[36px] px-2.5 py-1 rounded-lg bg-light-surface border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface flex items-center gap-1 font-label text-xs font-semibold"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Restart</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => onPracticeRelated(activeLesson.subjectId)}
                className="min-h-[36px] inline-flex items-center gap-1.5 font-label text-xs font-bold text-light-primary hover:underline whitespace-nowrap"
              >
                <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                <span>Practice {activeLesson.relatedQuestionIds.length} Questions</span>
              </button>
            </div>

            {/* Interactive Step-by-Step Cue Jump List */}
            {!isLockedLesson && activeLesson.captions.length > 0 && (
              <div className="pt-2 border-t border-light-outline-variant flex flex-col gap-1.5">
                <span className="font-label text-xs font-bold text-light-on-surface">
                  Lesson Steps (Tap any step to jump)
                </span>
                <div className="flex flex-col gap-1.5">
                  {activeLesson.captions.map((cue) => {
                    const isCurrentCue = currentCue?.atSeconds === cue.atSeconds;
                    return (
                      <button
                        key={cue.atSeconds}
                        type="button"
                        onClick={() => {
                          lastSpokenCueRef.current = '';
                          setElapsedSeconds(cue.atSeconds);
                          setIsPlaying(true);
                        }}
                        className={`text-left p-2.5 rounded-xl border text-xs flex items-start justify-between gap-2 ${
                          isCurrentCue
                            ? 'bg-light-primary-container border-light-primary text-light-on-primary-container font-semibold'
                            : 'bg-light-surface border-light-outline-variant text-light-on-surface hover:border-bright-blue'
                        }`}
                      >
                        <span>
                          {cue.boardTitle ? `${cue.boardTitle}: ` : ''}
                          {ccLang === 'English' ? cue.english : cue.krio}
                        </span>
                        <span className="font-mono text-[11px] shrink-0 tabular-nums">
                          {formatTime(cue.atSeconds)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Video Lesson Playlist */}
        <section className="lg:col-span-5 flex flex-col gap-3">
          <h2 className="font-headline text-lg font-bold text-light-on-surface">
            Krio Video Library ({filteredList.length})
          </h2>

          {filteredList.length === 0 ? (
            <div className="bg-light-surface-container-lowest rounded-xl border border-light-outline-variant p-6 text-center">
              <p className="font-body text-sm text-light-on-surface-variant">
                No lessons match this filter yet.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {filteredList.map((lesson) => {
                const isSelected = lesson.id === activeLesson.id;
                const locked = Boolean(lesson.locked);
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => onSelectVideo(lesson.id)}
                    className={`w-full text-left bg-light-surface-container-lowest rounded-xl p-3 shadow-sm flex items-center gap-3 ${
                      isSelected
                        ? 'border-2 border-light-primary bg-light-primary-container/25'
                        : 'border border-light-outline-variant hover:border-bright-blue'
                    }`}
                  >
                    {lesson.thumbnailUrl ? (
                      <div className="relative w-28 h-16 rounded-lg overflow-hidden shrink-0">
                        <SafeImage
                          src={lesson.thumbnailUrl}
                          alt={lesson.title}
                          className={`w-full h-full object-cover ${locked ? 'opacity-60' : ''}`}
                        />
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-dark-navy text-pure-white font-mono text-[11px] tabular-nums">
                          {lesson.durationLabel}
                        </span>
                      </div>
                    ) : (
                      <div className="w-28 h-16 rounded-lg bg-light-primary-container text-light-on-primary-container flex flex-col items-center justify-center shrink-0">
                        {locked ? (
                          <Lock className="w-5 h-5" aria-hidden="true" />
                        ) : (
                          <PlayCircle className="w-6 h-6" aria-hidden="true" />
                        )}
                        <span className="font-mono text-[11px] font-medium tabular-nums mt-0.5">
                          {lesson.durationLabel}
                        </span>
                      </div>
                    )}

                    <div className="min-w-0 flex-1 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-[11px] font-bold text-light-secondary truncate">
                          {lesson.category}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 font-label text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                            locked
                              ? 'bg-light-tertiary-container text-light-on-tertiary-container'
                              : 'bg-light-success-container text-light-on-success-container'
                          }`}
                        >
                          {locked ? (
                            <>
                              <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>Locked</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="w-2.5 h-2.5" aria-hidden="true" />
                              <span>Unlocked</span>
                            </>
                          )}
                        </span>
                      </div>
                      <h3 className="font-title text-sm font-bold text-light-on-surface truncate">
                        {lesson.title}
                      </h3>
                      <p className="font-body text-xs text-light-on-surface-variant truncate">
                        {lesson.teacher} · {lesson.examLabel}
                      </p>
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
