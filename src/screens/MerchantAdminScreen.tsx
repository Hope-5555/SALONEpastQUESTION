import { FormEvent, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
  XCircle,
} from 'lucide-react';
import {
  AdminMerchantResponse,
  AdminStatusResponse,
  apiAdminApprovePayment,
  apiAdminClaim,
  apiAdminGetOverview,
  apiAdminLogin,
  apiAdminLogout,
  apiAdminRejectPayment,
  apiAdminStatus,
  apiAdminUpdateMerchant,
} from '../api/client';
import { AdminTransactionItem, ScreenId } from '../types';

interface MerchantAdminScreenProps {
  onNavigate: (screen: ScreenId) => void;
  onRefreshStudentSession: () => Promise<void>;
  onAdminSessionChange?: () => Promise<void>;
}

type AdminTxFilter = 'submitted' | 'pending' | 'success' | 'failed' | 'all';

export function MerchantAdminScreen({
  onNavigate,
  onRefreshStudentSession,
  onAdminSessionChange,
}: MerchantAdminScreenProps) {
  const [status, setStatus] = useState<AdminStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Claim / Login state
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [accountName, setAccountName] = useState('');
  const [orangeNumber, setOrangeNumber] = useState('');
  const [africellNumber, setAfricellNumber] = useState('');

  // Overview state
  const [merchant, setMerchant] = useState<AdminMerchantResponse | null>(null);
  const [transactions, setTransactions] = useState<AdminTransactionItem[]>([]);
  const [txFilter, setTxFilter] = useState<AdminTxFilter>('submitted');
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState(
    'Transfer SMS reference not found in merchant wallet.'
  );

  const loadStatusAndOverview = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const st = await apiAdminStatus();
      setStatus(st);
      if (st.authenticated) {
        const ov = await apiAdminGetOverview();
        setMerchant(ov.merchant);
        setAccountName(ov.merchant.accountName);
        setOrangeNumber(ov.merchant.orangeMoneyNumber);
        setAfricellNumber(ov.merchant.africellMoneyNumber);
        setTransactions(ov.transactions);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not load Merchant Admin.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStatusAndOverview();
  }, []);

  const handleClaim = async (e: FormEvent) => {
    e.preventDefault();
    if (passcode.trim().length < 6) {
      setErrorMsg('Choose an Admin Passcode with at least 6 characters.');
      return;
    }
    if (!orangeNumber.trim() && !africellNumber.trim()) {
      setErrorMsg(
        'Enter at least one Orange Money or Africell Money receiving number.'
      );
      return;
    }
    setErrorMsg('');
    setSuccessMsg('');
    setBusy(true);
    try {
      const res = await apiAdminClaim({
        passcode: passcode.trim(),
        accountName: accountName.trim() || 'SALONEpassQUESTION Merchant',
        orangeMoneyNumber: orangeNumber.trim(),
        africellMoneyNumber: africellNumber.trim(),
      });
      setMerchant(res.merchant);
      setAccountName(res.merchant.accountName);
      setOrangeNumber(res.merchant.orangeMoneyNumber);
      setAfricellNumber(res.merchant.africellMoneyNumber);
      setPasscode('');
      setSuccessMsg('Merchant Admin passcode claimed and payout numbers saved.');
      await loadStatusAndOverview();
      await onAdminSessionChange?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to claim Merchant Admin.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setErrorMsg('Enter your Merchant Admin passcode.');
      return;
    }
    setErrorMsg('');
    setSuccessMsg('');
    setBusy(true);
    try {
      await apiAdminLogin(passcode.trim());
      setPasscode('');
      await loadStatusAndOverview();
      await onAdminSessionChange?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Invalid Merchant Admin passcode.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSavePayout = async (e: FormEvent) => {
    e.preventDefault();
    if (!orangeNumber.trim() && !africellNumber.trim()) {
      setErrorMsg(
        'Keep at least one receiving Orange Money or Africell Money number.'
      );
      return;
    }
    setErrorMsg('');
    setSuccessMsg('');
    setBusy(true);
    try {
      const res = await apiAdminUpdateMerchant({
        accountName: accountName.trim() || 'SALONEpassQUESTION Merchant',
        orangeMoneyNumber: orangeNumber.trim(),
        africellMoneyNumber: africellNumber.trim(),
      });
      setMerchant(res.merchant);
      setAccountName(res.merchant.accountName);
      setOrangeNumber(res.merchant.orangeMoneyNumber);
      setAfricellNumber(res.merchant.africellMoneyNumber);
      setSuccessMsg(
        'Receiving Mobile Money numbers saved. Students now see these numbers at checkout.'
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save payout settings.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleApprove = async (txId: string) => {
    setErrorMsg('');
    setSuccessMsg('');
    setBusy(true);
    try {
      const res = await apiAdminApprovePayment(txId);
      setTransactions((prev) =>
        prev.map((item) => (item.id === txId ? res.transaction : item))
      );
      setSuccessMsg(
        `Approved ${res.transaction.studentName} (${res.transaction.planName}). Access unlocked immediately.`
      );
      await onRefreshStudentSession();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not approve transfer.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReject = async (txId: string) => {
    setErrorMsg('');
    setSuccessMsg('');
    setBusy(true);
    try {
      const res = await apiAdminRejectPayment(txId, rejectReason.trim());
      setTransactions((prev) =>
        prev.map((item) => (item.id === txId ? res.transaction : item))
      );
      setRejectingId(null);
      setSuccessMsg(
        `Marked ${res.transaction.studentName}'s transfer as rejected.`
      );
      await onRefreshStudentSession();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not reject transfer.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await apiAdminLogout();
    setMerchant(null);
    setTransactions([]);
    await loadStatusAndOverview();
    await onAdminSessionChange?.();
  };

  const awaitingCount = transactions.filter(
    (t) => t.status === 'submitted'
  ).length;
  const filteredTransactions =
    txFilter === 'all'
      ? transactions
      : transactions.filter((t) => t.status === txFilter);

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface">
      <div className="w-full max-w-4xl mx-auto px-4 py-6 flex flex-col gap-5">
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('subscription')}
              aria-label="Back to checkout"
              className="w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface flex items-center justify-center shrink-0 hover:border-bright-blue"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-xl lg:text-2xl font-bold text-light-on-surface">
                Merchant Mobile Money Admin
              </h1>
              <p className="font-body text-xs sm:text-sm text-light-on-surface-variant">
                Set your receiving Orange Money &amp; Africell Money numbers and approve student transfers
              </p>
            </div>
          </div>

          {status?.authenticated && (
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="min-h-[40px] px-3 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-on-surface font-label text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Admin Lock</span>
            </button>
          )}
        </header>

        {errorMsg && (
          <p
            role="alert"
            className="p-3.5 rounded-xl bg-light-error-container text-light-on-error-container font-label text-xs font-semibold"
          >
            {errorMsg}
          </p>
        )}
        {successMsg && (
          <p
            role="status"
            className="p-3.5 rounded-xl bg-light-success-container text-light-on-success-container font-label text-xs font-semibold"
          >
            {successMsg}
          </p>
        )}

        {loading || !status ? (
          <div className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-6 text-center font-body text-sm text-light-on-surface-variant">
            Loading Merchant Admin...
          </div>
        ) : !status.adminClaimed ? (
          <section className="max-w-lg mx-auto w-full bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 lg:p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-headline text-lg font-bold text-light-on-surface">
                  First-Run Merchant Setup
                </h2>
                <p className="font-body text-xs text-light-on-surface-variant mt-0.5">
                  Claim your Merchant Admin passcode and enter your Sierra Leone Mobile Money numbers so student payments go directly to you.
                </p>
              </div>
            </div>

            <form onSubmit={handleClaim} noValidate className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-xs font-semibold text-light-on-surface">
                  Recipient / Business Name Shown to Students
                </span>
                <input
                  type="text"
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="Amos Kamara · SALONEpassQUESTION"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-light-surface border border-light-outline-variant text-sm"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-xs font-semibold text-light-on-surface">
                  Your Orange Money Number (*144#)
                </span>
                <input
                  type="tel"
                  value={orangeNumber}
                  onChange={(e) => setOrangeNumber(e.target.value)}
                  placeholder="076 412 890"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-light-surface border border-light-outline-variant font-mono text-sm"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-xs font-semibold text-light-on-surface">
                  Your Africell Money Number (*161#)
                </span>
                <input
                  type="tel"
                  value={africellNumber}
                  onChange={(e) => setAfricellNumber(e.target.value)}
                  placeholder="077 510 220"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-light-surface border border-light-outline-variant font-mono text-sm"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-xs font-semibold text-light-on-surface">
                  Create Admin Passcode (Minimum 6 characters)
                </span>
                <div className="relative flex items-center">
                  <input
                    type={showPasscode ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Choose a private admin passcode"
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-xl bg-light-surface border border-light-outline-variant text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((p) => !p)}
                    aria-label="Show or hide passcode"
                    className="absolute right-1.5 w-9 h-9 rounded-full text-light-on-surface-variant flex items-center justify-center"
                  >
                    {showPasscode ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-light-primary text-light-on-primary font-label text-sm font-bold hover:bg-light-secondary disabled:opacity-60"
              >
                {busy ? 'Saving Setup...' : 'Claim Admin & Save Payout Numbers'}
              </button>
            </form>
          </section>
        ) : !status.authenticated ? (
          <section className="max-w-md mx-auto w-full bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-5 lg:p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-light-primary-container text-light-on-primary-container flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-headline text-lg font-bold text-light-on-surface">
                  Unlock Merchant Admin
                </h2>
                <p className="font-body text-xs text-light-on-surface-variant mt-0.5">
                  {status.usingEnvPasscode
                    ? 'Enter the ADMIN_PASSCODE configured in Settings → Secrets.'
                    : 'Enter your claimed Merchant Admin passcode to manage payout numbers and approve transfers.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleLogin} noValidate className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-xs font-semibold text-light-on-surface">
                  Admin Passcode
                </span>
                <div className="relative flex items-center">
                  <input
                    type={showPasscode ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="Enter admin passcode"
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2 rounded-xl bg-light-surface border border-light-outline-variant text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((p) => !p)}
                    aria-label="Show or hide passcode"
                    className="absolute right-1.5 w-9 h-9 rounded-full text-light-on-surface-variant flex items-center justify-center"
                  >
                    {showPasscode ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-light-primary text-light-on-primary font-label text-sm font-bold hover:bg-light-secondary disabled:opacity-60"
              >
                {busy ? 'Checking...' : 'Sign In to Merchant Admin'}
              </button>
            </form>
          </section>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Receiving Mobile Money Numbers */}
            <section className="lg:col-span-5 bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 lg:p-5 shadow-sm flex flex-col gap-4">
              <div className="flex items-center gap-2.5">
                <Wallet className="w-5 h-5 text-light-primary shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="font-title text-base font-bold text-light-on-surface">
                    Your Receiving Mobile Numbers
                  </h2>
                  <p className="font-body text-xs text-light-on-surface-variant">
                    Students transfer Le 5 or Le 25 directly to these numbers.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSavePayout} noValidate className="flex flex-col gap-3">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-xs font-semibold text-light-on-surface">
                    Account / Business Name
                  </span>
                  <input
                    type="text"
                    disabled={merchant?.lockedByEnv.accountName}
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="Amos Kamara"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-light-surface border border-light-outline-variant text-sm disabled:opacity-60"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-xs font-semibold text-light-on-surface">
                    Orange Money Number (*144#)
                  </span>
                  <div className="relative flex items-center">
                    <Smartphone
                      className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="tel"
                      disabled={merchant?.lockedByEnv.orangeMoneyNumber}
                      value={orangeNumber}
                      onChange={(e) => setOrangeNumber(e.target.value)}
                      placeholder="076 412 890"
                      className="w-full min-h-[44px] pl-9 pr-3.5 py-2 rounded-xl bg-light-surface border border-light-outline-variant font-mono text-sm disabled:opacity-60"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-xs font-semibold text-light-on-surface">
                    Africell Money Number (*161#)
                  </span>
                  <div className="relative flex items-center">
                    <Smartphone
                      className="w-4 h-4 text-light-on-surface-variant absolute left-3.5 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="tel"
                      disabled={merchant?.lockedByEnv.africellMoneyNumber}
                      value={africellNumber}
                      onChange={(e) => setAfricellNumber(e.target.value)}
                      placeholder="077 510 220"
                      className="w-full min-h-[44px] pl-9 pr-3.5 py-2 rounded-xl bg-light-surface border border-light-outline-variant font-mono text-sm disabled:opacity-60"
                    />
                  </div>
                </label>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-xs font-bold hover:bg-light-secondary disabled:opacity-60"
                >
                  {busy ? 'Saving...' : 'Save Receiving Numbers'}
                </button>
              </form>
            </section>

            {/* Incoming Transfer Approvals */}
            <section className="lg:col-span-7 bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 lg:p-5 shadow-sm flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-title text-base font-bold text-light-on-surface">
                    Student Transfers ({transactions.length})
                  </h2>
                  <p className="font-body text-xs text-light-on-surface-variant">
                    Match the SMS Transaction ID on your phone before unlocking.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void loadStatusAndOverview()}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-light-outline-variant text-light-primary font-label text-xs font-bold inline-flex items-center gap-1.5 hover:border-bright-blue"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Refresh</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['submitted', `Awaiting (${awaitingCount})`],
                    ['success', 'Approved'],
                    ['failed', 'Rejected'],
                    ['pending', 'Unsubmitted'],
                    ['all', 'All'],
                  ] as [AdminTxFilter, string][]
                ).map(([key, label]) => {
                  const active = txFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setTxFilter(key)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg font-label text-xs font-bold ${
                        active
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              {filteredTransactions.length === 0 ? (
                <div className="p-6 rounded-xl bg-light-surface text-center font-body text-xs text-light-on-surface-variant">
                  No transfers in this filter yet.
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {filteredTransactions.map((tx) => {
                    const canDecide =
                      tx.status === 'submitted' || tx.status === 'pending';
                    return (
                      <article
                        key={tx.id}
                        className="p-4 rounded-xl bg-light-surface border border-light-outline-variant flex flex-col gap-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-title text-sm font-bold text-light-on-surface truncate">
                              {tx.studentName} · {tx.planName} ({tx.amountLabel})
                            </p>
                            <p className="font-body text-xs text-light-on-surface-variant truncate">
                              Account: {tx.studentContact} · {tx.provider}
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
                                    : 'bg-light-primary-container text-light-on-primary-container'
                            }`}
                          >
                            {tx.status === 'success'
                              ? 'Approved'
                              : tx.status === 'submitted'
                                ? 'Needs Review'
                                : tx.status === 'failed'
                                  ? 'Rejected'
                                  : 'Awaiting SMS'}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-light-surface-container-lowest p-3 rounded-lg border border-light-outline-variant">
                          <div>
                            <span className="text-light-on-surface-variant">
                              Sent From:
                            </span>{' '}
                            <span className="font-mono font-semibold text-light-on-surface">
                              {tx.phoneNumber}
                            </span>
                          </div>
                          <div>
                            <span className="text-light-on-surface-variant">
                              Sent To:
                            </span>{' '}
                            <span className="font-mono font-semibold text-light-on-surface">
                              {tx.merchantPhoneNumber || 'Not recorded'}
                            </span>
                          </div>
                          <div className="sm:col-span-2">
                            <span className="text-light-on-surface-variant">
                              SMS Transaction ID:
                            </span>{' '}
                            <span className="font-mono font-bold text-light-primary">
                              {tx.smsReference || 'Not submitted yet'}
                            </span>
                          </div>
                        </div>

                        {canDecide && (
                          <div className="flex flex-col gap-2">
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleApprove(tx.id)}
                                className="min-h-[40px] px-3 py-2 rounded-xl bg-light-success text-light-on-success font-label text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-60"
                              >
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                <span>Approve &amp; Unlock</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  setRejectingId((prev) =>
                                    prev === tx.id ? null : tx.id
                                  )
                                }
                                className="min-h-[40px] px-3 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-error font-label text-xs font-bold inline-flex items-center justify-center gap-1.5 hover:border-light-error disabled:opacity-60"
                              >
                                <XCircle className="w-4 h-4" aria-hidden="true" />
                                <span>Reject</span>
                              </button>
                            </div>

                            {rejectingId === tx.id && (
                              <div className="flex flex-col gap-2 p-3 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant">
                                <input
                                  type="text"
                                  value={rejectReason}
                                  onChange={(e) => setRejectReason(e.target.value)}
                                  placeholder="Reason shown to student"
                                  className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-light-surface border border-light-outline-variant text-xs"
                                />
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleReject(tx.id)}
                                  className="min-h-[36px] px-3 py-1.5 rounded-lg bg-light-error text-light-on-error font-label text-xs font-bold"
                                >
                                  Confirm Rejection
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
