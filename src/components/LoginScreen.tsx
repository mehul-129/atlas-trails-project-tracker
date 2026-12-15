import { useState } from 'react';
import { ArrowRight, Compass, Lock, ShieldCheck } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase.ts';
import { BrandMark } from './BrandMark.tsx';

export function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleSignIn = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or failed. Please try again.';
      setError(msg);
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
              Manage Corporate Events, Corporate Gifting, Flights Booking, Hotel Booking, and Online Orders in a dedicated PostgreSQL ledger.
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
                  Your projects, team directory, and Excel imports are stored securely in your dedicated Cloud SQL PostgreSQL workspace and scoped to your verified account.
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="p-3 rounded-lg bg-[#9E2A2B]/10 border border-[#9E2A2B]/30 text-xs font-medium text-[#9E2A2B]"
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
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-[#E4D5C3]/70 flex items-center justify-between text-xs text-[#6C5A4E]">
            <span>Verified Google Sign-In</span>
            <span>PostgreSQL persistence</span>
          </div>
        </section>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-center sm:text-left text-xs text-[#6C5A4E]">
        Atlas Trails Operations Tracker
      </footer>
    </div>
  );
}
