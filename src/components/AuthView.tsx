import React, { useState } from 'react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { Lock, Globe, Upload, ArrowRight, Check, AlertCircle } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { checkUsernameAvailable, registerUserProfile } from '../services/niqService';
import { NIQ_AVATAR_PRESETS, NIQ_MEDIA_PRESETS, uploadMediaFile } from '../lib/media';
import { NIQ_LIMITS, type UserProfile } from '../types/niq';
import { NiqLogo } from './NiqLogo';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthViewProps {
  firebaseUser: User | null;
  onProfileCreated: (profile: UserProfile) => void;
}

export const AuthView: React.FC<AuthViewProps> = ({ firebaseUser, onProfileCreated }) => {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState('');

  // Onboarding state when signed in with Google but no NIQ profile yet
  const suggestedHandle = (firebaseUser?.displayName || firebaseUser?.email?.split('@')[0] || 'niq.creator')
    .toLowerCase()
    .replace(/[^a-z0-9_.]/g, '')
    .slice(0, 22);

  const [username, setUsername] = useState(suggestedHandle.length >= 3 ? suggestedHandle : `niq_${suggestedHandle}`);
  const [displayName, setDisplayName] = useState(firebaseUser?.displayName || '');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(firebaseUser?.photoURL || NIQ_AVATAR_PRESETS[0]);
  const [isPrivate, setIsPrivate] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');

  const handleGoogleAuth = async () => {
    setError('');
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleUsernameBlur = async (val: string) => {
    const clean = val.trim().toLowerCase();
    if (
      clean.length < NIQ_LIMITS.USERNAME_MIN ||
      clean.length > NIQ_LIMITS.USERNAME_MAX ||
      !NIQ_LIMITS.USERNAME_REGEX.test(clean)
    ) {
      setUsernameStatus('invalid');
      return;
    }
    setUsernameStatus('checking');
    try {
      const ok = await checkUsernameAvailable(clean);
      setUsernameStatus(ok ? 'available' : 'taken');
    } catch {
      setUsernameStatus('idle');
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingAvatar(true);
    try {
      const res = await uploadMediaFile(file);
      if (res.mediaType !== 'image') {
        throw new Error('Please choose an image file for your profile picture.');
      }
      setAvatarUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Avatar upload failed.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    setError('');
    setSubmitting(true);
    try {
      const profile = await registerUserProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        username,
        displayName,
        bio,
        avatarUrl,
        isPrivate,
      });
      onProfileCreated(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create NIQ account.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50 flex flex-col lg:flex-row">
      {/* Editorial Showcase Panel (Desktop) */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden bg-zinc-900 p-12 flex-col justify-between">
        <div className="relative z-10">
          <NiqLogo size="lg" />
          <p className="mt-6 max-w-md text-3xl font-display font-bold tracking-tight text-white text-balance leading-tight">
            Visual stories, vertical reels, and real-time conversations in one calm space.
          </p>
        </div>

        <div className="relative z-10 grid grid-cols-2 gap-4 max-w-lg">
          <div className="aspect-[4/5] rounded-2xl overflow-hidden border border-white/10">
            <img
              src={NIQ_MEDIA_PRESETS[2].url}
              alt="Shibuya dusk street photography"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="aspect-[4/5] rounded-2xl overflow-hidden border border-white/10 translate-y-6">
            <img
              src={NIQ_MEDIA_PRESETS[0].url}
              alt="Golden hour concrete architecture"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <p className="relative z-10 text-xs text-zinc-400">
          NIQ Pulse · Founded &amp; Created by Tanmay Sahu
        </p>
      </div>

      {/* Sign-In / Registration Column */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden flex justify-center">
            <NiqLogo size="lg" />
          </div>

          {!firebaseUser ? (
            <div className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 space-y-6">
              <div className="space-y-2">
                <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
                  Welcome to NIQ Pulse
                </h1>
                <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  Sign in or create your NIQ Pulse account to share photos, 24-hour stories, vertical reels, and message friends in real time.
                </p>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 px-4 py-3 text-sm text-rose-600 dark:text-rose-400">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={signingIn}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 font-medium text-sm flex items-center justify-center gap-3 transition-colors disabled:opacity-60"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                <span>{signingIn ? 'Connecting...' : 'Continue with Google'}</span>
              </button>

              <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400 flex items-center justify-between">
                <span>Photo & Video Feed</span>
                <span aria-hidden="true">·</span>
                <span>24h Stories</span>
                <span aria-hidden="true">·</span>
                <span>Real-time Chat</span>
              </div>

              <div className="pt-1">
                <PWAInstallButton />
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleCompleteRegistration}
              className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 sm:p-8 space-y-5"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight">
                    Create your NIQ profile
                  </h1>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                    Pick a unique handle and customize your public card.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200 whitespace-nowrap"
                >
                  Switch account
                </button>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 px-4 py-3 text-sm text-rose-600 dark:text-rose-400">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {/* Avatar Picker */}
              <div className="flex items-center gap-4">
                <Avatar src={avatarUrl} username={username} size="lg" />
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingAvatar ? 'Uploading...' : 'Upload photo'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarUpload}
                        className="sr-only"
                      />
                    </label>
                    {NIQ_AVATAR_PRESETS.map((preset, idx) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAvatarUrl(preset)}
                        className={`w-8 h-8 rounded-full overflow-hidden border-2 transition-transform ${
                          avatarUrl === preset ? 'border-rose-500 scale-105' : 'border-transparent'
                        }`}
                        title={`Preset avatar ${idx + 1}`}
                      >
                        <img
                          src={preset}
                          alt={`Preset avatar ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 text-sm">@</span>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => {
                      const val = e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, '');
                      setUsername(val);
                      setUsernameStatus('idle');
                    }}
                    onBlur={() => handleUsernameBlur(username)}
                    maxLength={NIQ_LIMITS.USERNAME_MAX}
                    placeholder="your.handle"
                    className="w-full pl-8 pr-10 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                  {usernameStatus === 'available' && (
                    <Check className="w-4 h-4 text-emerald-500 absolute right-3.5 top-1/2 -translate-y-1/2" />
                  )}
                </div>
                {usernameStatus === 'taken' && (
                  <p className="text-xs text-rose-500 mt-1">That username is already taken.</p>
                )}
                {usernameStatus === 'invalid' && (
                  <p className="text-xs text-rose-500 mt-1">3-30 chars: lowercase letters, numbers, _ or .</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Display name
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={NIQ_LIMITS.DISPLAY_NAME_MAX}
                  placeholder="Alex Mercer"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Bio
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={NIQ_LIMITS.BIO_MAX}
                  placeholder="Photographer, sound designer, visual notes..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl border border-zinc-200 dark:border-zinc-800 p-3.5">
                <div className="flex items-center gap-3">
                  {isPrivate ? (
                    <Lock className="w-4 h-4 text-rose-500 shrink-0" />
                  ) : (
                    <Globe className="w-4 h-4 text-zinc-500 shrink-0" />
                  )}
                  <div>
                    <p className="text-sm font-medium">Private account</p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Only approved followers see your posts
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isPrivate}
                  onClick={() => setIsPrivate((p) => !p)}
                  className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
                    isPrivate ? 'bg-rose-600' : 'bg-zinc-300 dark:bg-zinc-700'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                      isPrivate ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting || uploadingAvatar}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <span>{submitting ? 'Setting up profile...' : 'Enter NIQ Pulse'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
            NIQ Pulse · Founder &amp; Maker: <span className="font-semibold text-zinc-700 dark:text-zinc-200">Tanmay Sahu</span>
          </p>
        </div>
      </div>
    </div>
  );
};
