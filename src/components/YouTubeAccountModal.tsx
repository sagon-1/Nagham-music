import React from 'react';
import {
  CheckCircle2,
  Globe,
  ListMusic,
  LogOut,
  RefreshCw,
  User as UserIcon,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { AppLanguage, useI18n } from '../i18n/I18nContext';
import { YouTubeChannelProfile } from '../services/youtubeAuth';
import { GoogleSignInButton } from './GoogleSignInButton';

interface YouTubeAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  firebaseUser: User | null;
  hasToken: boolean;
  channel: YouTubeChannelProfile | null;
  noChannelFound: boolean;
  isLoggingIn: boolean;
  isSyncing: boolean;
  authError: string | null;
  likedCount: number;
  playlistsCount: number;
  subscriptionsCount: number;
  onSignIn: () => void;
  onSignOut: () => void;
  onRefresh: () => void;
  onOpenAccountLibrary: () => void;
}

const LANGUAGES: { code: AppLanguage; label: string }[] = [
  { code: 'ar', label: 'العربية' },
  { code: 'fr', label: 'Français' },
  { code: 'en', label: 'English' },
];

export const LanguageSelector: React.FC<{ compact?: boolean }> = ({
  compact = false,
}) => {
  const { lang, setLang } = useI18n();

  if (compact) {
    const nextLang: AppLanguage =
      lang === 'ar' ? 'fr' : lang === 'fr' ? 'en' : 'ar';
    return (
      <button
        type="button"
        onClick={() => setLang(nextLang)}
        aria-label="Language"
        className="min-h-[44px] min-w-[44px] px-2.5 flex items-center justify-center gap-1 rounded-full bg-white/[0.07] text-xs font-bold text-zinc-200 hover:bg-white/[0.14] transition-colors uppercase"
      >
        <Globe className="h-3.5 w-3.5 text-zinc-300" />
        <span>{lang.toUpperCase()}</span>
      </button>
    );
  }

  return (
    <div
      className="grid grid-cols-3 gap-1 rounded-xl bg-white/[0.06] p-1 border border-white/[0.06]"
      role="group"
      aria-label="Language"
    >
      {LANGUAGES.map((item) => {
        const active = lang === item.code;
        return (
          <button
            key={item.code}
            type="button"
            onClick={() => setLang(item.code)}
            className={`min-h-[36px] rounded-lg px-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              active
                ? 'bg-white text-zinc-950'
                : 'text-zinc-300 hover:bg-white/[0.08] hover:text-white'
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
};

export const YouTubeAccountModal: React.FC<YouTubeAccountModalProps> = ({
  isOpen,
  onClose,
  firebaseUser,
  hasToken,
  channel,
  noChannelFound,
  isLoggingIn,
  isSyncing,
  authError,
  likedCount,
  playlistsCount,
  subscriptionsCount,
  onSignIn,
  onSignOut,
  onRefresh,
  onOpenAccountLibrary,
}) => {
  const { t } = useI18n();

  if (!isOpen) return null;

  const avatarSrc = channel?.thumbnailUrl || firebaseUser?.photoURL || undefined;
  const displayName =
    channel?.title || firebaseUser?.displayName || firebaseUser?.email || '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[#121218] border border-white/10 p-5 pb-7 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto no-scrollbar"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto h-1.5 w-10 rounded-full bg-zinc-700 sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white">{t.ytAccountTitle}</h3>
            <p className="text-xs text-zinc-400 mt-0.5">{t.ytAccountSub}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Connected User Profile Card */}
        {firebaseUser && hasToken ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5 rounded-2xl bg-white/[0.05] border border-white/10 p-3.5">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-full object-cover border border-white/15 shrink-0"
                />
              ) : (
                <div className="h-14 w-14 rounded-full bg-[#ff0033]/20 text-[#ff0033] flex items-center justify-center shrink-0">
                  <UserIcon className="h-6 w-6" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="truncate text-base font-bold text-white">
                  {displayName}
                </div>
                {channel?.customUrl ? (
                  <div className="truncate text-xs text-zinc-400" dir="ltr">
                    {channel.customUrl}
                  </div>
                ) : (
                  firebaseUser.email && (
                    <div className="truncate text-xs text-zinc-400" dir="ltr">
                      {firebaseUser.email}
                    </div>
                  )
                )}
                {channel && (
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-zinc-300 tabular-nums">
                    {channel.subscriberCount && (
                      <span>
                        {Number(channel.subscriberCount).toLocaleString()}{' '}
                        {t.ytSubscribersLabel}
                      </span>
                    )}
                    {channel.videoCount && (
                      <>
                        <span>·</span>
                        <span>
                          {Number(channel.videoCount).toLocaleString()}{' '}
                          {t.ytVideosLabel}
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {noChannelFound && (
              <p className="rounded-xl bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-xs text-amber-200">
                {t.ytNoChannelNote}
              </p>
            )}

            {authError && (
              <div className="rounded-xl bg-red-500/15 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-200 leading-relaxed">
                {authError}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] py-2.5 px-2">
                <div className="text-base font-bold text-white tabular-nums">
                  {playlistsCount}
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {t.tabPlaylists(playlistsCount).replace(/\s*\(\d+\)/, '')}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] py-2.5 px-2">
                <div className="text-base font-bold text-white tabular-nums">
                  {likedCount}
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {t.tabLiked(likedCount).replace(/\s*\(\d+\)/, '')}
                </div>
              </div>
              <div className="rounded-xl bg-white/[0.04] border border-white/[0.07] py-2.5 px-2">
                <div className="text-base font-bold text-white tabular-nums">
                  {subscriptionsCount}
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {t.ytSubscriptionsTitle}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  onOpenAccountLibrary();
                  onClose();
                }}
                className="min-h-[44px] w-full rounded-xl bg-[#ff0033] hover:bg-[#e6002e] text-sm font-bold text-white flex items-center justify-center gap-2 transition-colors"
              >
                <ListMusic className="h-4 w-4" />
                <span>{t.ytOpenInLibrary}</span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={isSyncing}
                  className="min-h-[44px] rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`}
                  />
                  <span>{t.ytRefresh}</span>
                </button>

                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[44px] rounded-xl bg-white/[0.06] hover:bg-red-500/20 text-xs font-semibold text-zinc-200 hover:text-red-300 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{t.ytSignOut}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Sign-In / Reconnect View */
          <div className="space-y-4">
            <div className="rounded-2xl bg-white/[0.04] border border-white/10 p-4 space-y-3">
              <div className="text-sm font-bold text-white">
                {t.ytConnectCardTitle}
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {firebaseUser ? t.ytSessionExpiredHint : t.ytConnectCardDesc}
              </p>

              <ul className="space-y-2 pt-1">
                {t.ytAccountFeatures.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-start gap-2 text-xs text-zinc-300"
                  >
                    <CheckCircle2 className="h-4 w-4 text-[#ff0033] shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            {authError && (
              <div className="rounded-xl bg-red-500/15 border border-red-500/30 px-3.5 py-2.5 text-xs text-red-200">
                {authError}
              </div>
            )}

            <div className="flex flex-col items-center gap-2.5">
              <GoogleSignInButton
                onClick={onSignIn}
                loading={isLoggingIn}
                label={
                  firebaseUser
                    ? t.googleReconnectLabel
                    : t.googleSignInLabel
                }
                className="w-full"
              />
              {firebaseUser && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="min-h-[40px] px-4 text-xs text-zinc-400 hover:text-white transition-colors"
                >
                  {t.ytSignOut}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Language Selector */}
        <div className="pt-3 border-t border-white/[0.08] space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
            <Globe className="h-3.5 w-3.5" />
            <span>{t.languageLabel}</span>
          </div>
          <LanguageSelector />
        </div>
      </div>
    </div>
  );
};
