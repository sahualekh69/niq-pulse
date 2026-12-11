import React, { useEffect, useState } from 'react';
import { Download, Smartphone, X, WifiOff, Copy, Check, Share2, QrCode } from 'lucide-react';
import QRCode from 'qrcode';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const appUrl = typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    if (!guideOpen || !appUrl) return;
    let active = true;
    QRCode.toDataURL(appUrl, {
      width: 220,
      margin: 2,
      color: {
        dark: '#09090b',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [guideOpen, appUrl]);

  const handleCopyUrl = async () => {
    if (!appUrl || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const handleNativeShare = async () => {
    if (!appUrl || !navigator.share) return;
    try {
      await navigator.share({
        title: 'NIQ Pulse',
        text: 'Download and open NIQ Pulse on your mobile phone (Created by Tanmay Sahu).',
        url: appUrl,
      });
    } catch {
      // User cancelled share
    }
  };

  if (isInstalled) {
    return null;
  }

  return (
    <>
      {isInstallable ? (
        <button
          type="button"
          onClick={install}
          className={
            compact
              ? 'min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors'
              : 'w-full min-h-[44px] px-3 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors'
          }
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>{compact ? 'Install App' : 'Download NIQ Pulse'}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setGuideOpen(true)}
          className={
            compact
              ? 'min-h-[38px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors'
              : 'w-full min-h-[44px] px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-200 flex items-center justify-between whitespace-nowrap shrink-0 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors'
          }
        >
          <span className="inline-flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-rose-500 shrink-0" />
            <span>{compact ? 'Mobile App' : 'Download on Mobile'}</span>
          </span>
        </button>
      )}

      {guideOpen && (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white dark:bg-zinc-900 rounded-t-3xl sm:rounded-3xl border border-zinc-200 dark:border-zinc-800 p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold">Get NIQ Pulse on Mobile</h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Installable mobile app · Founded by Tanmay Sahu
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close mobile download guide"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scannable QR Code for instant mobile open */}
            <div className="flex flex-col items-center text-center gap-3 py-3 border-y border-zinc-200 dark:border-zinc-800">
              {qrDataUrl ? (
                <div className="p-2.5 bg-white rounded-2xl">
                  <img
                    src={qrDataUrl}
                    alt="Scan QR code to open NIQ Pulse on mobile"
                    className="w-40 h-40 block"
                  />
                </div>
              ) : (
                <div className="w-44 h-44 rounded-2xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center">
                  <QrCode className="w-10 h-10 text-zinc-400" />
                </div>
              )}
              <p className="text-xs text-zinc-600 dark:text-zinc-300 max-w-xs leading-relaxed">
                Scan this QR code with your phone camera to open NIQ Pulse in Chrome or Safari and install it to your home screen.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2 w-full pt-1">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? 'Link copied' : 'Copy mobile link'}</span>
                </button>
                {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Share link</span>
                  </button>
                )}
              </div>
            </div>

            {isIOS ? (
              <div className="space-y-1.5 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                <p className="font-semibold text-sm text-zinc-950 dark:text-zinc-50">
                  Install on iPhone / iPad (Safari)
                </p>
                <p>1. Open the copied link in Safari (outside any preview frame).</p>
                <p>2. Tap the <strong>Share</strong> icon, then select <strong>Add to Home Screen</strong>.</p>
                <p>3. Open NIQ Pulse full-screen from your home screen.</p>
              </div>
            ) : (
              <div className="space-y-4 text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                <div className="space-y-1">
                  <p className="font-semibold text-sm text-zinc-950 dark:text-zinc-50">
                    Android Direct Install (Chrome)
                  </p>
                  <p>
                    Open the link above in Android Chrome, tap the menu (<strong>⋮</strong>), and tap <strong>Install app</strong> or <strong>Add to Home screen</strong>. It installs like a native app with full-screen navigation and offline caching.
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="font-semibold text-sm text-zinc-950 dark:text-zinc-50">
                    Android APK Package
                  </p>
                  <p>
                    To generate an installable <code className="font-mono">.apk</code> file, paste your live NIQ Pulse link into <strong>PWABuilder</strong> or build locally with the pre-configured Capacitor setup (<code className="font-mono">capacitor.config.ts</code>).
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-semibold transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-zinc-950 shadow-lg">
      <WifiOff className="w-4 h-4" />
      <span>Offline mode · Viewing cached data</span>
    </div>
  );
};
