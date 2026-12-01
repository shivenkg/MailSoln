import { FormEvent, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  MailCheck,
  Monitor,
  Moon,
  Send,
  ShieldCheck,
  Sun,
  UserPlus,
} from 'lucide-react';
import {
  AuthStatusResponse,
  ForgotPasswordResponse,
  MailboxUserRole,
  ThemeMode,
} from '../types';
import {
  AuthSessionResult,
  completePasswordReset,
  loginToMailbox,
  registerMailboxAccount,
  requestPasswordReset,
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
  onOpenProductLanding?: () => void;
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
  onOpenProductLanding,
}: MailboxAuthScreenProps) {
  const requiresInitialSetup = Boolean(authStatus?.requiresInitialSetup);
  const directoryAccounts = authStatus?.directoryAccounts ?? [];

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('claire.vance@acme-corp.com');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('Platform Engineering');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  // Forgot-password recovery workflow state
  const [recoveryDispatch, setRecoveryDispatch] = useState<ForgotPasswordResponse | null>(null);
  const [recoveryTokenInput, setRecoveryTokenInput] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [roleFilter, setRoleFilter] = useState<'All' | MailboxUserRole>('All');
  const [copiedToken, setCopiedToken] = useState(false);

  const filteredDirectoryAccounts =
    roleFilter === 'All'
      ? directoryAccounts
      : directoryAccounts.filter((acct) => acct.role === roleFilter);

  const roleFilterOptions: Array<'All' | MailboxUserRole> = [
    'All',
    'Super Admin',
    'Tenant Admin',
    'Security Auditor',
    'Member',
  ];

  const getRoleBadgeStyle = (role: MailboxUserRole): string => {
    switch (role) {
      case 'Super Admin':
        return 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/70';
      case 'Tenant Admin':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70';
      case 'Security Auditor':
        return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70';
      case 'Member':
      default:
        return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
    }
  };

  useEffect(() => {
    if (directoryAccounts.length > 0 && !email) {
      setEmail(directoryAccounts[0].email);
    }
  }, [directoryAccounts, email]);

  const handleModeSwitch = (nextMode: 'login' | 'register' | 'forgot') => {
    setMode(nextMode);
    setErrorMessage(null);
    if (nextMode !== 'login') {
      setSuccessNotice(null);
    }
    setPassword('');
    setConfirmPassword('');
    if (nextMode !== 'forgot') {
      setRecoveryDispatch(null);
      setRecoveryTokenInput('');
      setNewResetPassword('');
      setConfirmResetPassword('');
    }
    if (nextMode === 'register' && directoryAccounts.some((a) => a.email === email)) {
      setEmail('');
    } else if ((nextMode === 'login' || nextMode === 'forgot') && !email && directoryAccounts[0]) {
      setEmail(directoryAccounts[0].email);
    }
  };

  const handleSendRecoveryEmail = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessNotice(null);
    if (!email.trim()) {
      setErrorMessage('Enter the mailbox email address you want to recover.');
      return;
    }
    setSubmitting(true);
    try {
      const dispatch = await requestPasswordReset(email.trim());
      setRecoveryDispatch(dispatch);
      setRecoveryTokenInput('');
      setNewResetPassword('');
      setConfirmResetPassword('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to send recovery token email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompletePasswordReset = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!recoveryTokenInput.trim()) {
      setErrorMessage('Paste or apply the one-time recovery token from the recovery email.');
      return;
    }
    if (newResetPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters.');
      return;
    }
    if (newResetPassword !== confirmResetPassword) {
      setErrorMessage('New passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await completePasswordReset({
        email: email.trim(),
        token: recoveryTokenInput.trim(),
        newPassword: newResetPassword,
      });
      setEmail(result.email);
      setRecoveryDispatch(null);
      setRecoveryTokenInput('');
      setNewResetPassword('');
      setConfirmResetPassword('');
      setPassword('');
      setSuccessNotice(result.message);
      setMode('login');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to reset mailbox password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyRecoveryToken = (token: string) => {
    navigator.clipboard?.writeText(token).catch(() => {});
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 1800);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessNotice(null);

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

        <div className="flex items-center gap-2">
          {onOpenProductLanding && (
            <button
              type="button"
              onClick={onOpenProductLanding}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/40 text-xs font-medium text-blue-700 dark:text-blue-300 hover:bg-blue-100/80 dark:hover:bg-blue-900/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Product &amp; Pricing Deck</span>
            </button>
          )}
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
        </div>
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
              {directoryAccounts.length > 0 && (mode === 'login' || mode === 'forgot') && (
                <div className="pt-2 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <span>Provisioned Mailboxes</span>
                    <span className="font-mono tabular-nums">
                      {filteredDirectoryAccounts.length} / {directoryAccounts.length}
                    </span>
                  </div>

                  {/* User Type Filter */}
                  <div className="flex flex-wrap gap-1" role="group" aria-label="Filter mailboxes by user role">
                    {roleFilterOptions.map((roleOption) => {
                      const active = roleFilter === roleOption;
                      const count =
                        roleOption === 'All'
                          ? directoryAccounts.length
                          : directoryAccounts.filter((a) => a.role === roleOption).length;
                      if (roleOption !== 'All' && count === 0) return null;
                      return (
                        <button
                          key={roleOption}
                          type="button"
                          onClick={() => setRoleFilter(roleOption)}
                          className={`px-2 py-1 rounded text-[10px] font-medium border transition-colors cursor-pointer ${
                            active
                              ? 'border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-600'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          {roleOption} ({count})
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                    {filteredDirectoryAccounts.map((acct) => {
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
                              <span
                                className={`text-[10px] font-medium px-1.5 py-0.5 rounded border shrink-0 ${getRoleBadgeStyle(
                                  acct.role
                                )}`}
                              >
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
                <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-6">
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

                  {mode === 'forgot' && (
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('login')}
                      className="pb-2.5 inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back to Sign In
                    </button>
                  )}
                </div>

                {/* Signed-out or Password Reset Confirmation Banner */}
                {(successNotice || signedOutNotice) && mode === 'login' && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 p-3 rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{successNotice ?? signedOutNotice}</span>
                  </div>
                )}

                {/* First-Run Setup or Demo Role Guidance */}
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

                {mode === 'login' && !requiresInitialSetup && !authStatus?.envPasscodeConfigured && (
                  <div className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">Super Admin</span> accounts use a dedicated server-side password override independent of workspace password policies;{' '}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">Tenant Admin</span>,{' '}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">Security Auditor</span>, and{' '}
                    <span className="font-semibold text-slate-900 dark:text-slate-100">Member</span> mailboxes use the workspace default password (salted scrypt per user). Set{' '}
                    <span className="font-mono text-slate-800 dark:text-slate-200">ALPHANOVA_SUPERADMIN_PASSWORD</span> or{' '}
                    <span className="font-mono text-slate-800 dark:text-slate-200">ALPHANOVA_MAILBOX_PASSWORD</span> in Secrets to override for production.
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

                {mode === 'forgot' ? (
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <h2 className="text-sm font-semibold text-slate-950 dark:text-white flex items-center gap-1.5">
                        <KeyRound className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                        Recover Mailbox Password
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        Enter your AlphaNova mailbox address to dispatch a single-use cryptographic recovery token (valid 15 minutes) to your primary recovery email address.
                      </p>
                    </div>

                    {/* Step 1: Request Secure Token Email */}
                    <form onSubmit={handleSendRecoveryEmail} className="space-y-3">
                      <div>
                        <label
                          htmlFor="recovery-email"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Mailbox Email Address
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            id="recovery-email"
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => {
                              setEmail(e.target.value);
                              if (recoveryDispatch) setRecoveryDispatch(null);
                            }}
                            placeholder="name@acme-corp.com"
                            className="flex-1 px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                          <button
                            type="submit"
                            disabled={submitting}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {submitting && !recoveryDispatch
                              ? 'Dispatching…'
                              : recoveryDispatch
                                ? 'Resend Token'
                                : 'Send Recovery Token'}
                          </button>
                        </div>
                      </div>
                    </form>

                    {/* Step 2: Simulated Recovery Email Dispatch & Password Reset Form */}
                    {recoveryDispatch && (
                      <div className="space-y-4 pt-1">
                        <div
                          role="status"
                          className="flex items-start gap-2.5 p-3 rounded-md border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200"
                        >
                          <MailCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          <span>{recoveryDispatch.message}</span>
                        </div>

                        {recoveryDispatch.simulatedEmail && (
                          <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/70 overflow-hidden">
                            <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-100/80 dark:bg-slate-900">
                              <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                                Simulated Recovery Email Inbox Preview
                              </span>
                              <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                                TLS 1.3 · DKIM Pass
                              </span>
                            </div>
                            <div className="p-3.5 space-y-2.5 text-xs">
                              <dl className="grid grid-cols-[56px_1fr] gap-x-2 gap-y-1 text-[11px]">
                                <dt className="text-slate-500 dark:text-slate-400">From</dt>
                                <dd className="font-mono text-slate-800 dark:text-slate-200 truncate">
                                  {recoveryDispatch.simulatedEmail.from}
                                </dd>
                                <dt className="text-slate-500 dark:text-slate-400">To</dt>
                                <dd className="font-mono text-slate-900 dark:text-white truncate">
                                  {recoveryDispatch.simulatedEmail.to}
                                </dd>
                                <dt className="text-slate-500 dark:text-slate-400">Subject</dt>
                                <dd className="font-medium text-slate-900 dark:text-slate-100">
                                  {recoveryDispatch.simulatedEmail.subject}
                                </dd>
                              </dl>

                              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    One-Time Recovery Token (valid {recoveryDispatch.expiresInMinutes} min)
                                  </div>
                                  <div className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-300 mt-0.5 select-all">
                                    {recoveryDispatch.simulatedEmail.resetToken}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopyRecoveryToken(
                                        recoveryDispatch.simulatedEmail!.resetToken
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                                  >
                                    {copiedToken ? (
                                      <>
                                        <Check className="w-3 h-3 text-emerald-600" />
                                        Copied
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" />
                                        Copy
                                      </>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setRecoveryTokenInput(
                                        recoveryDispatch.simulatedEmail!.resetToken
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-700 hover:bg-blue-800 text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    Apply Token
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        <form onSubmit={handleCompletePasswordReset} className="space-y-3 pt-1 border-t border-slate-200 dark:border-slate-800">
                          <div>
                            <label
                              htmlFor="reset-token-input"
                              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                            >
                              Recovery Token
                            </label>
                            <input
                              id="reset-token-input"
                              type="text"
                              required
                              value={recoveryTokenInput}
                              onChange={(e) => setRecoveryTokenInput(e.target.value)}
                              placeholder="ANR-..."
                              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label
                                htmlFor="reset-new-password"
                                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                              >
                                New Password (8+ chars)
                              </label>
                              <div className="relative">
                                <input
                                  id="reset-new-password"
                                  type={showPassword ? 'text' : 'password'}
                                  required
                                  minLength={8}
                                  autoComplete="new-password"
                                  value={newResetPassword}
                                  onChange={(e) => setNewResetPassword(e.target.value)}
                                  placeholder="New password"
                                  className="w-full pl-3 pr-9 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowPassword((prev) => !prev)}
                                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                                >
                                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            </div>

                            <div>
                              <label
                                htmlFor="reset-confirm-password"
                                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                              >
                                Confirm New Password
                              </label>
                              <input
                                id="reset-confirm-password"
                                type={showPassword ? 'text' : 'password'}
                                required
                                minLength={8}
                                autoComplete="new-password"
                                value={confirmResetPassword}
                                onChange={(e) => setConfirmResetPassword(e.target.value)}
                                placeholder="Re-enter password"
                                className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                              />
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={submitting}
                            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            {submitting ? 'Updating Password…' : 'Verify Token & Reset Password'}
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                ) : (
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
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label
                          htmlFor="auth-password"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          {mode === 'login' && requiresInitialSetup
                            ? 'Create Workspace Password (min. 8 characters)'
                            : 'Password'}
                        </label>
                        {mode === 'login' && !requiresInitialSetup && (
                          <button
                            type="button"
                            onClick={() => handleModeSwitch('forgot')}
                            className="text-xs font-medium text-blue-700 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300 hover:underline cursor-pointer"
                          >
                            Forgot Password?
                          </button>
                        )}
                      </div>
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
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
