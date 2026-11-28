import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  UserPlus,
} from 'lucide-react';
import { AuthStatusResponse, ThemeMode } from '../types';
import {
  AuthSessionResult,
  loginToMailbox,
  registerMailboxAccount,
  setupInitialWorkspacePassword,
} from '../utils/authClient';
import { Avatar } from './Avatar';

interface MailboxAuthScreenProps {
  authStatus: AuthStatusResponse | null;
  loadingStatus: boolean;
  statusError: string | null;
  signedOutNotice: string | null;
  themeMode: ThemeMode;
  onCycleThemeMode: () => void;
  onRetryStatus: () => void;
  onAuthenticated: (session: AuthSessionResult) => void;
}

export function MailboxAuthScreen({
  authStatus,
  loadingStatus,
  statusError,
  signedOutNotice,
  themeMode,
  onCycleThemeMode,
  onRetryStatus,
  onAuthenticated,
}: MailboxAuthScreenProps) {
  const requiresInitialSetup = Boolean(authStatus?.requiresInitialSetup);
  const directoryAccounts = authStatus?.directoryAccounts ?? [];

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('claire.vance@acme-corp.com');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('Platform Engineering');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (directoryAccounts.length > 0 && !email) {
      setEmail(directoryAccounts[0].email);
    }
  }, [directoryAccounts, email]);

  const handleModeSwitch = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setErrorMessage(null);
    setPassword('');
    setConfirmPassword('');
    if (nextMode === 'register' && directoryAccounts.some((a) => a.email === email)) {
      setEmail('');
    } else if (nextMode === 'login' && !email && directoryAccounts[0]) {
      setEmail(directoryAccounts[0].email);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setErrorMessage('Enter your full name (at least 2 characters).');
        return;
      }
      if (!email.trim()) {
        setErrorMessage('Enter a valid mailbox email address.');
        return;
      }
      if (password.length < 8) {
        setErrorMessage('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }

      setSubmitting(true);
      try {
        const session = await registerMailboxAccount({
          name: fullName.trim(),
          email: email.trim(),
          password,
          department: department.trim() || 'Operations',
        });
        onAuthenticated(session);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to create mailbox account.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (requiresInitialSetup) {
      if (password.length < 8) {
        setErrorMessage('Choose a workspace password of at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const session = await setupInitialWorkspacePassword({
          email: email.trim() || directoryAccounts[0]?.email || 'claire.vance@acme-corp.com',
          password,
        });
        onAuthenticated(session);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to complete initial setup.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      setErrorMessage('Enter your mailbox email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await loginToMailbox({
        email: email.trim(),
        password,
      });
      onAuthenticated(session);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Minimal Top Bar */}
      <header className="h-14 shrink-0 flex items-center justify-between px-5 sm:px-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-md bg-blue-700 text-white flex items-center justify-center shrink-0">
            <Mail className="w-4 h-4" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-slate-950 dark:text-white">
            AlphaNova
          </span>
          <span className="text-slate-300 dark:text-slate-700 select-none" aria-hidden="true">
            /
          </span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Enterprise Mail Gateway
          </span>
        </div>

        <button
          type="button"
          onClick={onCycleThemeMode}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-900 transition-colors cursor-pointer"
          aria-label={`Switch theme mode, currently ${themeMode}`}
        >
          {themeMode === 'light' ? (
            <Sun className="w-3.5 h-3.5" />
          ) : themeMode === 'dark' ? (
            <Moon className="w-3.5 h-3.5" />
          ) : (
            <Monitor className="w-3.5 h-3.5" />
          )}
          <span className="capitalize">{themeMode}</span>
        </button>
      </header>

      {/* Main Centered Auth Grid */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
          {/* Left Context & Provisioned Directory Column */}
          <div className="lg:col-span-5 p-6 sm:p-8 bg-slate-50/90 dark:bg-slate-950/60 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-mono text-blue-700 dark:text-blue-400">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>TLS 1.3 · Signed Session Auth</span>
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Sign in to AlphaNova Mail
                </h1>
                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 mt-2">
                  Access your encrypted enterprise mailbox, calendar, contacts, compliance audit trail, and multi-tenant governance console.
                </p>
              </div>

              {/* Provisioned Directory Quick-Select (fills email only, never passwords) */}
              {directoryAccounts.length > 0 && mode === 'login' && (
                <div className="pt-2 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Provisioned Mailboxes
                  </div>
                  <div className="space-y-1.5">
                    {directoryAccounts.map((acct) => {
                      const selected = email.toLowerCase() === acct.email.toLowerCase();
                      return (
                        <button
                          key={acct.email}
                          type="button"
                          onClick={() => {
                            setEmail(acct.email);
                            setErrorMessage(null);
                          }}
                          className={`w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            selected
                              ? 'border-blue-600 bg-blue-50/80 dark:border-blue-500 dark:bg-blue-950/40'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <Avatar name={acct.name} src={acct.avatar} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {acct.name}
                              </span>
                              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                                {acct.role}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                              {acct.email}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
              <div>Server-verified credentials with per-user salted scrypt hashing.</div>
              <div>Session tokens remain strictly in memory and revoke immediately on sign-out.</div>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-center">
            {loadingStatus ? (
              <div className="py-12 text-center space-y-2">
                <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Connecting to AlphaNova authentication service…
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Verifying workspace security configuration
                </div>
              </div>
            ) : statusError ? (
              <div className="p-4 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 space-y-3">
                <div className="flex items-start gap-2 text-xs text-rose-800 dark:text-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{statusError}</span>
                </div>
                <button
                  type="button"
                  onClick={onRetryStatus}
                  className="px-3 py-1.5 rounded-md bg-rose-700 hover:bg-rose-800 text-white text-xs font-medium cursor-pointer"
                >
                  Retry Connection
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Mode Tabs */}
                <div className="flex items-center gap-6 border-b border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('login')}
                    className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                      mode === 'login'
                        ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                        : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {requiresInitialSetup ? 'Initial Workspace Setup' : 'Mailbox Sign In'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('register')}
                    className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
                      mode === 'register'
                        ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                        : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    Create Mailbox Account
                  </button>
                </div>

                {/* Signed-out Confirmation Banner */}
                {signedOutNotice && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 p-3 rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{signedOutNotice}</span>
                  </div>
                )}

                {/* First-Run Setup Guidance */}
                {mode === 'login' && requiresInitialSetup && (
                  <div className="p-3.5 rounded-md border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 text-xs text-blue-950 dark:text-blue-200 space-y-1">
                    <div className="font-semibold flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      Claim Initial Workspace Password
                    </div>
                    <p className="text-[11px] leading-relaxed opacity-90">
                      Set a password (8+ characters) to lock and sign in to your provisioned enterprise mailboxes. You can also override this anytime via <span className="font-mono">ALPHANOVA_MAILBOX_PASSWORD</span> in Secrets.
                    </p>
                  </div>
                )}

                {/* Error Message */}
                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 p-3 rounded-md border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === 'register' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="auth-fullname"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Full Name
                        </label>
                        <input
                          id="auth-fullname"
                          type="text"
                          required
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Jordan Taylor"
                          className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="auth-dept"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Department
                        </label>
                        <input
                          id="auth-dept"
                          type="text"
                          value={department}
                          onChange={(e) => setDepartment(e.target.value)}
                          placeholder="Platform Engineering"
                          className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Mailbox Email Address
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@acme-corp.com"
                      className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      {mode === 'login' && requiresInitialSetup
                        ? 'Create Workspace Password (min. 8 characters)'
                        : 'Password'}
                    </label>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={mode === 'register' || requiresInitialSetup ? 8 : 1}
                        autoComplete={
                          mode === 'register' || requiresInitialSetup
                            ? 'new-password'
                            : 'current-password'
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          mode === 'register' || requiresInitialSetup
                            ? 'Enter at least 8 characters'
                            : 'Enter your mailbox password'
                        }
                        className="w-full pl-3 pr-10 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  {(mode === 'register' || requiresInitialSetup) && (
                    <div>
                      <label
                        htmlFor="auth-confirm-password"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        Confirm Password
                      </label>
                      <input
                        id="auth-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter password"
                        className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                  >
                    {mode === 'register' ? (
                      <>
                        <UserPlus className="w-4 h-4" />
                        {submitting ? 'Creating Mailbox…' : 'Create Mailbox & Sign In'}
                      </>
                    ) : requiresInitialSetup ? (
                      <>
                        <Lock className="w-4 h-4" />
                        {submitting ? 'Setting Up Workspace…' : 'Save Password & Enter Mailbox'}
                      </>
                    ) : (
                      <>
                        <LogIn className="w-4 h-4" />
                        {submitting ? 'Signing In…' : 'Sign In to Mailbox'}
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
