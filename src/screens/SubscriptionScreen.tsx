import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Unlock,
} from 'lucide-react';
import {
  AuthPayload,
  apiCancelPayment,
  apiCheckoutPayment,
  apiGetMerchantInfo,
  apiLogin,
  apiRegister,
  apiSubmitTransfer,
  isValidContactInput,
} from '../api/client';
import { APP_IMAGES, SUBSCRIPTION_PLANS } from '../data/saloneData';
import {
  ExamType,
  MerchantPayoutInfo,
  PaymentProvider,
  PaymentReceipt,
  PlanId,
  ScreenId,
  StudentProfile,
} from '../types';
import { SafeImage } from '../components/SafeImage';

interface SubscriptionScreenProps {
  student: StudentProfile;
  isAuthenticated: boolean;
  showAdminLink?: boolean;
  transactions: PaymentReceipt[];
  onAuthSuccess: (payload: AuthPayload) => void;
  onPaymentComplete: (result: {
    receipt: PaymentReceipt;
    user: StudentProfile;
    transactions: PaymentReceipt[];
  }) => void;
  onActivateFreePlan: (user: StudentProfile) => void;
  onRefreshSession: () => Promise<AuthPayload | null>;
  onViewReceipt: (receipt: PaymentReceipt) => void;
  onSignOut: () => void;
  onNavigate: (screen: ScreenId) => void;
}

function detectSaloneProvider(phone: string): PaymentProvider | null {
  const digits = phone.replace(/\D/g, '');
  const local =
    digits.startsWith('232') && digits.length >= 5
      ? '0' + digits.slice(3)
      : digits;
  if (/^0(72|73|74|75|76|78|79|30|31|32|34)/.test(local)) return 'Orange Money';
  if (/^0(77|88|99|33|80)/.test(local)) return 'Africell Money';
  return null;
}

export function SubscriptionScreen({
  student,
  isAuthenticated,
  showAdminLink = false,
  transactions,
  onAuthSuccess,
  onPaymentComplete,
  onActivateFreePlan,
  onRefreshSession,
  onViewReceipt,
  onSignOut,
  onNavigate,
}: SubscriptionScreenProps) {
  const [selectedPlanId, setSelectedPlanId] = useState<PlanId>('monthly');
  const [provider, setProvider] = useState<PaymentProvider>('Orange Money');
  const [phoneNumber, setPhoneNumber] = useState(
    student.contact && /^(\+?\d)/.test(student.contact.trim())
      ? student.contact
      : ''
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [copiedNumber, setCopiedNumber] = useState(false);

  // Merchant receiving numbers fetched from backend
  const [merchantInfo, setMerchantInfo] = useState<MerchantPayoutInfo | null>(
    null
  );

  // Inline guest auth state before checkout
  const [authTab, setAuthTab] = useState<'register' | 'login'>('register');
  const [fullName, setFullName] = useState('');
  const [authContact, setAuthContact] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [examType, setExamType] = useState<ExamType>(student.examType);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Pending transfer instruction & SMS reference submission state
  const [pendingTx, setPendingTx] = useState<PaymentReceipt | null>(null);
  const [smsReference, setSmsReference] = useState('');

  const selectedPlan =
    SUBSCRIPTION_PLANS.find((p) => p.id === selectedPlanId) ??
    SUBSCRIPTION_PLANS[0];
  const hasPaid = Boolean(student.hasPaidAccess);
  const suggestedProvider = detectSaloneProvider(phoneNumber);
  const submittedTx = transactions.find((t) => t.status === 'submitted') ?? null;

  useEffect(() => {
    let cancelled = false;
    void apiGetMerchantInfo()
      .then((info) => {
        if (cancelled) return;
        setMerchantInfo(info);
        if (!info.orangeMoneyNumber && info.africellMoneyNumber) {
          setProvider('Africell Money');
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync any existing pending transfer instruction on mount / refresh
  useEffect(() => {
    if (!pendingTx && transactions.length > 0) {
      const existingPending = transactions.find((t) => t.status === 'pending');
      if (existingPending) {
        setPendingTx(existingPending);
      }
    }
  }, [transactions, pendingTx]);

  const handlePhoneChange = (val: string) => {
    setPhoneNumber(val);
    const detected = detectSaloneProvider(val);
    if (detected) {
      setProvider(detected);
    }
  };

  const handleCopyNumber = async (num: string) => {
    try {
      await navigator.clipboard.writeText(num.replace(/\s+/g, ''));
      setCopiedNumber(true);
      window.setTimeout(() => setCopiedNumber(false), 2000);
    } catch {
      setCopiedNumber(false);
    }
  };

  const handleInlineAuth = async (e: FormEvent) => {
    e.preventDefault();
    if (authTab === 'register') {
      if (fullName.trim().length < 2) {
        setErrorMsg('Please enter your full name (at least 2 characters).');
        return;
      }
      if (!isValidContactInput(authContact)) {
        setErrorMsg(
          'Enter a valid Sierra Leone phone number (e.g. 076 412 890) or email address.'
        );
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters.');
        return;
      }
    } else {
      if (!authContact.trim() || !password) {
        setErrorMsg('Please enter both your phone/email and password.');
        return;
      }
    }
    setErrorMsg('');
    setBusy(true);
    try {
      const payload =
        authTab === 'register'
          ? await apiRegister({
              fullName: fullName.trim(),
              contact: authContact.trim(),
              schoolName:
                schoolName.trim() || 'Annie Walsh Memorial School, Freetown',
              examType,
              preferredLang: student.preferredLang,
              password,
            })
          : await apiLogin({
              contact: authContact.trim(),
              password,
            });
      onAuthSuccess(payload);
      if (/^(\+?232|0?\d{8,9})/.test(payload.user.contact.replace(/[\s\-().]/g, ''))) {
        handlePhoneChange(payload.user.contact);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to authenticate.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleStartCheckout = async () => {
    if (selectedPlan.id === 'free' && hasPaid) {
      setErrorMsg(
        `Your ${student.activePlanName} is active until ${student.planValidUntil}.`
      );
      return;
    }

    if (selectedPlan.id !== 'free' && !phoneNumber.trim()) {
      setErrorMsg(
        'Enter your Sierra Leone Mobile Money sender number (e.g. 076 412 890).'
      );
      return;
    }

    setErrorMsg('');
    setBusy(true);
    try {
      const res = await apiCheckoutPayment({
        planId: selectedPlan.id,
        provider,
        phoneNumber: phoneNumber.trim(),
      });
      if (res.immediate) {
        onActivateFreePlan(res.user);
      } else {
        setPendingTx(res.transaction);
        setSmsReference('');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not prepare Mobile Money transfer instructions.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitTransfer = async (e: FormEvent) => {
    e.preventDefault();
    if (!pendingTx?.id) return;
    if (smsReference.trim().length < 5) {
      setErrorMsg(
        'Enter the Transaction ID from your Orange Money or Africell SMS confirmation.'
      );
      return;
    }
    setErrorMsg('');
    setBusy(true);
    try {
      const result = await apiSubmitTransfer({
        transactionId: pendingTx.id,
        smsReference: smsReference.trim(),
      });
      setPendingTx(null);
      setSmsReference('');
      onPaymentComplete(result);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not submit transfer reference.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCancelPending = async () => {
    if (!pendingTx?.id) return;
    setErrorMsg('');
    setBusy(true);
    try {
      await apiCancelPayment(pendingTx.id);
      setPendingTx(null);
      await onRefreshSession();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not cancel transfer.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCheckApproval = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      await onRefreshSession();
    } finally {
      setBusy(false);
    }
  };

  const activeReceivingNumber =
    provider === 'Orange Money'
      ? merchantInfo?.orangeMoneyNumber
      : merchantInfo?.africellMoneyNumber;

  return (
    <div className="flex flex-col">
      <header className="px-4 lg:px-0 pt-4 pb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            aria-label="Go back"
            className="w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface flex items-center justify-center shrink-0 hover:border-bright-blue"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-xl lg:text-2xl font-bold text-light-on-surface">
              {hasPaid
                ? 'Manage Your Study Subscription'
                : 'Unlock All 252 Past Papers & Krio Videos'}
            </h1>
            <p className="font-body text-xs sm:text-sm text-light-on-surface-variant">
              Send directly via Orange Money (*144#) or Africell Money (*161#)
            </p>
          </div>
        </div>

        {showAdminLink && (
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:border-bright-blue font-label text-xs font-bold whitespace-nowrap"
          >
            Merchant Payout Admin
          </button>
        )}
      </header>

      <main className="px-4 lg:px-0 flex flex-col gap-5">
        {/* Student Account Summary Strip */}
        <section className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <SafeImage
              src={APP_IMAGES.studentAvatar}
              alt={isAuthenticated ? student.fullName : 'Guest visitor'}
              className="w-12 h-12 rounded-full object-cover border-2 border-light-primary shrink-0"
            />
            <div className="min-w-0">
              <p className="font-title text-base font-bold text-light-on-surface truncate">
                {isAuthenticated ? student.fullName : 'Guest Visitor'}
              </p>
              <p className="font-body text-xs text-light-on-surface-variant truncate">
                {isAuthenticated
                  ? `${student.schoolName} · ${student.examType} (${student.preferredLang})`
                  : 'Sign in or create your student account below to pay and unlock'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-label text-xs font-bold ${
                hasPaid
                  ? 'bg-light-success-container text-light-on-success-container'
                  : 'bg-light-primary-container text-light-on-primary-container'
              }`}
            >
              {hasPaid ? (
                <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {student.activePlanName}
                {hasPaid ? ` · Valid until ${student.planValidUntil}` : ''}
              </span>
            </span>
            {isAuthenticated && (
              <button
                type="button"
                onClick={onSignOut}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface font-label text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log Out</span>
              </button>
            )}
          </div>
        </section>

        {/* Active Subscription Entitlement Banner */}
        {hasPaid && (
          <section className="rounded-2xl bg-light-success-container text-light-on-success-container border border-light-success/30 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <CheckCircle2 className="w-6 h-6 text-light-success shrink-0" aria-hidden="true" />
              <div>
                <p className="font-title text-sm font-bold">
                  {student.activePlanName} Active · Valid Until {student.planValidUntil}
                </p>
                <p className="font-body text-xs">
                  All 252 BECE &amp; WASSCE past questions, 6 Krio chalkboard videos, and full quizzes are unlocked. Renewing below adds extra time onto your remaining balance.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('subjects')}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-xs font-bold whitespace-nowrap"
            >
              Open Past Questions
            </button>
          </section>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Subscription Plans */}
          <section
            aria-label="Subscription plans"
            className="lg:col-span-7 flex flex-col gap-3"
          >
            {SUBSCRIPTION_PLANS.map((plan) => {
              const active = plan.id === selectedPlanId;
              const disabledFree = plan.id === 'free' && hasPaid;
              return (
                <button
                  key={plan.id}
                  type="button"
                  disabled={disabledFree}
                  onClick={() => {
                    setSelectedPlanId(plan.id);
                    setErrorMsg('');
                  }}
                  className={`text-left rounded-2xl bg-light-surface-container-lowest p-4 lg:p-5 shadow-sm flex flex-col gap-3 disabled:opacity-60 ${
                    active
                      ? 'border-2 border-light-primary'
                      : 'border border-light-outline-variant hover:border-bright-blue'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 w-full">
                    <div>
                      {plan.popular && (
                        <span className="inline-block px-2.5 py-0.5 rounded-md bg-golden-yellow text-on-golden-yellow font-label text-[11px] font-bold mb-1.5">
                          Most Popular
                        </span>
                      )}
                      <h2 className="font-headline text-lg font-bold text-light-on-surface">
                        {plan.name}
                      </h2>
                      <p className="font-body text-xs text-light-on-surface-variant mt-0.5">
                        {disabledFree
                          ? `Your ${student.activePlanName} is currently active.`
                          : plan.summary}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-headline text-2xl font-bold tabular-nums ${
                          active ? 'text-light-primary' : 'text-light-on-surface'
                        }`}
                      >
                        {plan.priceLabel}
                      </p>
                      <p className="font-body text-xs text-light-on-surface-variant">
                        {plan.periodLabel}
                      </p>
                    </div>
                  </div>

                  <ul className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant font-body text-xs text-light-on-surface">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-center gap-2">
                        <CheckCircle2
                          className="w-4 h-4 text-light-success shrink-0"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </section>

          {/* Right Checkout / Account / USSD Verification Panel */}
          <section
            aria-label="Mobile Money checkout"
            className="lg:col-span-5 bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 lg:p-5 shadow-sm flex flex-col gap-4"
          >
            {!isAuthenticated ? (
              <div className="flex flex-col gap-4">
                <div>
                  <h2 className="font-title text-base font-bold text-light-on-surface">
                    Step 1 · Student Account
                  </h2>
                  <p className="font-body text-xs text-light-on-surface-variant mt-0.5">
                    Your Mobile Money unlock stays linked to your account across refreshes.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-light-surface-container">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('register');
                      setErrorMsg('');
                    }}
                    className={`min-h-[38px] rounded-lg font-label text-xs font-bold ${
                      authTab === 'register'
                        ? 'bg-light-primary text-light-on-primary shadow-sm'
                        : 'text-light-on-surface-variant'
                    }`}
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('login');
                      setErrorMsg('');
                    }}
                    className={`min-h-[38px] rounded-lg font-label text-xs font-bold ${
                      authTab === 'login'
                        ? 'bg-light-primary text-light-on-primary shadow-sm'
                        : 'text-light-on-surface-variant'
                    }`}
                  >
                    Log In
                  </button>
                </div>

                <form onSubmit={handleInlineAuth} noValidate className="flex flex-col gap-3">
                  {authTab === 'register' && (
                    <>
                      <label className="flex flex-col gap-1">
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
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-light-surface border border-light-outline-variant text-sm"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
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
                          placeholder="Bo Government Secondary School"
                          className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-light-surface border border-light-outline-variant text-sm"
                        />
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(['WASSCE', 'BECE'] as ExamType[]).map((ex) => (
                          <button
                            key={ex}
                            type="button"
                            onClick={() => setExamType(ex)}
                            className={`min-h-[40px] rounded-xl font-label text-xs font-bold ${
                              examType === ex
                                ? 'border-2 border-light-primary bg-light-primary-container text-light-on-primary-container'
                                : 'border border-light-outline-variant bg-light-surface'
                            }`}
                          >
                            {ex}
                          </button>
                        ))}
                      </div>
                    </>
                  )}

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-xs font-semibold text-light-on-surface">
                      Phone Number or Email
                    </span>
                    <input
                      type="text"
                      autoComplete="username"
                      value={authContact}
                      onChange={(e) => {
                        setAuthContact(e.target.value);
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder="076 412 890 or aminata@salone.edu"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-light-surface border border-light-outline-variant text-sm"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="font-label text-xs font-semibold text-light-on-surface">
                      Password
                    </span>
                    <div className="relative flex items-center">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={
                          authTab === 'register' ? 'new-password' : 'current-password'
                        }
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (errorMsg) setErrorMsg('');
                        }}
                        placeholder="Minimum 6 characters"
                        className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-xl bg-light-surface border border-light-outline-variant text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label="Show or hide password"
                        className="absolute right-1.5 w-9 h-9 rounded-full text-light-on-surface-variant flex items-center justify-center hover:text-light-on-surface"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Eye className="w-4 h-4" aria-hidden="true" />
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

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-light-primary text-light-on-primary font-label text-sm font-bold hover:bg-light-secondary disabled:opacity-60"
                  >
                    {busy
                      ? 'Please wait...'
                      : authTab === 'register'
                        ? 'Create Account & Proceed to Pay'
                        : 'Log In & Proceed to Pay'}
                  </button>
                </form>
              </div>
            ) : pendingTx ? (
              <form onSubmit={handleSubmitTransfer} noValidate className="flex flex-col gap-4">
                <div className="p-3.5 rounded-xl bg-light-primary-container text-light-on-primary-container flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
                      <span className="font-label text-xs font-bold">
                        Direct {pendingTx.provider} Transfer · {pendingTx.reference}
                      </span>
                    </div>
                    <span className="font-headline text-sm font-bold tabular-nums">
                      {pendingTx.amountLabel}
                    </span>
                  </div>

                  <div className="p-3 rounded-lg bg-light-surface-container-lowest text-light-on-surface flex items-center justify-between gap-2 border border-light-outline-variant">
                    {(() => {
                      const targetName =
                        pendingTx.merchantAccountName ||
                        merchantInfo?.accountName ||
                        'Merchant Account';
                      const targetPhone =
                        pendingTx.merchantPhoneNumber ||
                        (pendingTx.provider === 'Orange Money'
                          ? merchantInfo?.orangeMoneyNumber
                          : merchantInfo?.africellMoneyNumber) ||
                        '';
                      return (
                        <>
                          <div className="min-w-0">
                            <p className="font-label text-[11px] text-light-on-surface-variant">
                              Send To ({targetName})
                            </p>
                            <p className="font-mono text-base font-bold text-light-primary tabular-nums">
                              {targetPhone || 'Not configured'}
                            </p>
                          </div>
                          {targetPhone && (
                            <button
                              type="button"
                              onClick={() => void handleCopyNumber(targetPhone)}
                              className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-light-primary-container text-light-on-primary-container font-label text-xs font-bold inline-flex items-center gap-1 shrink-0"
                            >
                              {copiedNumber ? (
                                <>
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  <ol className="font-body text-xs flex flex-col gap-1 list-decimal list-inside">
                    <li>
                      Dial{' '}
                      <strong className="font-mono">
                        {pendingTx.provider === 'Orange Money' ? '*144#' : '*161#'}
                      </strong>{' '}
                      on your phone (<span className="font-mono">{pendingTx.phoneNumber}</span>)
                    </li>
                    <li>
                      Send exact amount <strong>{pendingTx.amountLabel}</strong> to{' '}
                      <strong className="font-mono">
                        {pendingTx.merchantPhoneNumber ||
                          (pendingTx.provider === 'Orange Money'
                            ? merchantInfo?.orangeMoneyNumber
                            : merchantInfo?.africellMoneyNumber)}
                      </strong>
                    </li>
                    <li>
                      Copy the <strong>Transaction ID</strong> from your {pendingTx.provider} confirmation SMS and paste it below
                    </li>
                  </ol>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-xs font-semibold text-light-on-surface">
                    SMS Transaction ID / Reference
                  </span>
                  <input
                    type="text"
                    value={smsReference}
                    onChange={(e) => {
                      setSmsReference(e.target.value);
                      if (errorMsg) setErrorMsg('');
                    }}
                    placeholder="e.g. PP241205.1422.A98765"
                    className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-light-surface border border-light-outline-variant text-light-on-surface font-mono text-sm focus:border-bright-blue focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                  />
                </label>

                {errorMsg && (
                  <p
                    role="alert"
                    className="p-3 rounded-lg bg-light-error-container text-light-on-error-container font-label text-xs font-semibold"
                  >
                    {errorMsg}
                  </p>
                )}

                <div className="flex flex-col gap-2">
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-light-primary text-light-on-primary font-label text-sm font-bold hover:bg-light-secondary disabled:opacity-60"
                  >
                    {busy ? 'Submitting Transfer...' : 'Submit Transfer for Verification'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleCancelPending()}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-light-outline-variant text-light-on-surface-variant font-label text-xs font-semibold hover:text-light-error"
                  >
                    Cancel &amp; Choose Another Method
                  </button>
                </div>
              </form>
            ) : (
              <>
                {submittedTx && !hasPaid && (
                  <div className="p-3.5 rounded-xl bg-light-tertiary-container text-light-on-tertiary-container flex flex-col gap-2.5 border border-tertiary-90">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-label text-xs font-bold">
                        <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Transfer Awaiting Merchant Approval</span>
                      </span>
                      <span className="font-mono text-xs font-bold">
                        {submittedTx.amountLabel}
                      </span>
                    </div>
                    <p className="font-body text-xs">
                      SMS ID <strong className="font-mono">{submittedTx.smsReference}</strong> sent to{' '}
                      <strong className="font-mono">{submittedTx.merchantPhoneNumber}</strong> ({submittedTx.provider}). Once the owner verifies receipt, tap below to unlock immediately.
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleCheckApproval()}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-light-primary text-light-on-primary font-label text-xs font-bold inline-flex items-center justify-center gap-1.5 self-start"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{busy ? 'Checking...' : 'Check Approval Status'}</span>
                    </button>
                  </div>
                )}

                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-xs font-semibold text-light-on-surface">
                      Mobile Money Method
                    </span>
                    {suggestedProvider && (
                      <span className="font-label text-[11px] font-bold text-light-secondary">
                        Detected: {suggestedProvider}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {(['Orange Money', 'Africell Money'] as PaymentProvider[]).map(
                      (method) => {
                        const active = provider === method;
                        const desc =
                          method === 'Orange Money'
                            ? 'Dial *144# · Direct Transfer'
                            : 'Dial *161# · Direct Transfer';
                        return (
                          <button
                            key={method}
                            type="button"
                            onClick={() => {
                              setProvider(method);
                              setErrorMsg('');
                            }}
                            className={`p-3.5 rounded-xl text-left flex flex-col gap-1 ${
                              active
                                ? 'border-2 border-light-primary bg-light-primary-container'
                                : 'border border-light-outline-variant bg-light-surface hover:border-bright-blue'
                            }`}
                          >
                            <span
                              className={`font-title text-sm font-bold ${
                                active
                                  ? 'text-light-on-primary-container'
                                  : 'text-light-on-surface'
                              }`}
                            >
                              {method}
                            </span>
                            <span
                              className={`font-body text-xs ${
                                active
                                  ? 'text-light-on-primary-container'
                                  : 'text-light-on-surface-variant'
                              }`}
                            >
                              {desc}
                            </span>
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Live Merchant Receiving Number Preview */}
                {selectedPlan.priceAmount > 0 && (
                  activeReceivingNumber ? (
                    <div className="p-3 rounded-xl bg-light-surface border border-light-outline-variant flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-label text-[11px] text-light-on-surface-variant">
                          Merchant {provider} Account ({merchantInfo?.accountName})
                        </p>
                        <p className="font-mono text-sm font-bold text-light-primary tabular-nums">
                          {activeReceivingNumber}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyNumber(activeReceivingNumber)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface font-label text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                      >
                        <Copy className="w-3 h-3" aria-hidden="true" />
                        <span>{copiedNumber ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-light-tertiary-container text-light-on-tertiary-container flex flex-col gap-2">
                      <p className="font-body text-xs">
                        {provider} receiving details are currently unavailable. Please select the other Mobile Money provider or try again shortly.
                      </p>
                    </div>
                  )
                )}

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-xs font-semibold text-light-on-surface">
                    Your Mobile Money Number (Sender)
                  </span>
                  <div className="relative flex items-center">
                    <Smartphone
                      className="w-[18px] h-[18px] text-light-on-surface-variant absolute left-3.5 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={phoneNumber}
                      onChange={(e) => handlePhoneChange(e.target.value)}
                      placeholder="076 412 890 or +232 77 510 220"
                      aria-describedby="momo-hint"
                      className="w-full min-h-[48px] pl-10 pr-4 py-3 rounded-xl bg-light-surface border border-light-outline-variant text-light-on-surface font-mono text-sm placeholder:text-light-outline focus:border-bright-blue focus:ring-2 focus:ring-light-primary-container focus:outline-none"
                    />
                  </div>
                  <span
                    id="momo-hint"
                    className="font-body text-xs text-light-on-surface-variant"
                  >
                    Enter the number you will send money from so we can match your transfer.
                  </span>
                </label>

                {errorMsg && (
                  <p
                    role="alert"
                    className="p-3 rounded-lg bg-light-error-container text-light-on-error-container font-label text-xs font-semibold"
                  >
                    {errorMsg}
                  </p>
                )}

                <button
                  type="button"
                  disabled={
                    busy ||
                    (selectedPlan.id === 'free' && hasPaid) ||
                    (selectedPlan.priceAmount > 0 && !activeReceivingNumber)
                  }
                  onClick={() => void handleStartCheckout()}
                  className="w-full inline-flex items-center justify-center min-h-[48px] px-6 py-3 rounded-xl bg-light-primary text-light-on-primary shadow-sm hover:bg-light-secondary font-label text-sm font-bold tabular-nums disabled:opacity-60"
                >
                  {busy
                    ? 'Preparing Transfer...'
                    : selectedPlan.priceAmount === 0
                      ? 'Stay on Free Plan'
                      : hasPaid
                        ? `Extend +${selectedPlan.id === 'monthly' ? '30 Days' : '24 Hours'} (${selectedPlan.priceLabel})`
                        : `Continue to Send ${selectedPlan.priceLabel}`}
                </button>
              </>
            )}

            {/* Interactive Receipt History */}
            {isAuthenticated && transactions.length > 0 && (
              <div className="pt-3 border-t border-light-outline-variant flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2 font-label text-xs font-bold text-light-on-surface">
                  <span className="flex items-center gap-1.5">
                    <Receipt className="w-3.5 h-3.5 text-light-primary" aria-hidden="true" />
                    <span>Payment History ({transactions.length})</span>
                  </span>
                  <span className="text-[11px] font-normal text-light-on-surface-variant">
                    Tap any receipt to view
                  </span>
                </div>
                <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
                  {transactions.slice(0, 6).map((tx) => (
                    <button
                      key={tx.reference}
                      type="button"
                      onClick={() => {
                        if (tx.status === 'pending') {
                          setPendingTx(tx);
                        } else {
                          onViewReceipt(tx);
                        }
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-light-surface hover:border-bright-blue border border-transparent flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-label font-bold text-light-on-surface truncate">
                          {tx.planName} · {tx.amountLabel}
                        </p>
                        <p className="font-mono text-[11px] text-light-on-surface-variant truncate">
                          {tx.smsReference ? `SMS: ${tx.smsReference}` : tx.reference} · {tx.provider}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-label text-[11px] font-bold shrink-0 ${
                          tx.status === 'success'
                            ? 'bg-light-success-container text-light-on-success-container'
                            : tx.status === 'submitted'
                              ? 'bg-golden-yellow text-on-golden-yellow'
                              : tx.status === 'failed'
                                ? 'bg-light-error-container text-light-on-error-container'
                                : 'bg-light-tertiary-container text-light-on-tertiary-container'
                        }`}
                      >
                        {tx.status === 'success'
                          ? 'Paid'
                          : tx.status === 'submitted'
                            ? 'Verifying'
                            : tx.status === 'failed'
                              ? 'Rejected'
                              : 'Resume'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
