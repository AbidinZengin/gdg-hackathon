import { useState } from 'react';
import { ArrowRight, Sparkles, User } from 'lucide-react';
import { BRAND } from '../config/brand';
import { BrandMark } from './BrandMark';

interface LoginViewProps {
  loading: boolean;
  error: string | null;
  onLogin: (displayName: string) => Promise<void>;
}

export function LoginView({ loading, error, onLogin }: LoginViewProps) {
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    void onLogin(trimmed);
  };

  return (
    <div className="hero-hairline-grid flex min-h-screen w-screen flex-col items-center justify-center bg-[#ECEEF0] px-4 py-10 text-[#111111]">
      {/* Brand header */}
      <div className="mb-7 flex items-center gap-3">
        <BrandMark size={38} />
        <div>
          <div className="text-2xl font-bold tracking-[-0.03em] text-[#111111]">{BRAND.name}</div>
          <div className="text-xs font-medium text-zinc-500">{BRAND.tagline}</div>
        </div>
      </div>

      {/* Main Floating Login Card */}
      <div className="w-full max-w-[420px] rounded-[28px] border border-black/[0.06] bg-white p-7 shadow-[0_12px_40px_rgba(0,0,0,0.06)] sm:p-9">
        <div className="text-center">
          <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-[#A78BFA]/35 bg-[#F5F3FF] px-3 py-1 text-[11px] font-medium text-[#6D28D9]">
            <Sparkles className="h-3.5 w-3.5 text-[#7C3AED]" strokeWidth={1.8} />
            User-Based Workspace
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-[-0.03em] text-[#111111]">
            Sign in to {BRAND.name}
          </h1>
          <p className="mt-1.5 text-sm text-zinc-500">
            Enter your username to open your study workspace — no password required.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-username"
              className="block text-xs font-medium text-zinc-600"
            >
              Username
            </label>
            <div className="relative mt-1.5">
              <User
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                strokeWidth={1.7}
              />
              <input
                id="login-username"
                type="text"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                className="w-full rounded-2xl border border-black/10 bg-[#F7F8FA] py-3 pl-10 pr-4 text-sm text-[#111111] placeholder:text-zinc-400 transition focus:border-[#8B5CF6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#A78BFA]/20"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !name.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#111111] px-5 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>{loading ? 'Connecting...' : 'Sign In'}</span>
            <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => void onLogin('Guest')}
            className="flex w-full items-center justify-center gap-2 rounded-2xl border border-black/12 bg-white px-5 py-3 text-sm font-medium text-[#111111] shadow-xs transition hover:border-[#A78BFA]/60 hover:bg-[#FAF8FF] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Continue as Guest
          </button>
        </form>
      </div>

      <p className="mt-6 text-center text-xs text-zinc-500">
        {BRAND.name} {BRAND.version} · No password required, sign out anytime.
      </p>
    </div>
  );
}
