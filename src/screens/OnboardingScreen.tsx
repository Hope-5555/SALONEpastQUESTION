import { CheckCircle2, GraduationCap, Sparkles } from 'lucide-react';
import { APP_IMAGES } from '../data/saloneData';
import { ExamType, PreferredLang, ScreenId } from '../types';
import { SafeImage } from '../components/SafeImage';

interface OnboardingScreenProps {
  selectedExam: ExamType;
  selectedLang: PreferredLang;
  onSelectExam: (exam: ExamType) => void;
  onSelectLang: (lang: PreferredLang) => void;
  onNavigate: (screen: ScreenId) => void;
}

export function OnboardingScreen({
  selectedExam,
  selectedLang,
  onSelectExam,
  onSelectLang,
  onNavigate,
}: OnboardingScreenProps) {
  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col justify-center">
      <div className="w-full max-w-md lg:max-w-5xl mx-auto px-4 py-6 lg:py-10 flex flex-col gap-6">
        {/* Top Brand Header */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm shrink-0">
              <GraduationCap className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-headline text-base font-bold text-light-primary leading-tight">
                SALONEpassQUESTION
              </p>
              <p className="font-body text-xs text-light-on-surface-variant">
                Sierra Leone Exam Prep · BECE &amp; WASSCE
              </p>
            </div>
          </div>
          <span className="hidden sm:inline font-label text-xs font-semibold text-light-primary">
            Freetown · Bo · Kenema · Makeni
          </span>
        </header>

        {/* Main 2-Column Split on Desktop, Stacked on Mobile */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left Hero Visual */}
          <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-light-outline-variant bg-light-surface-container-lowest shadow-sm flex flex-col">
            <SafeImage
              src={APP_IMAGES.onboardingStudents}
              alt="Sierra Leonean students studying together with textbooks and a smartphone"
              className="w-full h-52 lg:flex-1 lg:min-h-[320px] object-cover"
              fallbackLabel="SALONEpassQUESTION Study Community"
            />
            <div className="p-4 sm:p-5 bg-light-primary text-light-on-primary flex items-center justify-between gap-3">
              <div>
                <p className="font-label text-xs font-bold text-golden-yellow">
                  Past Questions · Quizzes · Krio Videos
                </p>
                <p className="font-body text-xs sm:text-sm text-light-on-primary mt-0.5">
                  Learn every topic in simple English and Krio.
                </p>
              </div>
              <Sparkles className="w-6 h-6 text-golden-yellow shrink-0" aria-hidden="true" />
            </div>
          </div>

          {/* Right Onboarding Configuration & Actions */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-5 bg-light-surface-container-lowest lg:rounded-2xl lg:border lg:border-light-outline-variant lg:p-7 lg:shadow-sm">
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-1.5">
                <h1 className="font-display text-[28px] lg:text-[34px] leading-[1.18] tracking-tight font-extrabold text-light-on-surface text-balance">
                  Your Success Starts With Every Question.
                </h1>
                <p className="font-body text-sm text-light-on-surface-variant text-pretty">
                  Choose your examination and preferred explanation language to personalize your study plan.
                </p>
              </div>

              {/* 1. Exam Type Selector */}
              <section className="flex flex-col gap-2" aria-label="Select examination">
                <span className="font-label text-xs font-semibold text-light-on-surface">
                  1. Select Your Examination
                </span>
                <div className="grid grid-cols-2 gap-3">
                  {(['BECE', 'WASSCE'] as ExamType[]).map((exam) => {
                    const active = selectedExam === exam;
                    const subtitle = exam === 'BECE' ? 'Junior Secondary' : 'Senior Secondary';
                    return (
                      <button
                        key={exam}
                        type="button"
                        onClick={() => onSelectExam(exam)}
                        className={`p-3.5 rounded-xl text-left flex flex-col gap-1 min-h-[68px] ${
                          active
                            ? 'border-2 border-light-primary bg-light-primary-container'
                            : 'border border-light-outline-variant bg-light-surface-container-lowest hover:border-bright-blue'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span
                            className={`font-title text-base font-bold ${
                              active ? 'text-light-on-primary-container' : 'text-light-on-surface'
                            }`}
                          >
                            {exam}
                          </span>
                          {active && (
                            <CheckCircle2
                              className="w-[18px] h-[18px] text-light-primary shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <span
                          className={`font-body text-xs ${
                            active
                              ? 'text-light-on-primary-container'
                              : 'text-light-on-surface-variant'
                          }`}
                        >
                          {subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* 2. Preferred Language Selector */}
              <section className="flex flex-col gap-2" aria-label="Select preferred language">
                <span className="font-label text-xs font-semibold text-light-on-surface">
                  2. Preferred Explanation Language
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(['English', 'Krio', 'Both'] as PreferredLang[]).map((lang) => {
                    const active = selectedLang === lang;
                    return (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => onSelectLang(lang)}
                        className={`min-h-[44px] px-3 py-2 rounded-lg font-label text-xs font-semibold whitespace-nowrap ${
                          active
                            ? 'border-2 border-light-primary bg-light-primary-container text-light-on-primary-container'
                            : 'border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-bright-blue'
                        }`}
                      >
                        {lang}
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Primary CTA Footer */}
            <footer className="flex flex-col gap-3 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-xl bg-light-primary text-light-on-primary shadow-sm hover:bg-light-secondary font-label text-sm font-bold whitespace-nowrap"
              >
                Create Student Account
              </button>
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('login')}
                  className="min-h-[44px] px-3 font-label text-xs font-semibold text-light-secondary hover:underline whitespace-nowrap"
                >
                  Student Login
                </button>
                <span className="text-light-outline" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => onNavigate('home')}
                  className="min-h-[44px] px-3 font-label text-xs font-semibold text-light-on-surface-variant hover:underline whitespace-nowrap"
                >
                  Browse App
                </button>
              </div>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}
