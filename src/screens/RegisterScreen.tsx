import { FormEvent, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, GraduationCap } from 'lucide-react';
import { AuthPayload, apiRegister, isValidContactInput } from '../api/client';
import { ExamType, PreferredLang, ScreenId, StudentProfile } from '../types';

interface RegisterScreenProps {
  student: StudentProfile;
  onAuthSuccess: (payload: AuthPayload) => void;
  onNavigate: (screen: ScreenId) => void;
}

export function RegisterScreen({
  student,
  onAuthSuccess,
  onNavigate,
}: RegisterScreenProps) {
  const [fullName, setFullName] = useState(
    student.id ? student.fullName : ''
  );
  const [contact, setContact] = useState(student.id ? student.contact : '');
  const [schoolName, setSchoolName] = useState(
    student.id ? student.schoolName : ''
  );
  const [examType, setExamType] = useState<ExamType>(student.examType);
  const [preferredLang] = useState<PreferredLang>(student.preferredLang);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setErrorMsg('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!isValidContactInput(contact)) {
      setErrorMsg(
        'Enter a valid Sierra Leone phone number (e.g. 076 412 890) or email address.'
      );
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      const payload = await apiRegister({
        fullName: fullName.trim(),
        contact: contact.trim(),
        schoolName:
          schoolName.trim() || 'Annie Walsh Memorial School, Freetown',
        examType,
        preferredLang,
        password,
      });
      onAuthSuccess(payload);
      onNavigate('subjects');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to create account.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col justify-center">
      <div className="w-full max-w-md mx-auto px-4 py-6 flex flex-col justify-between gap-6">
        <header className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              aria-label="Back to home"
              className="w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface flex items-center justify-center hover:border-bright-blue"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center">
                <GraduationCap className="w-[18px] h-[18px]" aria-hidden="true" />
              </span>
              <span className="font-headline text-sm font-bold text-light-primary">
                SALONEpassQUESTION
              </span>
            </div>
            <span className="w-11" aria-hidden="true" />
          </div>

          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-2xl font-bold text-light-on-surface text-balance">
              Create Student Account
            </h1>
            <p className="font-body text-sm text-light-on-surface-variant text-pretty">
              Save your quiz scores, unlock BECE &amp; WASSCE past papers, and sync across sessions.
            </p>
          </div>
        </header>

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <div className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 shadow-sm flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-light-on-surface">
                Full Name
              </span>
              <input
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Aminata Kamara"
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-light-surface border border-light-outline-variant text-light-on-surface font-body text-sm placeholder:text-light-outline focus:border-bright-blue focus:ring-2 focus:ring-light-primary-container focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-light-on-surface">
                Phone Number or Email
              </span>
              <input
                type="text"
                autoComplete="username"
                value={contact}
                onChange={(e) => {
                  setContact(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="076 412 890 or aminata@salone.edu"
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-light-surface border border-light-outline-variant text-light-on-surface font-body text-sm placeholder:text-light-outline focus:border-bright-blue focus:ring-2 focus:ring-light-primary-container focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-light-on-surface">
                School Name (Optional)
              </span>
              <input
                type="text"
                autoComplete="organization"
                value={schoolName}
                onChange={(e) => {
                  setSchoolName(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="Annie Walsh Memorial School, Freetown"
                className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-light-surface border border-light-outline-variant text-light-on-surface font-body text-sm placeholder:text-light-outline focus:border-bright-blue focus:ring-2 focus:ring-light-primary-container focus:outline-none"
              />
            </label>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-light-on-surface">
                Examination Type
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                {(['BECE', 'WASSCE'] as ExamType[]).map((exam) => {
                  const active = examType === exam;
                  return (
                    <button
                      key={exam}
                      type="button"
                      onClick={() => setExamType(exam)}
                      className={`min-h-[48px] px-4 py-2.5 rounded-xl font-label text-sm font-bold ${
                        active
                          ? 'border-2 border-light-primary bg-light-primary-container text-light-on-primary-container'
                          : 'border border-light-outline-variant bg-light-surface text-light-on-surface'
                      }`}
                    >
                      {exam}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-light-on-surface">
                Create Password
              </span>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Minimum 6 characters"
                  className="w-full min-h-[48px] pl-4 pr-12 py-3 rounded-xl bg-light-surface border border-light-outline-variant text-light-on-surface font-body text-sm placeholder:text-light-outline focus:border-bright-blue focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label="Show or hide password"
                  className="absolute right-2 w-10 h-10 rounded-full text-light-on-surface-variant flex items-center justify-center hover:text-light-on-surface"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-5 h-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </label>

            {errorMsg && (
              <p
                role="alert"
                className="p-3 rounded-lg bg-light-error-container text-light-on-error-container font-label text-xs font-semibold"
              >
                {errorMsg}
              </p>
            )}
          </div>

          <footer className="flex flex-col gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-xl bg-light-primary text-light-on-primary shadow-sm hover:bg-light-secondary font-label text-sm font-bold disabled:opacity-60"
            >
              {submitting ? 'Creating Account...' : 'Create Account & Continue'}
            </button>
            <p className="text-center font-body text-xs text-light-on-surface-variant">
              Already have an account?
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="font-label font-bold text-light-secondary hover:underline ml-1.5 min-h-[44px] inline-flex items-center"
              >
                Log In
              </button>
            </p>
          </footer>
        </form>
      </div>
    </div>
  );
}
