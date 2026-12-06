import { FormEvent, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Flame, GraduationCap } from 'lucide-react';
import { AuthPayload, apiLogin } from '../api/client';
import { ScreenId, StudentProfile } from '../types';

interface LoginScreenProps {
  student: StudentProfile;
  streakDays: number;
  onAuthSuccess: (payload: AuthPayload) => void;
  onNavigate: (screen: ScreenId) => void;
}

export function LoginScreen({
  student,
  streakDays,
  onAuthSuccess,
  onNavigate,
}: LoginScreenProps) {
  const [contact, setContact] = useState(student.id ? student.contact : '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!contact.trim() || !password) {
      setErrorMsg('Please enter both your phone/email and password.');
      return;
    }
    setErrorMsg('');
    setSubmitting(true);
    try {
      const payload = await apiLogin({
        contact: contact.trim(),
        password,
      });
      onAuthSuccess(payload);
      onNavigate('subjects');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to log in.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface flex flex-col justify-center">
      <div className="w-full max-w-md mx-auto px-4 py-6 flex flex-col justify-between gap-6">
        <header className="flex flex-col gap-5">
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

          <div className="flex flex-col gap-1.5">
            <h1 className="font-headline text-2xl font-bold text-light-on-surface text-balance">
              Welcome Back, Scholar!
            </h1>
            <p className="font-body text-sm text-light-on-surface-variant text-pretty">
              Log in to access your unlocked BECE or WASSCE past papers and saved progress.
            </p>
          </div>
        </header>

        <form onSubmit={handleLogin} noValidate className="flex flex-col gap-4">
          <article className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 shadow-sm flex flex-col gap-4">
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
                Password
              </span>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder="Enter your password"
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
          </article>

          <div className="rounded-xl bg-light-tertiary-container border border-tertiary-90 p-4 flex items-center gap-3">
            <Flame className="w-[22px] h-[22px] text-light-on-tertiary-container shrink-0" aria-hidden="true" />
            <p className="font-body text-xs text-light-on-tertiary-container">
              Your <strong className="font-bold">{streakDays}-day study streak</strong> is ready. Unlock full past papers or jump straight into today’s quiz!
            </p>
          </div>

          <footer className="flex flex-col gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-xl bg-light-primary text-light-on-primary shadow-sm hover:bg-light-secondary font-label text-sm font-bold disabled:opacity-60"
            >
              {submitting ? 'Signing In...' : 'Log In to Study'}
            </button>
            <p className="text-center font-body text-xs text-light-on-surface-variant">
              New to SALONEpassQUESTION?
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="font-label font-bold text-light-secondary hover:underline ml-1.5 min-h-[44px] inline-flex items-center"
              >
                Create Account
              </button>
            </p>
          </footer>
        </form>
      </div>
    </div>
  );
}
