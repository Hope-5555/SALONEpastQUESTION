import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Clock,
  Download,
  Printer,
  RefreshCw,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { PaymentReceipt, ScreenId } from '../types';

interface PaymentStatusScreenProps {
  receipt: PaymentReceipt;
  studentName: string;
  onRefreshStatus?: () => Promise<void>;
  onNavigate: (screen: ScreenId) => void;
}

export function PaymentStatusScreen({
  receipt,
  studentName,
  onRefreshStatus,
  onNavigate,
}: PaymentStatusScreenProps) {
  const [receiptNotice, setReceiptNotice] = useState<{
    tone: 'info' | 'success';
    text: string;
  } | null>(null);
  const [checking, setChecking] = useState(false);

  const firstName = studentName.trim().split(' ')[0] || 'Scholar';
  const isSubmitted = receipt.status === 'submitted';
  const isSuccess = receipt.status === 'success' || (!receipt.status && receipt.outcome === 'success');
  const parsedCreatedAt = receipt.createdAt ? Date.parse(receipt.createdAt) : NaN;
  const formattedDate = Number.isFinite(parsedCreatedAt)
    ? new Date(parsedCreatedAt).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'Just now';

  const handlePrintReceipt = () => {
    setReceiptNotice(null);
    let printDialogOpened = false;
    const onBeforePrint = () => {
      printDialogOpened = true;
    };
    window.addEventListener('beforeprint', onBeforePrint, { once: true });

    try {
      window.print();
    } catch {
      printDialogOpened = false;
    }

    window.setTimeout(() => {
      window.removeEventListener('beforeprint', onBeforePrint);
      if (!printDialogOpened) {
        setReceiptNotice({
          tone: 'info',
          text: 'Your browser preview blocked the system print dialog. Use "Save Receipt Image" below to download and print or share it anytime.',
        });
      }
    }, 350);
  };

  const handleDownloadReceipt = () => {
    const canvas = document.createElement('canvas');
    const width = 720;
    const height = 840;
    const scale = 2;
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawRoundedRect = (
      x: number,
      y: number,
      w: number,
      h: number,
      r: number | [number, number, number, number]
    ) => {
      const [tl, tr, br, bl] = Array.isArray(r) ? r : [r, r, r, r];
      ctx.beginPath();
      ctx.moveTo(x + tl, y);
      ctx.lineTo(x + w - tr, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
      ctx.lineTo(x + w, y + h - br);
      ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
      ctx.lineTo(x + bl, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
      ctx.lineTo(x, y + tl);
      ctx.quadraticCurveTo(x, y, x + tl, y);
      ctx.closePath();
    };

    ctx.scale(scale, scale);

    // Background
    ctx.fillStyle = '#F7F9FC';
    ctx.fillRect(0, 0, width, height);

    // Card shell
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#D7E2FF';
    ctx.lineWidth = 2;
    drawRoundedRect(36, 36, width - 72, height - 72, 24);
    ctx.fill();
    ctx.stroke();

    // Header band
    ctx.fillStyle = '#173B78';
    drawRoundedRect(36, 36, width - 72, 148, [24, 24, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#FFC857';
    ctx.font = '700 16px Manrope, system-ui, sans-serif';
    ctx.fillText('SALONEpassQUESTION', 72, 86);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 28px Manrope, system-ui, sans-serif';
    ctx.fillText('Official Payment Receipt', 72, 128);

    ctx.fillStyle = '#D8E2FF';
    ctx.font = '500 15px Manrope, system-ui, sans-serif';
    ctx.fillText(`Issued ${formattedDate}`, 72, 158);

    // Verified badge
    ctx.fillStyle = '#C1FFD5';
    drawRoundedRect(72, 214, 230, 38, 8);
    ctx.fill();
    ctx.fillStyle = '#002111';
    ctx.font = '700 14px Manrope, system-ui, sans-serif';
    ctx.fillText('SUBSCRIPTION ACTIVE · PAID', 92, 238);

    // Rows
    const rows: [string, string][] = [
      ['Student Name', studentName || 'Scholar'],
      ['Plan', receipt.planName || 'Subscription'],
      ['Payment Method', receipt.provider || 'Mobile Money'],
      ['Mobile Money Number', receipt.phoneNumber || '-'],
      ['Transaction Reference', receipt.reference || '-'],
      ['Valid Until', receipt.validUntil || '-'],
    ];

    let y = 296;
    for (const [label, value] of rows) {
      ctx.fillStyle = '#525F78';
      ctx.font = '500 16px Manrope, system-ui, sans-serif';
      ctx.fillText(label, 72, y);

      ctx.fillStyle = '#17243B';
      ctx.font = '700 16px Manrope, system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(value, width - 72, y, 360);
      ctx.textAlign = 'left';

      ctx.strokeStyle = '#EDF0FF';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(72, y + 20);
      ctx.lineTo(width - 72, y + 20);
      ctx.stroke();

      y += 62;
    }

    // Total box
    ctx.fillStyle = '#EDF0FF';
    drawRoundedRect(72, y + 10, width - 144, 78, 16);
    ctx.fill();

    ctx.fillStyle = '#17243B';
    ctx.font = '700 18px Manrope, system-ui, sans-serif';
    ctx.fillText('Total Paid', 96, y + 56);

    ctx.fillStyle = '#173B78';
    ctx.font = '800 28px Manrope, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(receipt.amountLabel || 'Le 0', width - 96, y + 58);
    ctx.textAlign = 'left';

    // Footer
    ctx.fillStyle = '#525F78';
    ctx.font = '500 14px Manrope, system-ui, sans-serif';
    ctx.fillText(
      'Includes all 252 BECE & WASSCE past questions, Krio videos, and full quizzes.',
      72,
      height - 76
    );

    const safeRef = (receipt.reference || 'RECEIPT').replace(/[^A-Za-z0-9_-]/g, '');
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `SALONEpassQUESTION-Receipt-${safeRef}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setReceiptNotice({
        tone: 'success',
        text: `Saved SALONEpassQUESTION-Receipt-${safeRef}.png to your downloads.`,
      });
    }, 'image/png');
  };

  return (
    <div className="min-h-screen print:min-h-0 bg-light-surface print:bg-white text-light-on-surface flex flex-col justify-center print:block">
      <div className="w-full max-w-md mx-auto px-4 py-6 print:py-2 flex flex-col justify-between gap-6">
        <header className="flex items-center justify-between print:hidden">
          <button
            type="button"
            onClick={() => onNavigate('subscription')}
            aria-label="Go back"
            className="w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface flex items-center justify-center hover:border-bright-blue"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <span className="font-label text-xs font-semibold text-light-on-surface-variant">
            {isSubmitted
              ? 'Transfer Verification Pending'
              : isSuccess
                ? 'Server-Verified Receipt'
                : 'Payment Status'}
          </span>
          {isSuccess ? (
            <button
              type="button"
              onClick={handlePrintReceipt}
              aria-label="Print receipt"
              title="Print receipt"
              className="w-11 h-11 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface flex items-center justify-center hover:border-bright-blue"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
            </button>
          ) : (
            <span className="w-11" aria-hidden="true" />
          )}
        </header>

        <main className="flex flex-col gap-5">
          {isSubmitted ? (
            <>
              <div className="flex flex-col items-center text-center gap-3">
                <div className="w-16 h-16 rounded-full bg-light-tertiary-container text-light-tertiary flex items-center justify-center">
                  <Clock className="w-9 h-9" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1">
                  <span
                    role="status"
                    className="inline-flex items-center justify-center self-center px-3 py-1 rounded-md bg-golden-yellow text-on-golden-yellow font-label text-xs font-bold"
                  >
                    Awaiting Merchant Approval
                  </span>
                  <h1 className="font-headline text-2xl font-bold text-light-on-surface text-balance mt-1">
                    Transfer Reference Submitted!
                  </h1>
                  <p className="font-body text-sm text-light-on-surface-variant text-balance">
                    Your {receipt.provider} transfer of{' '}
                    <strong className="font-label text-light-on-surface tabular-nums">
                      {receipt.amountLabel}
                    </strong>{' '}
                    is queued for merchant confirmation.
                  </p>
                </div>
              </div>

              <article className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 shadow-sm flex flex-col gap-3">
                <h2 className="font-title text-base font-bold text-light-on-surface">
                  Submitted Transfer Details
                </h2>
                <div className="flex flex-col gap-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface-variant">Plan</span>
                    <span className="font-label font-bold text-light-on-surface">
                      {receipt.planName} ({receipt.amountLabel})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface-variant">Paid From</span>
                    <span className="font-mono font-bold text-light-on-surface">
                      {receipt.phoneNumber}
                    </span>
                  </div>
                  {receipt.merchantPhoneNumber && (
                    <div className="flex items-center justify-between">
                      <span className="text-light-on-surface-variant">Paid To</span>
                      <span className="font-mono font-bold text-light-on-surface">
                        {receipt.merchantPhoneNumber}
                      </span>
                    </div>
                  )}
                  {receipt.smsReference && (
                    <div className="flex items-center justify-between">
                      <span className="text-light-on-surface-variant">SMS Transaction ID</span>
                      <span className="font-mono font-bold text-light-primary">
                        {receipt.smsReference}
                      </span>
                    </div>
                  )}
                </div>
              </article>

              {onRefreshStatus && (
                <button
                  type="button"
                  disabled={checking}
                  onClick={async () => {
                    setChecking(true);
                    try {
                      await onRefreshStatus();
                    } finally {
                      setChecking(false);
                    }
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-xs font-bold inline-flex items-center justify-center gap-2 hover:border-bright-blue"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>{checking ? 'Checking Approval...' : 'Refresh Approval Status'}</span>
                </button>
              )}
            </>
          ) : isSuccess ? (
            <>
              <div className="flex flex-col items-center text-center gap-3">
                <div className="w-16 h-16 rounded-full bg-light-success-container text-light-success flex items-center justify-center">
                  <CheckCircle2 className="w-9 h-9" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1">
                  <span
                    role="status"
                    className="inline-flex items-center justify-center self-center px-3 py-1 rounded-md bg-light-success-container text-light-on-success-container font-label text-xs font-bold"
                  >
                    Subscription Active
                  </span>
                  <h1 className="font-headline text-2xl font-bold text-light-on-surface text-balance mt-1">
                    {receipt.planName} Activated!
                  </h1>
                  <p className="font-body text-sm text-light-on-surface-variant text-balance">
                    Your {receipt.provider} payment of{' '}
                    <strong className="font-label text-light-on-surface tabular-nums">
                      {receipt.amountLabel}
                    </strong>{' '}
                    was verified.
                  </p>
                </div>
              </div>

              <article className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 shadow-sm print:shadow-none flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-title text-base font-bold text-light-on-surface">
                    Payment Receipt
                  </h2>
                  <span className="font-mono text-[11px] text-light-on-surface-variant">
                    {formattedDate}
                  </span>
                </div>
                <div className="flex flex-col gap-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface-variant">Student</span>
                    <span className="font-label font-bold text-light-on-surface">
                      {studentName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface-variant">Plan</span>
                    <span className="font-label font-bold text-light-on-surface">
                      {receipt.planName}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface-variant">Method</span>
                    <span className="font-label font-bold text-light-on-surface">
                      {receipt.provider} ({receipt.phoneNumber})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface-variant">Reference</span>
                    <span className="font-mono text-xs font-medium text-light-on-surface tabular-nums">
                      {receipt.reference}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-light-on-surface-variant">Valid Until</span>
                    <span className="font-label font-bold text-light-on-surface tabular-nums">
                      {receipt.validUntil}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-light-outline-variant flex items-center justify-between">
                    <span className="font-label text-xs font-bold text-light-on-surface">
                      Total Paid
                    </span>
                    <span className="font-headline text-lg font-bold text-light-primary tabular-nums">
                      {receipt.amountLabel}
                    </span>
                  </div>
                </div>
              </article>

              {/* Print & Download Receipt Actions */}
              <div className="flex flex-col gap-2 print:hidden">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handlePrintReceipt}
                    className="min-h-[44px] px-3 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-bright-blue font-label text-xs font-bold inline-flex items-center justify-center gap-2"
                  >
                    <Printer className="w-4 h-4 text-light-primary" aria-hidden="true" />
                    <span>Print Receipt</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadReceipt}
                    className="min-h-[44px] px-3 py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:border-bright-blue font-label text-xs font-bold inline-flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4 text-light-primary" aria-hidden="true" />
                    <span>Save Receipt Image</span>
                  </button>
                </div>
                {receiptNotice && (
                  <p
                    role="status"
                    className={`p-3 rounded-xl font-body text-xs ${
                      receiptNotice.tone === 'success'
                        ? 'bg-light-success-container text-light-on-success-container'
                        : 'bg-light-primary-container text-light-on-primary-container'
                    }`}
                  >
                    {receiptNotice.text}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-light-primary-container p-4 flex flex-col gap-2">
                <p className="font-label text-xs font-bold text-light-on-primary-container">
                  Now Unlocked for {firstName}:
                </p>
                <ul className="flex flex-col gap-1.5 font-body text-xs text-light-on-primary-container">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>All 252 BECE &amp; WASSCE past questions (2019–2024)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>All 6 interactive Krio chalkboard video lessons</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Full subject quizzes &amp; timed mock exams</span>
                  </li>
                </ul>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col items-center text-center gap-3">
                <div className="w-16 h-16 rounded-full bg-light-error-container text-light-error flex items-center justify-center">
                  <AlertCircle className="w-9 h-9" aria-hidden="true" />
                </div>
                <div className="flex flex-col gap-1">
                  <span
                    role="status"
                    className="inline-flex items-center justify-center self-center px-3 py-1 rounded-md bg-light-error-container text-light-on-error-container font-label text-xs font-bold"
                  >
                    Payment Not Completed
                  </span>
                  <h1 className="font-headline text-2xl font-bold text-light-on-surface text-balance mt-1">
                    We Couldn’t Verify Your Payment
                  </h1>
                  <p className="font-body text-sm text-light-on-surface-variant text-balance">
                    No money was deducted from{' '}
                    <strong className="font-label text-light-on-surface tabular-nums">
                      {receipt.phoneNumber}
                    </strong>{' '}
                    (Ref: <span className="font-mono">{receipt.reference}</span>).
                  </p>
                </div>
              </div>

              <article className="bg-light-surface-container-lowest rounded-2xl border border-light-outline-variant p-4 shadow-sm flex flex-col gap-3">
                <h2 className="font-title text-base font-bold text-light-on-surface">
                  What Happened?
                </h2>
                <p className="font-body text-sm text-light-on-surface-variant text-pretty">
                  {receipt.failureReason ||
                    `Your ${receipt.provider} transfer could not be verified yet.`}
                </p>
                <div className="pt-2 border-t border-light-outline-variant flex flex-col gap-2 font-body text-xs text-light-on-surface">
                  <p className="flex items-center gap-2">
                    <Wallet className="w-[18px] h-[18px] text-light-secondary shrink-0" aria-hidden="true" />
                    <span>Confirm you sent the exact plan amount to the merchant number</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Smartphone className="w-[18px] h-[18px] text-light-secondary shrink-0" aria-hidden="true" />
                    <span>Submit the exact Transaction ID from your {receipt.provider} SMS</span>
                  </p>
                </div>
              </article>
            </>
          )}
        </main>

        <footer className="flex flex-col gap-2.5 pt-2 print:hidden">
          <button
            type="button"
            onClick={() =>
              onNavigate(isSuccess ? 'subjects' : isSubmitted ? 'home' : 'subscription')
            }
            className="w-full inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-3 rounded-xl bg-light-primary text-light-on-primary shadow-sm hover:bg-light-secondary font-label text-sm font-bold"
          >
            {isSuccess && <BookOpenCheck className="w-4 h-4" aria-hidden="true" />}
            <span>
              {isSuccess
                ? 'View All 252 Past Questions'
                : isSubmitted
                  ? 'Return to Home While Waiting'
                  : 'Try Payment Again'}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              onNavigate(isSuccess ? 'videos' : isSubmitted ? 'subscription' : 'home')
            }
            className="w-full inline-flex items-center justify-center min-h-[44px] font-label text-xs font-semibold text-light-secondary hover:underline"
          >
            {isSuccess
              ? 'Watch All 6 Krio Videos'
              : isSubmitted
                ? 'Back to Payment Plans'
                : 'Return to Home'}
          </button>
        </footer>
      </div>
    </div>
  );
}
