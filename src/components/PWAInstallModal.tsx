import React, { useState } from 'react';
import { Check, Copy, Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { useI18n } from '../i18n/I18nContext';

interface PWAInstallButtonProps {
  compact?: boolean;
  variant?: 'compact' | 'banner' | 'full';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  variant,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedPublicUrl, setCopiedPublicUrl] = useState(false);
  const { lang, t } = useI18n();

  const isDevPreview =
    typeof window !== 'undefined' &&
    window.location.hostname.startsWith('ais-dev-');

  const publicSharedUrl =
    typeof window !== 'undefined'
      ? window.location.origin.replace('://ais-dev-', '://ais-pre-')
      : '';

  if (isInstalled) {
    return null;
  }

  const resolvedVariant = variant ?? (compact ? 'compact' : 'full');

  const handleClick = async () => {
    if (isInstallable) {
      try {
        const accepted = await install();
        if (accepted) return;
      } catch {
        // Fall back to guide modal if browser rejects prompt
      }
    }
    setShowGuide(true);
  };

  const handleCopyPublicUrl = async () => {
    if (!publicSharedUrl) return;
    try {
      await navigator.clipboard.writeText(publicSharedUrl);
      setCopiedPublicUrl(true);
      window.setTimeout(() => setCopiedPublicUrl(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <>
      {resolvedVariant === 'banner' ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#121218] border border-white/10 px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ff0033]/15 text-[#ff0033]">
              <Smartphone className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">
                {t.pwaBannerTitle}
              </div>
              <div className="text-xs text-zinc-400 truncate">
                {t.pwaBannerSub}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClick}
            aria-label={t.pwaBannerTitle}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#ff0033] hover:bg-[#e6002e] text-xs sm:text-sm font-bold text-white flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>{t.pwaInstallBtn}</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          aria-label={t.pwaBannerTitle}
          className={
            resolvedVariant === 'compact'
              ? 'min-h-[44px] min-w-[44px] flex items-center justify-center gap-1.5 rounded-xl bg-[#ff0033] hover:bg-[#e6002e] px-3 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0'
              : 'min-h-[44px] w-full flex items-center justify-center gap-2 rounded-xl bg-[#ff0033] hover:bg-[#e6002e] px-4 py-2.5 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0'
          }
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>
            {resolvedVariant === 'compact' ? t.pwaCompactBtn : t.pwaFullBtn}
          </span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#121216] border border-white/10 p-6 pb-8 sm:pb-6 shadow-2xl max-h-[90vh] overflow-y-auto no-scrollbar"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-zinc-700 sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ff0033]/15 text-[#ff0033]">
                  <Smartphone className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {t.pwaModalTitle}
                  </h3>
                  <p className="text-xs text-zinc-400">{t.pwaModalSub}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={t.close}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isInstallable && (
              <button
                type="button"
                onClick={() => void handleClick()}
                className="mt-4 min-h-[44px] w-full rounded-xl bg-[#ff0033] hover:bg-[#e6002e] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="h-4 w-4 shrink-0" />
                <span>{t.pwaInstallBtn}</span>
              </button>
            )}

            {isDevPreview && (
              <div className="mt-4 rounded-xl bg-amber-500/15 border border-amber-500/30 p-3.5 space-y-2.5 text-xs text-amber-100 leading-relaxed">
                <div>
                  {lang === 'ar'
                    ? 'في رابط التطوير (ais-dev) يمنع حاجز Google تجميع تطبيق Android مستقل داخل Chrome (لأنه يتطلب رابطاً عاماً بدون تسجيل دخول). لتثبيته كتطبيق مستقل 100%: انشر التطبيق من زر المشاركة في AI Studio وثبّته من الرابط العام (ais-pre)، أو افتح نفس رابط التطوير في متصفح Samsung Internet أو Microsoft Edge على Android.'
                    : lang === 'fr'
                    ? 'Sur le lien de développement privé (ais-dev), Chrome Android ne peut pas générer d’APK autonome (le serveur Google est bloqué par la session privée). Pour l’installer comme vraie application autonome : publiez l’app via Partager dans AI Studio puis installez depuis le lien public (ais-pre), ou ouvrez ce lien dans Samsung Internet / Microsoft Edge.'
                    : 'On the private dev URL (ais-dev), Android Chrome cannot build a standalone WebAPK because Google’s server cannot bypass the dev login gate. To install as a true standalone app: publish via Share in AI Studio and install from the public (ais-pre) URL, or open this link in Samsung Internet / Microsoft Edge on Android.'}
                </div>
                {publicSharedUrl && (
                  <button
                    type="button"
                    onClick={() => void handleCopyPublicUrl()}
                    className="min-h-[38px] w-full rounded-lg bg-amber-400 text-zinc-950 font-bold text-xs flex items-center justify-center gap-2 hover:bg-amber-300 transition-colors"
                  >
                    {copiedPublicUrl ? (
                      <>
                        <Check className="h-4 w-4" />
                        <span>
                          {lang === 'ar'
                            ? 'تم نسخ رابط التثبيت العام!'
                            : lang === 'fr'
                            ? 'Lien public copié !'
                            : 'Public install URL copied!'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        <span>
                          {lang === 'ar'
                            ? 'نسخ رابط المشاركة العام (ais-pre)'
                            : lang === 'fr'
                            ? 'Copier le lien public (ais-pre)'
                            : 'Copy public install URL (ais-pre)'}
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}

            {isIOS ? (
              <ol className="mt-5 space-y-3 text-sm text-zinc-200 leading-relaxed">
                <li className="flex items-start gap-3 rounded-xl bg-white/[0.04] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ff0033] text-xs font-bold text-white tabular-nums">
                    1
                  </span>
                  <span>
                    {lang === 'ar' ? (
                      <>
                        اضغط على أيقونة <strong className="text-white">المشاركة</strong>{' '}
                        (<Share className="inline h-4 w-4 text-sky-400 mx-0.5" />) في
                        شريط سفاري السفلي.
                      </>
                    ) : lang === 'fr' ? (
                      <>
                        Touchez l’icône <strong className="text-white">Partager</strong>{' '}
                        (<Share className="inline h-4 w-4 text-sky-400 mx-0.5" />) en
                        bas de Safari.
                      </>
                    ) : (
                      <>
                        Tap the <strong className="text-white">Share</strong> icon{' '}
                        (<Share className="inline h-4 w-4 text-sky-400 mx-0.5" />) in
                        Safari&apos;s bottom bar.
                      </>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-3 rounded-xl bg-white/[0.04] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ff0033] text-xs font-bold text-white tabular-nums">
                    2
                  </span>
                  <span>
                    {lang === 'ar' ? (
                      <>
                        مرّر للأسفل واختر{' '}
                        <strong className="text-white">
                          إضافة إلى الشاشة الرئيسية (Add to Home Screen)
                        </strong>
                        .
                      </>
                    ) : lang === 'fr' ? (
                      <>
                        Faites défiler et choisissez{' '}
                        <strong className="text-white">
                          Sur l’écran d’accueil (Add to Home Screen)
                        </strong>
                        .
                      </>
                    ) : (
                      <>
                        Scroll down and choose{' '}
                        <strong className="text-white">Add to Home Screen</strong>.
                      </>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-3 rounded-xl bg-white/[0.04] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ff0033] text-xs font-bold text-white tabular-nums">
                    3
                  </span>
                  <span>
                    {lang === 'ar' ? (
                      <>
                        اضغط <strong className="text-white">إضافة</strong> ليظهر نغم
                        على شاشتك الرئيسية كتطبيق مستقل.
                      </>
                    ) : lang === 'fr' ? (
                      <>
                        Appuyez sur <strong className="text-white">Ajouter</strong> pour
                        lancer Nagham comme une app autonome.
                      </>
                    ) : (
                      <>
                        Tap <strong className="text-white">Add</strong> to launch Nagham
                        as a standalone app from your Home Screen.
                      </>
                    )}
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="mt-5 space-y-3 text-sm text-zinc-200 leading-relaxed">
                <li className="flex items-start gap-3 rounded-xl bg-white/[0.04] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ff0033] text-xs font-bold text-white tabular-nums">
                    1
                  </span>
                  <span>
                    {lang === 'ar' ? (
                      <>
                        افتح الرابط مباشرة في متصفح{' '}
                        <strong className="text-white">Chrome</strong> (بعد النشر على{' '}
                        <span dir="ltr">ais-pre</span>) أو في{' '}
                        <strong className="text-white">Edge / Samsung Internet</strong>.
                      </>
                    ) : lang === 'fr' ? (
                      <>
                        Ouvrez le lien directement dans{' '}
                        <strong className="text-white">Chrome</strong> (après publication sur{' '}
                        <span dir="ltr">ais-pre</span>) ou dans{' '}
                        <strong className="text-white">Edge / Samsung Internet</strong>.
                      </>
                    ) : (
                      <>
                        Open the URL directly in{' '}
                        <strong className="text-white">Chrome</strong> (after publishing{' '}
                        <span dir="ltr">ais-pre</span>) or in{' '}
                        <strong className="text-white">Edge / Samsung Internet</strong>.
                      </>
                    )}
                  </span>
                </li>
                <li className="flex items-start gap-3 rounded-xl bg-white/[0.04] p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#ff0033] text-xs font-bold text-white tabular-nums">
                    2
                  </span>
                  <span>
                    {lang === 'ar' ? (
                      <>
                        من قائمة المتصفح (<strong className="text-white">⋮</strong>) اختر{' '}
                        <strong className="text-white">
                          تثبيت التطبيق (Install App)
                        </strong>{' '}
                        لتثبيته كتطبيق مستقل بملء الشاشة.
                      </>
                    ) : lang === 'fr' ? (
                      <>
                        Dans le menu (<strong className="text-white">⋮</strong>),
                        choisissez{' '}
                        <strong className="text-white">
                          Installer l’application
                        </strong>{' '}
                        pour l’installer comme application autonome.
                      </>
                    ) : (
                      <>
                        In the browser menu (<strong className="text-white">⋮</strong>),
                        select <strong className="text-white">Install App</strong> to
                        install it as a standalone app.
                      </>
                    )}
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-white text-zinc-950 font-semibold text-sm hover:bg-zinc-200 transition-colors"
            >
              {t.pwaGotIt}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { t } = useI18n();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-amber-500/95 backdrop-blur-md px-3.5 py-2 text-xs font-semibold text-zinc-950 shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>{t.offlineBanner}</span>
    </div>
  );
};
