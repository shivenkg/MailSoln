import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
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
        className="group/pwabtn inline-flex items-center px-2.5 py-1.5 rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200 hover:bg-blue-100/80 dark:hover:bg-blue-900/60 text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
        title="Install AlphaNova Mail as a standalone desktop/mobile app with offline access"
      >
        <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/pwabtn:max-w-[100px] group-hover/pwabtn:opacity-100 group-hover/pwabtn:translate-x-0 group-hover/pwabtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
          Install App
        </span>
        <Download className="w-3.5 h-3.5 shrink-0" />
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="group/pwabtn inline-flex items-center px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 text-xs font-medium transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
          title="Install AlphaNova Mail on iPhone or iPad"
        >
          <span className="max-w-0 overflow-hidden opacity-0 translate-x-1.5 group-hover/pwabtn:max-w-[100px] group-hover/pwabtn:opacity-100 group-hover/pwabtn:translate-x-0 group-hover/pwabtn:mr-1.5 transition-all duration-200 ease-out whitespace-nowrap">
            Install App
          </span>
          <Download className="w-3.5 h-3.5 shrink-0" />
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Install AlphaNova Mail on iOS"
          >
            <div className="w-full max-w-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                  Install AlphaNova Mail on iOS
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  aria-label="Close install instructions"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="mt-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                1. Tap the <strong>Share</strong> button in the Safari toolbar.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
                <br />
                3. Launch AlphaNova Mail from your home screen for full offline mailbox caching.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-md bg-blue-700 hover:bg-blue-800 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
