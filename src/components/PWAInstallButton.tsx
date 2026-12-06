import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'sidebar';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'sidebar'
            ? 'w-full min-h-[40px] px-3 py-2 rounded-lg bg-golden-yellow text-on-golden-yellow hover:bg-tertiary-90 font-label text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm'
            : 'min-h-[40px] px-3 rounded-lg bg-golden-yellow text-on-golden-yellow hover:bg-tertiary-90 font-label text-xs font-bold inline-flex items-center gap-1.5 shadow-sm whitespace-nowrap'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'sidebar'
              ? 'w-full min-h-[40px] px-3 py-2 rounded-lg border border-light-outline-variant bg-light-surface text-light-primary hover:border-bright-blue font-label text-xs font-bold inline-flex items-center justify-center gap-2'
              : 'min-h-[40px] px-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:border-bright-blue font-label text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap'
          }
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Install App</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install SALONEpassQUESTION on iPhone or iPad"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          >
            <div className="w-full max-w-sm rounded-2xl bg-light-surface-container-lowest border border-light-outline-variant p-5 shadow-lg flex flex-col gap-4 text-left">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-base font-bold text-light-on-surface">
                  Install on iPhone or iPad
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install guide"
                  className="w-9 h-9 rounded-full text-light-on-surface-variant flex items-center justify-center hover:bg-light-surface"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <ol className="font-body text-xs text-light-on-surface flex flex-col gap-2.5 list-decimal list-inside">
                <li>
                  Tap the <strong className="inline-flex items-center gap-1 font-label"><Share className="w-3.5 h-3.5 inline" aria-hidden="true" /> Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  Scroll down and tap <strong className="font-label">Add to Home Screen</strong>.
                </li>
                <li>
                  Tap <strong className="font-label">Add</strong> to launch SALONEpassQUESTION full-screen from your home screen.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-light-primary text-light-on-primary font-label text-xs font-bold hover:bg-light-secondary"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
