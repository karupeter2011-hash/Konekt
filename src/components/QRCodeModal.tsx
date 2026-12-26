import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, QrCode, X } from 'lucide-react';

export const SHAREABLE_APP_URL =
  'https://ais-pre-swh5mew3tvffkq2iw6faeo-335362579160.europe-west3.run.app';
export const DEV_APP_URL =
  'https://ais-dev-swh5mew3tvffkq2iw6faeo-335362579160.europe-west3.run.app';

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

interface QRCodeModalProps {
  appName: string;
  onClose: () => void;
}

export const QRCodeModal: React.FC<QRCodeModalProps> = ({ appName, onClose }) => {
  const isDevHost =
    typeof window !== 'undefined' && window.location.hostname.includes('ais-dev-');

  const currentOrigin =
    typeof window !== 'undefined' && window.location.origin.startsWith('http')
      ? window.location.origin
      : DEV_APP_URL;

  const [mode, setMode] = useState<'preview' | 'share' | 'custom'>(
    isDevHost ? 'preview' : 'share',
  );
  const [customUrl, setCustomUrl] = useState('');
  const [dataUrl, setDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const activeUrl =
    mode === 'preview'
      ? isDevHost
        ? currentOrigin
        : DEV_APP_URL
      : mode === 'share'
        ? SHAREABLE_APP_URL
        : normalizeUrl(customUrl);

  useEffect(() => {
    let cancelled = false;
    if (!activeUrl) {
      setDataUrl('');
      setQrError('Enter your website link above to generate a QR code.');
      return;
    }

    try {
      new URL(activeUrl);
    } catch {
      setDataUrl('');
      setQrError('Please enter a valid web address (for example: https://example.com).');
      return;
    }

    setQrError(null);
    QRCode.toDataURL(activeUrl, {
      width: 768,
      margin: 4,
      errorCorrectionLevel: 'Q',
      color: {
        dark: '#000000',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrError('Could not generate QR code for that link.');
      });

    return () => {
      cancelled = true;
    };
  }, [activeUrl]);

  const handleCopy = async () => {
    if (!activeUrl) return;
    try {
      await navigator.clipboard.writeText(activeUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${appName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'app'}-qr-code.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-[#E2E6E1] p-6 space-y-4 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-[#D2D7D0] rounded-full mx-auto -mt-2 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#121714]">
              Scan to Open {appName}
            </h2>
            <p className="mt-1 text-xs text-[#525B56]">
              High-contrast QR with full quiet zone for fast scanning on any phone camera.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#525B56] hover:bg-[#F7F8F6] shrink-0"
            aria-label="Close QR code"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#E9ECE7] rounded-lg">
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium transition min-h-[36px] whitespace-nowrap ${
              mode === 'preview' ? 'bg-white text-[#121714] shadow-xs' : 'text-[#525B56]'
            }`}
          >
            Owner Link
          </button>
          <button
            type="button"
            onClick={() => setMode('share')}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium transition min-h-[36px] whitespace-nowrap ${
              mode === 'share' ? 'bg-white text-[#121714] shadow-xs' : 'text-[#525B56]'
            }`}
          >
            Public Link
          </button>
          <button
            type="button"
            onClick={() => setMode('custom')}
            className={`flex-1 py-1.5 rounded-md text-xs font-medium transition min-h-[36px] whitespace-nowrap ${
              mode === 'custom' ? 'bg-white text-[#121714] shadow-xs' : 'text-[#525B56]'
            }`}
          >
            Custom URL
          </button>
        </div>

        {mode === 'preview' && (
          <div className="rounded-lg border border-[#0F6A4A]/20 bg-[#E9F3EE] px-3 py-2 text-xs text-[#0F6A4A]">
            Opens your live app right now when your phone is signed into your Google account.
          </div>
        )}

        {mode === 'share' && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            This public link works for all customers only <strong>after</strong> you click <strong>Publish</strong> in AI Studio (otherwise phones will see a 404 page).
          </div>
        )}

        {mode === 'custom' && (
          <input
            type="url"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="yourdomain.com or https://..."
            className="w-full rounded-lg border border-[#E2E6E1] px-3 py-2.5 text-sm focus:border-[#0F6A4A] focus:outline-none min-h-[44px]"
          />
        )}

        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E2E6E1] bg-white p-5">
          {qrError ? (
            <div className="py-16 text-center text-xs text-red-700">{qrError}</div>
          ) : dataUrl ? (
            <img
              src={dataUrl}
              alt={`QR code for ${activeUrl}`}
              className="w-64 h-64 bg-white"
            />
          ) : (
            <div className="w-64 h-64 flex items-center justify-center text-[#525B56]">
              <QrCode className="w-10 h-10" />
            </div>
          )}
          {activeUrl && (
            <a
              href={activeUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1 text-xs font-mono text-[#0F6A4A] hover:underline break-all text-center max-w-full"
            >
              <span>{activeUrl}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5 pb-safe">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!activeUrl}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#E2E6E1] bg-white px-4 py-2.5 text-sm font-medium text-[#121714] hover:border-[#0F6A4A] hover:text-[#0F6A4A] disabled:opacity-60 transition min-h-[44px]"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#0F6A4A]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Copy Link</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            disabled={!dataUrl}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F6A4A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0B5239] disabled:opacity-60 transition min-h-[44px]"
          >
            <Download className="w-4 h-4" />
            <span>Save PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
};
