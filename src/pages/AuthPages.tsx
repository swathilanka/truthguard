import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { resetPassword, signInWithEmail, signInWithGoogle, signUpWithEmail } from '../lib/firebase.ts';
import { Logo } from '../components/Logo.tsx';

function formatAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return 'Invalid email or password. Please try again.';
  }
  if (code.includes('email-already-in-use')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (code.includes('weak-password')) {
    return 'Password should be at least 6 characters long.';
  }
  if (code.includes('popup-closed-by-user')) {
    return 'Google sign-in popup was closed before finishing.';
  }
  if (code.includes('operation-not-allowed')) {
    return 'Email/password sign-in is not yet enabled on this Firebase project. Please use Google Sign-In.';
  }
  return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
}

export const LoginPage: React.FC = () => {
  const { navigate, showToast } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      if (resetMode) {
        await resetPassword(email.trim());
        setMessage('Password reset instructions have been sent if that email is registered.');
      } else {
        await signInWithEmail(email.trim(), password);
        showToast('Signed in successfully.', 'success');
        navigate('/dashboard');
      }
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      showToast('Signed in with Google.', 'success');
      navigate('/dashboard');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[78vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-xl border border-white/[0.1] bg-[#101B2B] p-7 sm:p-8 shadow-2xl">
        <div className="flex justify-center">
          <Logo heightClass="h-6" />
        </div>
        <h1 className="mt-6 text-center text-2xl font-bold text-[#D9DEE7]">
          {resetMode ? 'Reset your password' : 'Sign in to your workspace'}
        </h1>
        <p className="mt-1.5 text-center text-xs text-[#929BAD]">
          {resetMode
            ? 'Enter your email address to receive a password reset link.'
            : 'Access saved reports, News DNA timelines, and verification history.'}
        </p>

        {!resetMode && (
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg border border-white/[0.14] bg-[#0A1220] px-4 py-2.5 text-sm font-medium text-[#D9DEE7] hover:border-[#D9A441]/60 transition-colors cursor-pointer disabled:opacity-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.25-.95 2.3-2 3l3.2 2.5c1.86-1.72 2.93-4.24 2.93-7.24 0-.7-.06-1.37-.18-2.02H12z" />
              <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.43l-3.2-2.5c-.9.6-2.05.97-3.42.97-2.63 0-4.86-1.77-5.65-4.16H3.04v2.6C4.7 19.77 8.08 22 12 22z" />
              <path fill="#4285F4" d="M6.35 13.88A5.9 5.9 0 0 1 6 12c0-.65.12-1.29.35-1.88V7.52H3.04A10 10 0 0 0 2 12c0 1.62.38 3.15 1.04 4.48l3.31-2.6z" />
              <path fill="#FBBC05" d="M12 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.95 2.97 14.7 2 12 2 8.08 2 4.7 4.23 3.04 7.52l3.31 2.6C7.14 7.73 9.37 5.96 12 5.96z" />
            </svg>
            <span>Continue with Google</span>
          </button>
        )}

        {!resetMode && (
          <div className="my-5 flex items-center gap-3 text-[11px] text-[#929BAD]">
            <span className="h-[1px] flex-1 bg-white/[0.08]" />
            <span>or with email</span>
            <span className="h-[1px] flex-1 bg-white/[0.08]" />
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-xs font-medium text-[#D9DEE7]">
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@organization.com"
              className="mt-1.5 w-full rounded-lg border border-white/[0.12] bg-[#050912] px-3.5 py-2.5 text-sm text-[#D9DEE7] placeholder-[#929BAD]/60 focus:border-[#D9A441] focus:outline-none"
            />
          </div>

          {!resetMode && (
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-xs font-medium text-[#D9DEE7]">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetMode(true);
                    setError(null);
                    setMessage(null);
                  }}
                  className="text-xs text-[#F2CB79] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 w-full rounded-lg border border-white/[0.12] bg-[#050912] px-3.5 py-2.5 text-sm text-[#D9DEE7] placeholder-[#929BAD]/60 focus:border-[#D9A441] focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-[#E45D65]/40 bg-[#E45D65]/10 px-3 py-2.5 text-xs text-[#E45D65]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="flex items-start gap-2 rounded-lg border border-[#20C997]/40 bg-[#20C997]/10 px-3 py-2.5 text-xs text-[#20C997]">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#D9A441] px-4 py-2.5 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] disabled:opacity-60 cursor-pointer"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{resetMode ? 'Send Reset Link' : 'Sign In'}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#929BAD]">
          {resetMode ? (
            <button
              type="button"
              onClick={() => setResetMode(false)}
              className="text-[#F2CB79] hover:underline cursor-pointer"
            >
              Back to Sign In
            </button>
          ) : (
            <>
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => navigate('/signup')}
                className="font-medium text-[#F2CB79] hover:underline cursor-pointer"
              >
                Sign Up
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
};

export const SignUpPage: React.FC = () => {
  const { navigate, showToast } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    try {
      await signUpWithEmail(email.trim(), password, name.trim());
      showToast('Account created. Welcome to TRUTHGUARD.', 'success');
      navigate('/dashboard');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      showToast('Signed in with Google.', 'success');
      navigate('/dashboard');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[78vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-xl border border-white/[0.1] bg-[#101B2B] p-7 sm:p-8 shadow-2xl">
        <div className="flex justify-center">
          <Logo heightClass="h-6" />
        </div>
        <h1 className="mt-6 text-center text-2xl font-bold text-[#D9DEE7]">Create your account</h1>
        <p className="mt-1.5 text-center text-xs text-[#929BAD]">
          Save verification reports, trace News DNA timelines, and manage your history.
        </p>

        <button
          type="button"
          disabled={loading}
          onClick={handleGoogle}
          className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg border border-white/[0.14] bg-[#0A1220] px-4 py-2.5 text-sm font-medium text-[#D9DEE7] hover:border-[#D9A441]/60 transition-colors cursor-pointer disabled:opacity-50"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.25-.95 2.3-2 3l3.2 2.5c1.86-1.72 2.93-4.24 2.93-7.24 0-.7-.06-1.37-.18-2.02H12z" />
            <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.43l-3.2-2.5c-.9.6-2.05.97-3.42.97-2.63 0-4.86-1.77-5.65-4.16H3.04v2.6C4.7 19.77 8.08 22 12 22z" />
            <path fill="#4285F4" d="M6.35 13.88A5.9 5.9 0 0 1 6 12c0-.65.12-1.29.35-1.88V7.52H3.04A10 10 0 0 0 2 12c0 1.62.38 3.15 1.04 4.48l3.31-2.6z" />
            <path fill="#FBBC05" d="M12 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.95 2.97 14.7 2 12 2 8.08 2 4.7 4.23 3.04 7.52l3.31 2.6C7.14 7.73 9.37 5.96 12 5.96z" />
          </svg>
          <span>Sign up with Google</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] text-[#929BAD]">
          <span className="h-[1px] flex-1 bg-white/[0.08]" />
          <span>or with email</span>
          <span className="h-[1px] flex-1 bg-white/[0.08]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="signup-name" className="block text-xs font-medium text-[#D9DEE7]">
              Full name
            </label>
            <input
              id="signup-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="mt-1.5 w-full rounded-lg border border-white/[0.12] bg-[#050912] px-3.5 py-2.5 text-sm text-[#D9DEE7] placeholder-[#929BAD]/60 focus:border-[#D9A441] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="signup-email" className="block text-xs font-medium text-[#D9DEE7]">
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@organization.com"
              className="mt-1.5 w-full rounded-lg border border-white/[0.12] bg-[#050912] px-3.5 py-2.5 text-sm text-[#D9DEE7] placeholder-[#929BAD]/60 focus:border-[#D9A441] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="signup-password" className="block text-xs font-medium text-[#D9DEE7]">
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="mt-1.5 w-full rounded-lg border border-white/[0.12] bg-[#050912] px-3.5 py-2.5 text-sm text-[#D9DEE7] placeholder-[#929BAD]/60 focus:border-[#D9A441] focus:outline-none"
            />
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-[#E45D65]/40 bg-[#E45D65]/10 px-3 py-2.5 text-xs text-[#E45D65]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#D9A441] px-4 py-2.5 text-sm font-semibold text-[#050912] hover:bg-[#F2CB79] disabled:opacity-60 cursor-pointer"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>Create Account</span>
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-[#929BAD]">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="font-medium text-[#F2CB79] hover:underline cursor-pointer"
          >
            Sign In
          </button>
        </p>
      </div>
    </div>
  );
};
