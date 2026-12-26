import React, { useState } from 'react';
import { Download, Share2, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 rounded-lg border border-[#E2E6E1] bg-white px-3 py-2 text-xs font-medium text-[#121714] hover:border-[#0F6A4A] hover:text-[#0F6A4A] transition whitespace-nowrap shrink-0 min-h-[40px]'
            : 'inline-flex items-center gap-2 rounded-lg border border-[#0F6A4A] bg-[#E9F3EE] px-4 py-2.5 text-sm font-medium text-[#0F6A4A] hover:bg-[#0F6A4A] hover:text-white transition whitespace-nowrap shrink-0 min-h-[44px]'
        }
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Install App</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl p-6 border border-[#E2E6E1]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-[#D2D7D0] rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#121714]">
                  {isIOS ? 'Install on iPhone / iPad' : 'Download & Install App'}
                </h3>
                <p className="mt-1 text-sm text-[#525B56]">
                  Save this app to your home screen for one-tap and offline access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#525B56] hover:bg-[#F7F8F6]"
                aria-label="Close install instructions"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-3 text-sm text-[#121714]">
                <li className="flex items-start gap-3">
                  <span className="font-semibold text-[#0F6A4A] tabular-nums">1.</span>
                  <span className="flex items-center gap-1.5 flex-wrap">
                    Tap the <strong>Share</strong> button <Share2 className="w-4 h-4 inline text-[#0F6A4A]" /> in Safari.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-semibold text-[#0F6A4A] tabular-nums">2.</span>
                  <span>
                    Scroll down and select <strong>Add to Home Screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-semibold text-[#0F6A4A] tabular-nums">3.</span>
                  <span>
                    Tap <strong>Add</strong> to install Konekt right on your phone.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-3 text-sm text-[#121714]">
                <li className="flex items-start gap-3">
                  <span className="font-semibold text-[#0F6A4A] tabular-nums">1.</span>
                  <span>
                    Open the browser menu (three dots) in Chrome, Edge, or Samsung Internet.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-semibold text-[#0F6A4A] tabular-nums">2.</span>
                  <span>
                    Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-semibold text-[#0F6A4A] tabular-nums">3.</span>
                  <span>Confirm to launch Konekt in its own standalone window.</span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full rounded-lg bg-[#0F6A4A] py-3 text-sm font-medium text-white hover:bg-[#0B5239] transition"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
