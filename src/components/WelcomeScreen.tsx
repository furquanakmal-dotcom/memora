import { useState } from 'react';
import { ArrowRight, Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../types';

interface WelcomeScreenProps {
  theme: ThemeMode;
  onToggleTheme: (next: ThemeMode) => void;
  onSignIn: () => Promise<void>;
  signingIn: boolean;
  authError: string | null;
}

const HERO_IMAGE = '/src/assets/images/nova_studio_hero_1795890448928.jpg';

export function WelcomeScreen({
  theme,
  onToggleTheme,
  onSignIn,
  signingIn,
  authError,
}: WelcomeScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF] dark:bg-[#0B0B0D] text-[#1D1D1F] dark:text-[#F5F5F7] transition-colors duration-200">
      {/* 3-Zone Top Bar Contract */}
      <header className="w-full border-b border-black/[0.06] dark:border-white/[0.08]">
        <div className="max-w-[1200px] mx-auto px-6 md:px-10 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-semibold tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap shrink-0"
          >
            nova
          </a>

          <nav
            aria-label="Overview"
            className="hidden md:flex items-center gap-7 text-sm text-[#6E6E73] dark:text-[#98989D]"
          >
            <a
              href="#memory"
              className="hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors whitespace-nowrap shrink-0"
            >
              Memory Vault
            </a>
            <a
              href="#recall"
              className="hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors whitespace-nowrap shrink-0"
            >
              Contextual Recall
            </a>
            <a
              href="#sync"
              className="hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7] transition-colors whitespace-nowrap shrink-0"
            >
              Cloud Sync
            </a>
          </nav>

          <button
            type="button"
            onClick={onSignIn}
            disabled={signingIn}
            className="px-4 py-2 text-sm font-medium rounded-full bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            {signingIn ? 'Signing in...' : 'Sign in'}
          </button>
        </div>
      </header>

      {/* Main Split Hero */}
      <main id="top" className="flex-1 flex flex-col justify-center">
        <section className="max-w-[1200px] w-full mx-auto px-6 md:px-10 py-14 md:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
            {/* Left Copy Column */}
            <div className="lg:col-span-6 flex flex-col justify-between py-2">
              <div>
                <p className="text-xs font-medium tracking-wide text-[#6E6E73] dark:text-[#98989D]">
                  Creative Memory Studio
                </p>

                <h1
                  className="mt-4 font-display font-semibold tracking-[-0.035em] text-[#1D1D1F] dark:text-[#F5F5F7] leading-[1.08]"
                  style={{
                    fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                    textWrap: 'balance',
                  }}
                >
                  An assistant that remembers the way you create.
                </h1>

                <p className="mt-6 text-base leading-[1.65] text-[#6E6E73] dark:text-[#98989D] max-w-lg">
                  Nova keeps your editorial voice, active projects, loose ideas, and past
                  conversations in one quiet, cloud-synced workspace—recalling the exact context
                  you need whenever a new session begins.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={onSignIn}
                    disabled={signingIn}
                    className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-medium rounded-full bg-[#1D1D1F] text-white dark:bg-[#F5F5F7] dark:text-[#1D1D1F] hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap cursor-pointer"
                  >
                    <span>{signingIn ? 'Connecting account...' : 'Continue with Google'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <div
                    role="group"
                    aria-label="Appearance"
                    className="inline-flex items-center p-1 rounded-full bg-[#F5F5F7] dark:bg-[#161618] border border-black/[0.06] dark:border-white/[0.08]"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTheme('light')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                        theme === 'light'
                          ? 'bg-white text-[#1D1D1F] shadow-xs'
                          : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      <span>Light</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleTheme('dark')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                        theme === 'dark'
                          ? 'bg-[#2C2C2E] text-[#F5F5F7]'
                          : 'text-[#6E6E73] dark:text-[#98989D] hover:text-[#1D1D1F] dark:hover:text-[#F5F5F7]'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      <span>Dark</span>
                    </button>
                  </div>
                </div>

                {authError && (
                  <p
                    role="alert"
                    className="mt-4 text-sm text-[#DC2626] dark:text-[#F87171]"
                  >
                    {authError}
                  </p>
                )}
              </div>

              {/* Clean Hairline Feature Strip (Zero Cards-Within-Cards) */}
              <div className="mt-12 pt-8 border-t border-black/[0.07] dark:border-white/[0.09] grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div id="memory">
                  <p className="font-display text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Structured Vault
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#6E6E73] dark:text-[#98989D]">
                    Save preferences, active projects, ideas, and distilled threads in one place.
                  </p>
                </div>
                <div id="recall">
                  <p className="font-display text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Semantic Recall
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#6E6E73] dark:text-[#98989D]">
                    Search by meaning and surface exact memories automatically in every reply.
                  </p>
                </div>
                <div id="sync">
                  <p className="font-display text-sm font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Cloud Sync
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#6E6E73] dark:text-[#98989D]">
                    Private per-account storage synced instantaneously across sessions.
                  </p>
                </div>
              </div>
            </div>

            {/* Right Studio Visual Column */}
            <div className="lg:col-span-6 flex flex-col">
              <div className="relative flex-1 min-h-[340px] lg:min-h-[480px] rounded-3xl overflow-hidden bg-[#F5F5F7] dark:bg-[#141416] border border-black/[0.07] dark:border-white/[0.09]">
                {!imgFailed ? (
                  <img
                    src={HERO_IMAGE}
                    alt="Minimalist silver aluminum desk stand, glass prism, brushed titanium lens, and ceramic cup in natural studio light"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover dark:brightness-90 transition-all duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-10 bg-gradient-to-br from-[#F5F5F7] to-[#E5E5EA] dark:from-[#161618] dark:to-[#0F0F11]">
                    <span className="font-display text-3xl font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                      nova
                    </span>
                    <span className="mt-2 text-xs text-[#6E6E73] dark:text-[#98989D]">
                      White · Silver · Soft Grey
                    </span>
                  </div>
                )}
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-[#86868B] dark:text-[#8E8E93]">
                <span>Private workspace synced with Google</span>
                <span className="font-mono tabular-nums">End-to-end session memory</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/[0.06] dark:border-white/[0.08]">
        <div className="max-w-[1200px] mx-auto px-6 md:px-10 py-5 flex flex-wrap items-center justify-between gap-4 text-xs text-[#86868B] dark:text-[#8E8E93]">
          <span>nova · Built for independent creators</span>
          <span>Sign in with Google to synchronize memories and conversations</span>
        </div>
      </footer>
    </div>
  );
}
