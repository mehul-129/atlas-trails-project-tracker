import { useEffect, useState } from 'react';
import { ArrowRight, Compass, ExternalLink, Lock, ShieldCheck } from 'lucide-react';
import {
  resolveRedirectSignIn,
  signInWithGoogle,
  signInWithGoogleRedirect,
} from '../lib/firebase.ts';
import { BrandMark } from './BrandMark.tsx';

function formatAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  const rawMessage = err instanceof Error ? err.message : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Allow popups for this site, use the redirect sign-in option below, or open the app in a new tab.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'The Google sign-in window closed before completing. If your browser or embedded preview is blocking popups/third-party cookies, open the app in a new tab below and sign in there.';
    case 'auth/unauthorized-domain':
      return `This domain (${host}) is not authorized for Firebase sign-in. Open Firebase Console → Authentication → Settings → Authorized domains and add "${host}" (including your Netlify domain if deployed on Netlify).`;
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is not enabled for this Firebase project. Enable the Google provider in Firebase Console → Authentication → Sign-in method.';
    case 'auth/network-request-failed':
      return 'Network request to Google Authentication failed. Check your connection or disable strict tracking/ad blockers and try again.';
    default:
      return rawMessage || 'Google sign-in was cancelled or failed. Please try again.';
  }
}

export function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isEmbedded, setIsEmbedded] = useState(false);
  const [currentUrl, setCurrentUrl] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setIsEmbedded(window.self !== window.top);
      setCurrentUrl(window.location.href);
    }

    resolveRedirectSignIn().catch((err: unknown) => {
      setError(formatAuthError(err));
    });
  }, []);

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      if (code === 'auth/popup-blocked' && typeof window !== 'undefined' && window.self === window.top) {
        try {
          await signInWithGoogleRedirect();
          return;
        } catch (redirectErr: unknown) {
          setError(formatAuthError(redirectErr));
          return;
        }
      }
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleRedirectSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogleRedirect();
    } catch (err: unknown) {
      setError(formatAuthError(err));
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5ECE0] text-[#2A1F1A] flex flex-col justify-between px-4 py-8 md:px-10 md:py-10">
      <div className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <BrandMark size="md" />
        <span className="text-xs font-medium text-[#6C5A4E] flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-[#8E352E]" aria-hidden="true" />
          Protected Operations Workspace
        </span>
      </div>

      <main className="max-w-5xl w-full mx-auto my-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Editorial Column */}
        <section className="lg:col-span-6 bg-[#8E352E] text-[#FFFDF9] rounded-xl p-8 md:p-10 flex flex-col justify-between relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center gap-2 text-xs text-[#F5ECE0]/80 mb-6">
              <Compass className="w-4 h-4 text-[#F5ECE0]" aria-hidden="true" />
              <span>Operations &amp; Expedition Command</span>
            </div>
            <h1 className="font-serif text-3xl md:text-4xl font-semibold leading-tight text-balance text-[#FFFDF9]">
              Every journey, milestone, and margin in clear view.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#F5ECE0]/85 max-w-md">
              Manage Corporate Events, Corporate Gifting, Flights Booking, Hotel Booking, and Online Orders with real-time Firebase cloud persistence.
            </p>
          </div>

          <svg
            aria-hidden="true"
            viewBox="0 0 400 180"
            className="w-full h-32 mt-8 opacity-20 text-[#FFFDF9]"
            fill="none"
          >
            <path
              d="M-20 140 C 60 110, 120 160, 200 110 C 280 60, 340 120, 420 70"
              stroke="currentColor"
              strokeWidth="1.2"
            />
            <path
              d="M-20 110 C 70 80, 140 130, 220 80 C 300 30, 350 90, 420 40"
              stroke="currentColor"
              strokeWidth="1"
              strokeDasharray="4 4"
            />
            <path
              d="M-20 170 C 80 135, 150 175, 240 135 C 310 100, 360 145, 420 110"
              stroke="currentColor"
              strokeWidth="1"
            />
            <circle cx="200" cy="110" r="3.5" fill="currentColor" />
            <circle cx="315" cy="76" r="3.5" fill="currentColor" />
            <circle cx="95" cy="128" r="3.5" fill="currentColor" />
          </svg>

          <div className="relative z-10 pt-6 border-t border-[#FFFDF9]/15 flex items-center justify-between text-xs text-[#F5ECE0]/80">
            <span>Authenticated account sync</span>
            <span>Public sign-up disabled</span>
          </div>
        </section>

        {/* Right Sign-In Card */}
        <section className="lg:col-span-6 bg-[#FFFDF9] border border-[#E4D5C3] rounded-xl p-8 md:p-10 shadow-sm flex flex-col justify-between">
          <div>
            <div className="pb-6 border-b border-[#E4D5C3]/70">
              <h2 className="font-serif text-2xl font-semibold text-[#2A1F1A]">
                Sign In to Atlas Trails
              </h2>
              <p className="text-sm text-[#6C5A4E] mt-1.5">
                Authenticate with your Google account to access your team pipeline and financials.
              </p>
            </div>

            <div className="mt-8 space-y-5">
              <div className="p-4 rounded-lg bg-[#F5ECE0]/60 border border-[#E4D5C3] flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-[#2E6F40] shrink-0 mt-0.5" aria-hidden="true" />
                <div className="text-xs text-[#2A1F1A] leading-relaxed">
                  Your projects, team directory, and Excel imports are stored securely in Cloud Firestore and scoped to your verified Google account across any web host including Netlify.
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="p-3 rounded-lg bg-[#9E2A2B]/10 border border-[#9E2A2B]/30 text-xs font-medium text-[#9E2A2B] leading-relaxed"
                >
                  {error}
                </p>
              )}

              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleSignIn}
                className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-lg bg-[#C45D28] hover:bg-[#AD4F1F] disabled:opacity-60 text-[#FFFDF9] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{loading ? 'Signing in...' : 'Continue with Google'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              <div className="flex flex-col items-center gap-2 pt-1 text-center">
                {isEmbedded && currentUrl ? (
                  <a
                    href={currentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8E352E] hover:text-[#C45D28] underline underline-offset-2"
                  >
                    <span>Popup blocked or blank? Open app in a new tab to sign in</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleRedirectSignIn}
                    className="text-xs font-medium text-[#6C5A4E] hover:text-[#2A1F1A] underline underline-offset-2 cursor-pointer disabled:opacity-50"
                  >
                    Popup not working? Sign in with page redirect instead
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-[#E4D5C3]/70 flex items-center justify-between text-xs text-[#6C5A4E]">
            <span>Verified Google Sign-In</span>
            <span>Firebase Firestore sync</span>
          </div>
        </section>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center sm:text-left text-xs text-[#6C5A4E]">
        Atlas Trails Operations Tracker
      </footer>
    </div>
  );
}
