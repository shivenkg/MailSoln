import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  Cpu,
  Eye,
  EyeOff,
  Globe,
  HardDrive,
  Lock,
  LogIn,
  Mail,
  MailCheck,
  Monitor,
  Moon,
  Palette,
  Send,
  ShieldCheck,
  Smartphone,
  Sun,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  AuthStatusResponse,
  DomainWhiteLabelConfig,
  ForgotPasswordResponse,
  LandingPageCompanyConfig,
  SaasBillingCycle,
  SaasLicensePlan,
  Tenant,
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
import { SAAS_PLAN_PRESETS } from '../utils/saasEngine';
import {
  BRAND_LOGO_PRESETS,
  buildBrandLogoSvg,
  extractDomainFromEmail,
  resolveMailboxWhiteLabelByEmail,
} from '../utils/whiteLabelEngine';

interface ProductLandingPageProps {
  authStatus: AuthStatusResponse | null;
  loadingStatus: boolean;
  statusError: string | null;
  signedOutNotice: string | null;
  themeMode: ThemeMode;
  tenants: Tenant[];
  companyConfig: LandingPageCompanyConfig;
  onCycleThemeMode: () => void;
  onRetryStatus: () => void;
  onAuthenticated: (session: AuthSessionResult) => void;
  onOpenDirectSignIn?: () => void;
  onSuggestDomainWhiteLabel?: (domainName: string, config: DomainWhiteLabelConfig) => void;
}

type HeroPreviewSurface = 'workspace' | 'clients' | 'security';

interface AiGatewayPreviewOption {
  id: 'gemini' | 'claude' | 'openai' | 'llama';
  label: string;
  model: string;
  protocol: string;
  latency: string;
  note: string;
}

const AI_GATEWAY_OPTIONS: AiGatewayPreviewOption[] = [
  {
    id: 'gemini',
    label: 'Gemini',
    model: 'gemini-4-neon',
    protocol: '@google/genai SDK',
    latency: '310 ms p50',
    note: 'Default low-latency thread summarization, folder triage, and automatic failover target.',
  },
  {
    id: 'claude',
    label: 'Claude',
    model: 'claude-3-7-sonnet',
    protocol: 'Anthropic /v1/messages',
    latency: '420 ms p50',
    note: 'Long-context legal, contract, and multi-thread executive briefing synthesis.',
  },
  {
    id: 'openai',
    label: 'ChatGPT',
    model: 'gpt-4o',
    protocol: 'OpenAI /v1/chat/completions',
    latency: '380 ms p50',
    note: 'Structured action-item extraction and multilingual customer response drafting.',
  },
  {
    id: 'llama',
    label: 'Llama / Ollama',
    model: 'llama-3.3-70b · Local',
    protocol: 'Self-hosted vLLM / Ollama',
    latency: '190 ms LAN',
    note: 'Air-gapped sovereign inference inside your own VPC with zero external API egress.',
  },
];

interface MailboxSizeTierOption {
  gb: number;
  label: string;
  tierNote: string;
  upliftPerSeatUsd: number;
}

const MAILBOX_SIZE_OPTIONS: MailboxSizeTierOption[] = [
  { gb: 25, label: '25 GB', tierNote: 'Standard SSD', upliftPerSeatUsd: 0 },
  { gb: 50, label: '50 GB', tierNote: 'Enterprise SSD', upliftPerSeatUsd: 1.5 },
  { gb: 100, label: '100 GB', tierNote: 'Encrypted Archive', upliftPerSeatUsd: 3.0 },
  { gb: 250, label: '250 GB', tierNote: 'High-Capacity', upliftPerSeatUsd: 6.0 },
  { gb: 500, label: '500 GB', tierNote: 'Executive WORM', upliftPerSeatUsd: 10.0 },
];

const USER_COUNT_PRESETS = [25, 100, 250, 500, 1000, 2500, 5000];

type PricingCurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'AED' | 'SGD' | 'AUD' | 'CAD' | 'JPY';

interface PricingCurrencyOption {
  code: PricingCurrencyCode;
  symbol: string;
  name: string;
  rateFromUsd: number;
  locale: string;
  unitDecimals: number;
}

const PRICING_CURRENCY_STORAGE_KEY = 'alphanova.pricingCurrency.v1';

const PRICING_CURRENCIES: PricingCurrencyOption[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', rateFromUsd: 1, locale: 'en-US', unitDecimals: 2 },
  { code: 'EUR', symbol: '€', name: 'Euro', rateFromUsd: 0.92, locale: 'en-IE', unitDecimals: 2 },
  { code: 'GBP', symbol: '£', name: 'British Pound', rateFromUsd: 0.79, locale: 'en-GB', unitDecimals: 2 },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', rateFromUsd: 84.5, locale: 'en-IN', unitDecimals: 0 },
  { code: 'AED', symbol: 'AED ', name: 'UAE Dirham', rateFromUsd: 3.67, locale: 'en-AE', unitDecimals: 2 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', rateFromUsd: 1.34, locale: 'en-SG', unitDecimals: 2 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', rateFromUsd: 1.53, locale: 'en-AU', unitDecimals: 2 },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', rateFromUsd: 1.39, locale: 'en-CA', unitDecimals: 2 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', rateFromUsd: 153, locale: 'ja-JP', unitDecimals: 0 },
];

function loadSavedPricingCurrency(): PricingCurrencyCode {
  if (typeof window === 'undefined') return 'USD';
  try {
    const saved = window.localStorage.getItem(PRICING_CURRENCY_STORAGE_KEY);
    if (saved && PRICING_CURRENCIES.some((c) => c.code === saved)) {
      return saved as PricingCurrencyCode;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'USD';
}

export function ProductLandingPage({
  authStatus,
  loadingStatus,
  statusError,
  signedOutNotice,
  themeMode,
  tenants,
  companyConfig,
  onCycleThemeMode,
  onRetryStatus,
  onAuthenticated,
  onOpenDirectSignIn,
  onSuggestDomainWhiteLabel,
}: ProductLandingPageProps) {
  const requiresInitialSetup = Boolean(authStatus?.requiresInitialSetup);
  const directoryAccounts = authStatus?.directoryAccounts ?? [];

  // Interactive Hero Product Preview State
  const [heroSurface, setHeroSurface] = useState<HeroPreviewSurface>('workspace');
  const [previewAiEngine, setPreviewAiEngine] = useState<AiGatewayPreviewOption['id']>('gemini');
  const [heroPhotoFailed, setHeroPhotoFailed] = useState(false);
  const [devicesPhotoFailed, setDevicesPhotoFailed] = useState(false);

  // Interactive SaaS Pricing Calculator State
  const [selectedPlan, setSelectedPlan] = useState<SaasLicensePlan>('Enterprise Business');
  const [userCount, setUserCount] = useState<number>(250);
  const [mailboxSizeGb, setMailboxSizeGb] = useState<number>(50);
  const [billingCycle, setBillingCycle] = useState<SaasBillingCycle>('Annual');
  const [currencyCode, setCurrencyCode] = useState<PricingCurrencyCode>(loadSavedPricingCurrency);
  const [quoteAppliedBanner, setQuoteAppliedBanner] = useState<string | null>(null);

  // Embedded User Login / Registration / Password Recovery State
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
  const [showDemoAccountPicker, setShowDemoAccountPicker] = useState(false);

  // Customer Domain White-Label Live Suggestion Drawer inside Login Card
  const [showWhiteLabelSuggester, setShowWhiteLabelSuggester] = useState(false);
  const [customBrandNameInput, setCustomBrandNameInput] = useState('');
  const [customCompanyNameInput, setCustomCompanyNameInput] = useState('');
  const [customLogoUrlInput, setCustomLogoUrlInput] = useState('');
  const [customSuggestionSavedNotice, setCustomSuggestionSavedNotice] = useState<string | null>(
    null
  );

  // Forgot-password recovery workflow state
  const [recoveryDispatch, setRecoveryDispatch] = useState<ForgotPasswordResponse | null>(null);
  const [recoveryTokenInput, setRecoveryTokenInput] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');
  const [copiedToken, setCopiedToken] = useState(false);

  const loginPanelRef = useRef<HTMLDivElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);

  const activeCurrency = useMemo(
    () => PRICING_CURRENCIES.find((c) => c.code === currencyCode) ?? PRICING_CURRENCIES[0],
    [currencyCode]
  );

  const activeAiPreview = useMemo(
    () => AI_GATEWAY_OPTIONS.find((a) => a.id === previewAiEngine) ?? AI_GATEWAY_OPTIONS[0],
    [previewAiEngine]
  );

  const handleCurrencyChange = (nextCode: PricingCurrencyCode) => {
    setCurrencyCode(nextCode);
    try {
      window.localStorage.setItem(PRICING_CURRENCY_STORAGE_KEY, nextCode);
    } catch {
      // Ignore storage access errors
    }
  };

  const formatUnitPrice = (usdAmount: number, compactZeroDecimals = false): string => {
    const converted = usdAmount * activeCurrency.rateFromUsd;
    const decimals =
      compactZeroDecimals && Number.isInteger(converted) ? 0 : activeCurrency.unitDecimals;
    const formatted = new Intl.NumberFormat(activeCurrency.locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(decimals === 0 ? Math.round(converted) : converted);
    return `${activeCurrency.symbol}${formatted}`;
  };

  const formatTotalPrice = (usdAmount: number): string => {
    const converted = Math.round(usdAmount * activeCurrency.rateFromUsd);
    const formatted = new Intl.NumberFormat(activeCurrency.locale, {
      maximumFractionDigits: 0,
    }).format(converted);
    return `${activeCurrency.symbol}${formatted}`;
  };

  // Resolve live domain-based white-label configuration from the typed email address
  const resolvedDomainContext = useMemo(
    () => resolveMailboxWhiteLabelByEmail(email, tenants),
    [email, tenants]
  );

  const activeDomainWhiteLabel =
    resolvedDomainContext.whiteLabel && resolvedDomainContext.whiteLabel.enabled
      ? resolvedDomainContext.whiteLabel
      : null;

  useEffect(() => {
    if (activeDomainWhiteLabel) {
      setCustomBrandNameInput(activeDomainWhiteLabel.brandName);
      setCustomCompanyNameInput(activeDomainWhiteLabel.companyName);
      setCustomLogoUrlInput(activeDomainWhiteLabel.logoUrl);
    } else {
      const dom = extractDomainFromEmail(email) || 'customer-domain.com';
      setCustomBrandNameInput(`${dom.split('.')[0].toUpperCase()} Mail`);
      setCustomCompanyNameInput(`${dom.split('.')[0].toUpperCase()} Enterprise`);
      setCustomLogoUrlInput(BRAND_LOGO_PRESETS[1].logoUrl);
    }
  }, [
    resolvedDomainContext.domain,
    activeDomainWhiteLabel?.brandName,
    activeDomainWhiteLabel?.companyName,
    activeDomainWhiteLabel?.logoUrl,
  ]);

  useEffect(() => {
    if (directoryAccounts.length > 0 && !email) {
      setEmail(directoryAccounts[0].email);
    }
  }, [directoryAccounts, email]);

  // SaaS Pricing Calculation
  const pricingSummary = useMemo(() => {
    const planPreset = SAAS_PLAN_PRESETS[selectedPlan];
    const baseSeatPrice = planPreset.pricePerSeatUsd;
    const sizeOption =
      MAILBOX_SIZE_OPTIONS.find((o) => o.gb === mailboxSizeGb) ?? MAILBOX_SIZE_OPTIONS[1];
    const storageUplift = sizeOption.upliftPerSeatUsd;

    const rawMonthlyPerUser = baseSeatPrice + storageUplift;
    const discountMultiplier = billingCycle === 'Annual' ? 0.85 : 1.0;
    const effectiveMonthlyPerUser = Number((rawMonthlyPerUser * discountMultiplier).toFixed(2));

    const monthlyTotalUsd = Math.round(effectiveMonthlyPerUser * userCount);
    const annualTotalUsd = Math.round(monthlyTotalUsd * 12);
    const annualUndiscountedUsd = Math.round(rawMonthlyPerUser * userCount * 12);
    const annualSavingsUsd = Math.max(0, annualUndiscountedUsd - annualTotalUsd);

    const totalStoragePoolTb = Number(((userCount * mailboxSizeGb) / 1000).toFixed(2));
    const hyperscalerEquivalentAnnualUsd = Math.round(
      (18 + storageUplift * 1.4) * userCount * 12
    );
    const vsHyperscalerSavingsUsd = Math.max(0, hyperscalerEquivalentAnnualUsd - annualTotalUsd);

    return {
      planPreset,
      baseSeatPrice,
      sizeOption,
      storageUplift,
      rawMonthlyPerUser,
      effectiveMonthlyPerUser,
      monthlyTotalUsd,
      annualTotalUsd,
      annualSavingsUsd,
      totalStoragePoolTb,
      vsHyperscalerSavingsUsd,
    };
  }, [selectedPlan, userCount, mailboxSizeGb, billingCycle]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const focusLoginPanel = (targetMode?: 'login' | 'register') => {
    if (targetMode) {
      handleModeSwitch(targetMode);
    }
    loginPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => emailInputRef.current?.focus(), 320);
  };

  const handleApplyQuoteToAuth = () => {
    setQuoteAppliedBanner(
      `${selectedPlan} · ${userCount.toLocaleString()} users · ${mailboxSizeGb} GB/mailbox (${pricingSummary.totalStoragePoolTb} TB pool) · ${billingCycle} (${formatTotalPrice(pricingSummary.monthlyTotalUsd)}/mo ${activeCurrency.code})`
    );
    focusLoginPanel('register');
  };

  const handleCustomerLogoFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomLogoUrlInput(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyCustomerWhiteLabelSuggestion = () => {
    const domain = extractDomainFromEmail(email) || 'acme-corp.com';
    const trimmedBrand = customBrandNameInput.trim() || `${domain} Mail`;
    const trimmedCompany = customCompanyNameInput.trim() || trimmedBrand;
    const logoUrl =
      customLogoUrlInput.trim() ||
      buildBrandLogoSvg({
        initials: trimmedBrand.slice(0, 2).toUpperCase(),
        bgStart: '#1d4ed8',
        bgEnd: '#0f172a',
        shape: 'hex',
      });

    const nextConfig: DomainWhiteLabelConfig = {
      enabled: true,
      brandName: trimmedBrand,
      companyName: trimmedCompany,
      logoUrl,
      tagline: `${trimmedCompany} White-Labeled Enterprise Workspace (@${domain})`,
      supportEmail: `it-support@${domain}`,
      customerSuggestionNote: `Suggested by customer on login interface for @${domain}`,
      updatedAt: new Date().toISOString(),
      updatedBy: email || 'customer-suggestion',
    };

    onSuggestDomainWhiteLabel?.(domain, nextConfig);
    setCustomSuggestionSavedNotice(
      `Applied "${trimmedBrand}" brand and logo for @${domain}.`
    );
    window.setTimeout(() => setCustomSuggestionSavedNotice(null), 4000);
  };

  const handleModeSwitch = (nextMode: 'login' | 'register' | 'forgot') => {
    setMode(nextMode);
    setErrorMessage(null);
    setSuccessNotice(null);
    if (nextMode !== 'forgot') {
      setRecoveryDispatch(null);
      setRecoveryTokenInput('');
      setNewResetPassword('');
      setConfirmResetPassword('');
    }
  };

  const handleSendRecoveryEmail = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessNotice(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMessage('Enter the valid mailbox email address you want to recover.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await requestPasswordReset(trimmedEmail);
      setRecoveryDispatch(response);
      if (response.simulatedEmail?.resetToken) {
        setRecoveryTokenInput(response.simulatedEmail.resetToken);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to send recovery email.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompletePasswordReset = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessNotice(null);

    const trimmedEmail = email.trim().toLowerCase();
    const trimmedToken = recoveryTokenInput.trim();
    if (!trimmedToken) {
      setErrorMessage('Enter the recovery token from the password reset email.');
      return;
    }
    if (newResetPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters.');
      return;
    }
    if (newResetPassword !== confirmResetPassword) {
      setErrorMessage('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await completePasswordReset({
        email: trimmedEmail,
        token: trimmedToken,
        newPassword: newResetPassword,
      });
      setPassword('');
      setMode('login');
      setRecoveryDispatch(null);
      setRecoveryTokenInput('');
      setNewResetPassword('');
      setConfirmResetPassword('');
      setSuccessNotice(result.message);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Password recovery failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyRecoveryToken = (token: string) => {
    try {
      void navigator.clipboard?.writeText(token);
      setCopiedToken(true);
      window.setTimeout(() => setCopiedToken(false), 1800);
    } catch {
      // Ignore clipboard permission restrictions
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessNotice(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMessage('Enter a valid enterprise email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Password is required.');
      return;
    }

    if (mode === 'login' && requiresInitialSetup) {
      if (password.length < 8) {
        setErrorMessage('Initial workspace password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        const session = await setupInitialWorkspacePassword({
          email: trimmedEmail || directoryAccounts[0]?.email || 'claire.vance@acme-corp.com',
          password,
        });
        onAuthenticated(session);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Initial setup failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register') {
      if (!fullName.trim()) {
        setErrorMessage('Full name is required to provision a mailbox.');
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
          email: trimmedEmail,
          password,
          department: department.trim() || 'General',
        });
        onAuthenticated(session);
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Account registration failed.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    setSubmitting(true);
    try {
      const session = await loginToMailbox({
        email: trimmedEmail,
        password,
      });
      onAuthenticated(session);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  };

  const resolvedBrandName = activeDomainWhiteLabel
    ? activeDomainWhiteLabel.brandName
    : companyConfig.productName;
  const resolvedDomainDisplay = resolvedDomainContext.domain || 'acme-corp.com';

  return (
    <div className="min-h-screen w-full flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-blue-600 selection:text-white">
      {/* Strict 3-Zone Minimal Top Navigation Bar */}
      <header className="sticky top-0 z-40 h-16 shrink-0 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-6 lg:px-10 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('overview');
            }}
            className="inline-flex items-center gap-2.5 font-display text-base font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0"
          >
            {companyConfig.logoUrl ? (
              <img
                src={companyConfig.logoUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-md object-cover border border-slate-200 dark:border-slate-800 shrink-0"
              />
            ) : (
              <span className="w-7 h-7 rounded-md bg-blue-700 text-white inline-flex items-center justify-center shrink-0">
                <Mail className="w-3.5 h-3.5" />
              </span>
            )}
            <span>{companyConfig.productName}</span>
          </a>

          {/* Zone 2: 4 Concise Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-300"
          >
            <a
              href="#overview"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('overview');
              }}
              className="hover:text-slate-950 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#platform"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('platform');
              }}
              className="hover:text-slate-950 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Platform
            </a>
            <a
              href="#saas-pricing"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('saas-pricing');
              }}
              className="hover:text-slate-950 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
            <a
              href="#company-footer"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('company-footer');
              }}
              className="hover:text-slate-950 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Contact
            </a>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => focusLoginPanel('login')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              <span>Sign In</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* SECTION 1: MINIMALIST HERO — PROPOSITION, LIVE WORKSPACE PREVIEW & DOMAIN LOGIN */}
        <section
          id="overview"
          className="max-w-7xl mx-auto px-6 lg:px-10 pt-12 pb-16 lg:pt-16 lg:pb-20 border-b border-slate-200/80 dark:border-slate-800/80"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-stretch">
            {/* LEFT COLUMN (7 cols): Proposition + Innovative Interactive Surface Stage */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-8">
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-blue-700 dark:text-blue-400">
                    Sovereign Enterprise Mail
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Webmail, Windows &amp; Android</span>
                  <span aria-hidden="true">·</span>
                  <span>Multi-Model AI Gateway</span>
                </div>

                <h1
                  className="font-display font-bold tracking-tight text-slate-950 dark:text-white leading-[1.08]"
                  style={{ fontSize: 'clamp(2.25rem, 3.8vw, 3.5rem)', textWrap: 'balance' }}
                >
                  Private enterprise email, engineered for speed and domain ownership.
                </h1>

                <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
                  Run multi-tenant webmail, CalDAV calendar, Windows Outlook Express, and Android
                  native apps on open RFC standards—white-labeled automatically for every customer
                  domain.
                </p>

                <div className="flex flex-wrap items-center gap-5 pt-1">
                  <button
                    type="button"
                    onClick={() => scrollToSection('saas-pricing')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Estimate SaaS Pricing</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('platform')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Explore Architecture &amp; Clients</span>
                  </button>
                </div>
              </div>

              {/* Innovative Interactive Live Product Preview Surface */}
              <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 overflow-hidden">
                {/* Interactive Surface Switcher Bar */}
                <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white/80 dark:bg-slate-950/60">
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900">
                    {(
                      [
                        { id: 'workspace', label: 'Webmail & AI' },
                        { id: 'clients', label: 'Windows & Android' },
                        { id: 'security', label: 'Security & WORM' },
                      ] as Array<{ id: HeroPreviewSurface; label: string }>
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setHeroSurface(tab.id)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          heroSurface === tab.id
                            ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs font-semibold'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                    Live preview · {resolvedBrandName} (@{resolvedDomainDisplay})
                  </div>
                </div>

                {/* Animated Interactive Stage */}
                <div className="p-5 sm:p-6 min-h-[252px] flex flex-col justify-between">
                  <AnimatePresence mode="wait">
                    {heroSurface === 'workspace' && (
                      <motion.div
                        key="surface-workspace"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="space-y-4"
                      >
                        {/* Live Branded Mini-Header reflecting typed @domain */}
                        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200/80 dark:border-slate-800">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {activeDomainWhiteLabel?.logoUrl ? (
                              <img
                                src={activeDomainWhiteLabel.logoUrl}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-6 h-6 rounded object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                            ) : (
                              <span className="w-6 h-6 rounded bg-blue-700 text-white inline-flex items-center justify-center shrink-0">
                                <Mail className="w-3.5 h-3.5" />
                              </span>
                            )}
                            <span className="text-xs font-semibold text-slate-950 dark:text-white truncate">
                              {resolvedBrandName}
                            </span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                              /
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              Q4 Sovereign Infrastructure Cutover
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap shrink-0">
                            <CheckCheck className="w-3.5 h-3.5" />
                            <span>Read (RFC 3798)</span>
                          </span>
                        </div>

                        {/* Interactive Multi-Model AI Digest Bar */}
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                              AI Thread Summary Engine
                            </span>
                            <div className="inline-flex items-center gap-1 p-0.5 rounded-md bg-slate-200/60 dark:bg-slate-800/80">
                              {AI_GATEWAY_OPTIONS.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setPreviewAiEngine(opt.id)}
                                  className={`px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                    previewAiEngine === opt.id
                                      ? 'bg-white dark:bg-slate-950 text-blue-700 dark:text-blue-400 shadow-xs'
                                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                            All 4 regional MX nodes passed TLS 1.3 and 2048-bit DKIM verification.
                            Legal Hold WORM bucket locked for 7 years; zero deferred queue messages.
                          </p>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            <span>
                              {activeAiPreview.model} · {activeAiPreview.protocol}
                            </span>
                            <span>{activeAiPreview.latency} · Gemini failover ready</span>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {heroSurface === 'clients' && (
                      <motion.div
                        key="surface-clients"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="grid grid-cols-1 sm:grid-cols-2 gap-6"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-950 dark:text-white">
                            <Monitor className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                            <span>Windows Outlook Express Edition</span>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            Classic 3-pane desktop ergonomics with IMAP folder tree, quick contacts
                            pane, raw RFC 5322 header inspection, and one-click MSI &amp; Registry
                            profile export.
                          </p>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1">
                            IMAPS 993 · Submission 587 · .REG &amp; autoconfig.xml
                          </div>
                        </div>

                        <div className="space-y-2.5 sm:border-l sm:border-slate-200/80 sm:dark:border-slate-800 sm:pl-6">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-950 dark:text-white">
                            <Smartphone className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                            <span>Android Material 3 Native App</span>
                          </div>
                          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            Jetpack Compose mobile workspace with one-tap AI thread digests, inline
                            reply, CalDAV schedule, CardDAV directory, and Android Enterprise MDM
                            provisioning.
                          </p>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1">
                            Kotlin + Compose · CalDAV · alphanova://provision
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {heroSurface === 'security' && (
                      <motion.div
                        key="surface-security"
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="space-y-4"
                      >
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pb-3 border-b border-slate-200/80 dark:border-slate-800">
                          <div>
                            <div className="text-xs font-mono font-semibold text-slate-950 dark:text-white">
                              TLS 1.3
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              DANE &amp; MTA-STS
                            </div>
                          </div>
                          <div>
                            <div className="text-xs font-mono font-semibold text-slate-950 dark:text-white">
                              PG 16 RLS
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              Row-Level Isolation
                            </div>
                          </div>
                          <div>
                            <div className="text-xs font-mono font-semibold text-slate-950 dark:text-white">
                              4-Tier DLP
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              Outbound Guardrails
                            </div>
                          </div>
                          <div>
                            <div className="text-xs font-mono font-semibold text-slate-950 dark:text-white">
                              7-Year WORM
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              S3 Object Lock
                            </div>
                          </div>
                        </div>

                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          Every envelope passes Rspamd 2048-bit DKIM signing, strict DMARC
                          enforcement, mandatory Document Classification labels, internal message
                          recall auditing, and instant SCIM 2.0 session revocation.
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Clean Unboxed Quantitative Proof Strip (Zero Pill Enclosures) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-2 border-t border-slate-200/80 dark:border-slate-800/80">
                <div>
                  <div className="font-mono text-lg font-bold tabular-nums text-slate-950 dark:text-white">
                    99.97%
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Deliverability SLA
                  </div>
                </div>
                <div>
                  <div className="font-mono text-lg font-bold tabular-nums text-slate-950 dark:text-white">
                    &lt; 120 ms
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    OpenSearch p95
                  </div>
                </div>
                <div>
                  <div className="font-mono text-lg font-bold tabular-nums text-slate-950 dark:text-white">
                    26
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    SaaS Modules
                  </div>
                </div>
                <div>
                  <div className="font-mono text-lg font-bold tabular-nums text-blue-700 dark:text-blue-400">
                    {formatTotalPrice(pricingSummary.monthlyTotalUsd)}/mo
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {userCount.toLocaleString()} seats · {activeCurrency.code}
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN (5 cols): Domain White-Labeled Mailbox Sign-In Panel */}
            <div
              id="workspace-login"
              ref={loginPanelRef}
              className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 flex flex-col justify-between space-y-5"
            >
              <div className="space-y-4">
                {/* Dynamic Domain White-Label Header */}
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3 min-w-0">
                    {activeDomainWhiteLabel?.logoUrl ? (
                      <img
                        src={activeDomainWhiteLabel.logoUrl}
                        alt={activeDomainWhiteLabel.brandName}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : companyConfig.logoUrl ? (
                      <img
                        src={companyConfig.logoUrl}
                        alt={companyConfig.productName}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
                        <Mail className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-blue-700 dark:text-blue-400 truncate">
                        {activeDomainWhiteLabel
                          ? `@${resolvedDomainContext.domain} · Domain Brand`
                          : 'Enterprise Mailbox Access'}
                      </div>
                      <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white truncate mt-0.5">
                        {activeDomainWhiteLabel
                          ? activeDomainWhiteLabel.brandName
                          : `Sign in to ${companyConfig.productName}`}
                      </h2>
                    </div>
                  </div>

                  {mode === 'forgot' ? (
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('login')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowWhiteLabelSuggester((prev) => !prev)}
                      title="Customize white-label logo and mailbox name for your domain"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 hover:border-blue-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Palette className="w-3.5 h-3.5" />
                      <span>Brand</span>
                    </button>
                  )}
                </div>

                {/* Collapsible Customer Domain White-Label Customizer */}
                {showWhiteLabelSuggester && (
                  <div className="p-4 rounded-lg border border-blue-200/80 dark:border-blue-900/70 bg-blue-50/50 dark:bg-blue-950/30 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        White-Label @{extractDomainFromEmail(email) || 'customer-domain.com'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowWhiteLabelSuggester(false)}
                        className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Brand Name
                        </label>
                        <input
                          type="text"
                          value={customBrandNameInput}
                          onChange={(e) => setCustomBrandNameInput(e.target.value)}
                          placeholder="Acme Global Mail"
                          className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Company Name
                        </label>
                        <input
                          type="text"
                          value={customCompanyNameInput}
                          onChange={(e) => setCustomCompanyNameInput(e.target.value)}
                          placeholder="Acme Corporation"
                          className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        Logo URL, Upload, or Preset
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={customLogoUrlInput}
                          onChange={(e) => setCustomLogoUrlInput(e.target.value)}
                          placeholder="https://..."
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                        />
                        <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium cursor-pointer shrink-0 hover:bg-slate-50 dark:hover:bg-slate-800">
                          <Upload className="w-3 h-3" />
                          <span>Upload</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleCustomerLogoFileUpload}
                            className="hidden"
                          />
                        </label>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {BRAND_LOGO_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setCustomLogoUrlInput(preset.logoUrl)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-[10px] hover:border-blue-500 cursor-pointer"
                          >
                            <img src={preset.logoUrl} alt="" className="w-3.5 h-3.5 rounded-xs" />
                            <span>{preset.label.split(' (')[0]}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyCustomerWhiteLabelSuggestion}
                      className="w-full py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      Apply Domain Brand
                    </button>
                  </div>
                )}

                {customSuggestionSavedNotice && (
                  <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{customSuggestionSavedNotice}</span>
                  </div>
                )}

                {/* Mode Tabs + Account Switcher */}
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-5">
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('login')}
                      className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        mode === 'login'
                          ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                          : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {requiresInitialSetup ? 'Initial Setup' : 'Sign In'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('register')}
                      className={`pb-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        mode === 'register'
                          ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                          : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      Create Mailbox
                    </button>
                  </div>

                  {directoryAccounts.length > 0 && mode === 'login' && (
                    <div className="relative pb-1.5">
                      <button
                        type="button"
                        onClick={() => setShowDemoAccountPicker((prev) => !prev)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>Demo Accounts</span>
                        <ChevronDown className="w-3 h-3" />
                      </button>
                      {showDemoAccountPicker && (
                        <div className="absolute right-0 mt-1 w-72 max-h-60 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl p-1.5 z-30 space-y-1">
                          {directoryAccounts.map((acct) => (
                            <button
                              key={acct.email}
                              type="button"
                              onClick={() => {
                                setEmail(acct.email);
                                setErrorMessage(null);
                                setShowDemoAccountPicker(false);
                              }}
                              className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-left hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                  {acct.name}
                                </div>
                                <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                                  {acct.email}
                                </div>
                              </div>
                              <span className="text-[10px] font-mono text-blue-700 dark:text-blue-400 shrink-0">
                                {acct.role}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {quoteAppliedBanner && (
                  <div className="p-3 rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/70 dark:bg-blue-950/40 text-xs text-blue-950 dark:text-blue-200">
                    <div className="font-semibold">Selected Plan</div>
                    <div className="font-mono text-[11px] mt-0.5">{quoteAppliedBanner}</div>
                  </div>
                )}

                {(successNotice || signedOutNotice) && mode === 'login' && (
                  <div
                    role="status"
                    className="flex items-start gap-2 p-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{successNotice ?? signedOutNotice}</span>
                  </div>
                )}

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 p-3 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-800 dark:text-rose-200"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {loadingStatus ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    Connecting to authentication service…
                  </div>
                ) : statusError ? (
                  <div className="p-4 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 space-y-2.5">
                    <div className="text-xs text-rose-800 dark:text-rose-200">{statusError}</div>
                    <button
                      type="button"
                      onClick={onRetryStatus}
                      className="px-3 py-1.5 rounded-md bg-rose-700 hover:bg-rose-800 text-white text-xs font-medium cursor-pointer"
                    >
                      Retry Connection
                    </button>
                  </div>
                ) : mode === 'forgot' ? (
                  <div className="space-y-3.5">
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Send a single-use cryptographic recovery token (valid 15 minutes) to reset
                      your mailbox password.
                    </p>
                    <form onSubmit={handleSendRecoveryEmail} className="space-y-2.5">
                      <label
                        htmlFor="landing-recovery-email"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        Mailbox Email
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="landing-recovery-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            if (recoveryDispatch) setRecoveryDispatch(null);
                          }}
                          placeholder="name@acme-corp.com"
                          className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                        <button
                          type="submit"
                          disabled={submitting}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{recoveryDispatch ? 'Resend' : 'Send Token'}</span>
                        </button>
                      </div>
                    </form>

                    {recoveryDispatch && (
                      <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                        <div className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-400">
                          <MailCheck className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{recoveryDispatch.message}</span>
                        </div>

                        {recoveryDispatch.simulatedEmail && (
                          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400 truncate">
                                {recoveryDispatch.simulatedEmail.resetToken}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopyRecoveryToken(
                                      recoveryDispatch.simulatedEmail!.resetToken
                                    )
                                  }
                                  className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-medium cursor-pointer"
                                >
                                  {copiedToken ? 'Copied' : 'Copy'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRecoveryTokenInput(
                                      recoveryDispatch.simulatedEmail!.resetToken
                                    )
                                  }
                                  className="px-2 py-1 rounded bg-blue-700 text-white text-[11px] font-semibold cursor-pointer"
                                >
                                  Apply
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        <form onSubmit={handleCompletePasswordReset} className="space-y-2.5">
                          <input
                            type="text"
                            required
                            value={recoveryTokenInput}
                            onChange={(e) => setRecoveryTokenInput(e.target.value)}
                            placeholder="Paste recovery token (ANR-...)"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type={showPassword ? 'text' : 'password'}
                              required
                              minLength={8}
                              value={newResetPassword}
                              onChange={(e) => setNewResetPassword(e.target.value)}
                              placeholder="New password (8+)"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                            />
                            <input
                              type={showPassword ? 'text' : 'password'}
                              required
                              minLength={8}
                              value={confirmResetPassword}
                              onChange={(e) => setConfirmResetPassword(e.target.value)}
                              placeholder="Confirm password"
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={submitting}
                            className="w-full py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                          >
                            Verify Token &amp; Reset Password
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {mode === 'register' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label
                            htmlFor="landing-fullname"
                            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                          >
                            Full Name
                          </label>
                          <input
                            id="landing-fullname"
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Jordan Taylor"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="landing-dept"
                            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                          >
                            Department
                          </label>
                          <input
                            id="landing-dept"
                            type="text"
                            value={department}
                            onChange={(e) => setDepartment(e.target.value)}
                            placeholder="Platform Engineering"
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label
                          htmlFor="landing-email"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Work Email
                        </label>
                        {resolvedDomainContext.domain && (
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            @{resolvedDomainContext.domain}
                          </span>
                        )}
                      </div>
                      <input
                        ref={emailInputRef}
                        id="landing-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@acme-corp.com"
                        className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />

                      {/* Subtle Inline Domain Brand Switcher */}
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-[11px]">
                        <span className="text-slate-400 dark:text-slate-500">Preview:</span>
                        {[
                          { label: '@acme-corp.com', sampleEmail: 'claire.vance@acme-corp.com' },
                          { label: '@eu.acme-corp.com', sampleEmail: 'elena.rostova@eu.acme-corp.com' },
                          { label: '@northstarfin.com', sampleEmail: 'm.vancehayes@northstarfin.com' },
                          { label: '@kestrelbio.eu', sampleEmail: 'l.weber@kestrelbio.eu' },
                        ].map((sample) => {
                          const isCurrentDomain =
                            extractDomainFromEmail(email) === sample.label.slice(1);
                          return (
                            <button
                              key={sample.label}
                              type="button"
                              onClick={() => {
                                const matchAcct = directoryAccounts.find(
                                  (a) =>
                                    extractDomainFromEmail(a.email) === sample.label.slice(1)
                                );
                                setEmail(matchAcct ? matchAcct.email : sample.sampleEmail);
                                setErrorMessage(null);
                              }}
                              className={`font-mono transition-colors cursor-pointer ${
                                isCurrentDomain
                                  ? 'text-blue-700 dark:text-blue-400 font-semibold underline underline-offset-2'
                                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                              }`}
                            >
                              {sample.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <label
                          htmlFor="landing-password"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          {mode === 'login' && requiresInitialSetup
                            ? 'Create Workspace Password (8+ chars)'
                            : 'Password'}
                        </label>
                        {mode === 'login' && !requiresInitialSetup && (
                          <button
                            type="button"
                            onClick={() => handleModeSwitch('forgot')}
                            className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <input
                          id="landing-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={mode === 'register' || requiresInitialSetup ? 8 : 1}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder={
                            mode === 'register' || requiresInitialSetup
                              ? 'At least 8 characters'
                              : 'Enter your password'
                          }
                          className="w-full pl-3 pr-9 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>

                    {(mode === 'register' || requiresInitialSetup) && (
                      <div>
                        <label
                          htmlFor="landing-confirm-password"
                          className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                        >
                          Confirm Password
                        </label>
                        <input
                          id="landing-confirm-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      {mode === 'register' ? (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>{submitting ? 'Provisioning…' : 'Create & Launch Mailbox'}</span>
                        </>
                      ) : requiresInitialSetup ? (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          <span>{submitting ? 'Configuring…' : 'Save & Enter Workspace'}</span>
                        </>
                      ) : (
                        <>
                          <LogIn className="w-3.5 h-3.5" />
                          <span>
                            {submitting ? 'Signing in…' : `Sign In to ${resolvedBrandName}`}
                          </span>
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>

              {/* Quiet Utility Footer inside Login Card */}
              <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onCycleThemeMode}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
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
                  {onOpenDirectSignIn && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={onOpenDirectSignIn}
                        className="hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                      >
                        Direct login screen
                      </button>
                    </>
                  )}
                </div>
                <span className="font-mono shrink-0">TLS 1.3 · RBAC</span>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: ASYMMETRIC CAPABILITIES & EDITORIAL PROOF */}
        <section
          id="platform"
          className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24 border-b border-slate-200/80 dark:border-slate-800/80 space-y-12"
        >
          <div className="max-w-2xl space-y-3">
            <div className="text-xs font-mono text-blue-700 dark:text-blue-400">
              01. Platform Architecture &amp; Clients
            </div>
            <h2
              className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white"
              style={{ textWrap: 'balance' }}
            >
              One open-standards mail plane across web, desktop, and mobile.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Eliminate hyperscaler seat taxes while giving IT teams full database isolation and
              giving employees fast, familiar tools on every device.
            </p>
          </div>

          {/* Asymmetric Bento Grid — Row 1 (7 + 5) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Marquee Visual Card (7 cols) */}
            <div className="lg:col-span-7 relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 min-h-[320px] flex flex-col justify-end bg-slate-900">
              {!heroPhotoFailed ? (
                <img
                  src="/assets/landing/hero_sovereign_workspace.jpg"
                  alt="Minimalist executive workspace showcasing sovereign enterprise email environment"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroPhotoFailed(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 flex items-center justify-center">
                  <ShieldCheck className="w-16 h-16 text-white/15" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/88 via-slate-950/35 to-transparent" />
              <div className="relative z-10 p-6 sm:p-8 space-y-2.5 text-white">
                <div className="text-xs font-mono text-blue-300">
                  01. Sovereign Multi-Tenant Core
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight max-w-lg">
                  Postfix, Dovecot, Rspamd, and PostgreSQL 16 Row-Level Security.
                </h3>
                <p className="text-xs sm:text-sm text-slate-200 max-w-lg leading-relaxed">
                  Deploy in your own VPC or bare-metal cluster with per-domain white-labeling,
                  automated DKIM/DMARC enforcement, and zero vendor lock-in.
                </p>
              </div>
            </div>

            {/* Interactive Multi-Model AI Gateway Card (5 cols) */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-blue-700 dark:text-blue-400">
                    02. Multi-Model AI Gateway
                  </span>
                  <Cpu className="w-4 h-4 text-slate-400" />
                </div>
                <h3 className="font-display text-xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Route thread summaries to Gemini, Claude, ChatGPT, or local Llama.
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Keep every API credential strictly server-side with automatic Gemini failover or
                  run air-gapped Ollama inference inside your private network.
                </p>
              </div>

              <div className="space-y-3 pt-4 border-t border-slate-200/80 dark:border-slate-800">
                <div className="grid grid-cols-2 gap-2">
                  {AI_GATEWAY_OPTIONS.map((engine) => {
                    const active = previewAiEngine === engine.id;
                    return (
                      <button
                        key={engine.id}
                        type="button"
                        onClick={() => setPreviewAiEngine(engine.id)}
                        className={`px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-600 bg-white dark:bg-slate-950 text-slate-950 dark:text-white'
                            : 'border-slate-200 dark:border-slate-800 bg-transparent text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="text-xs font-semibold">{engine.label}</div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {engine.latency}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {activeAiPreview.note}
                </p>
              </div>
            </div>
          </div>

          {/* Asymmetric Bento Grid — Row 2 (5 + 7) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Native Windows & Android Clients Visual Card (5 cols) */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col">
              <div className="relative aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                {!devicesPhotoFailed ? (
                  <img
                    src="/assets/landing/native_devices_minimal.jpg"
                    alt="Minimalist overhead view of Windows laptop and Android smartphone on limestone surface"
                    referrerPolicy="no-referrer"
                    onError={() => setDevicesPhotoFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center gap-6 bg-slate-100 dark:bg-slate-800">
                    <Monitor className="w-12 h-12 text-slate-400" />
                    <Smartphone className="w-10 h-10 text-slate-400" />
                  </div>
                )}
              </div>
              <div className="p-6 space-y-2 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="text-xs font-mono text-blue-700 dark:text-blue-400">
                    03. Native Desktop &amp; Mobile
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                    Windows Outlook Express &amp; Android Material 3.
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Ship pre-configured Windows MSI profiles, RFC autoconfig XML, and Kotlin
                    Android builds synced over IMAPS 993, CalDAV, and CardDAV.
                  </p>
                </div>
              </div>
            </div>

            {/* Compliance, Governance & Attributable Customer Proof Card (7 cols) */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col justify-between space-y-8">
              <div className="space-y-3">
                <div className="text-xs font-mono text-blue-700 dark:text-blue-400">
                  04. Governance, DLP &amp; Compliance Proof
                </div>
                <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  Built for regulated enterprises that audit every message hop.
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-2xl">
                  Inspect live SMTP message traces, enforce mandatory 4-tier Document Classification
                  before external dispatch, recall internal messages with immutable audit trails, and
                  govern 26 modules per domain from one console.
                </p>
              </div>

              {/* Clean Horizontal Quantitative Proof Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-5 border-y border-slate-200/80 dark:border-slate-800">
                <div>
                  <div className="font-mono text-xl font-bold tabular-nums text-slate-950 dark:text-white">
                    52%
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Lower 3-year mail TCO
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl font-bold tabular-nums text-slate-950 dark:text-white">
                    &lt; 2 sec
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    SCIM + IMAP revocation
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl font-bold tabular-nums text-slate-950 dark:text-white">
                    7 Years
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    FINRA 4511 WORM Lock
                  </div>
                </div>
              </div>

              {/* Attributable Customer Outcome Statement */}
              <blockquote className="space-y-2">
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  “Migrating 1,400 regulated mailboxes from legacy cloud suites cut our annual
                  licensing spend by 49% while giving our compliance desk 7-year S3 WORM journaling
                  and branded login portals across all four subsidiaries in two weeks.”
                </p>
                <footer className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    David Kim
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span>Chief Information Security Officer, NorthStar Financial</span>
                </footer>
              </blockquote>
            </div>
          </div>
        </section>

        {/* SECTION 3: MINIMALIST SAAS PRICING & CAPACITY CALCULATOR */}
        <section
          id="saas-pricing"
          className="max-w-7xl mx-auto px-6 lg:px-10 py-16 lg:py-24 space-y-10"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="text-xs font-mono text-blue-700 dark:text-blue-400">
                02. Interactive SaaS Pricing Calculator
              </div>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                Transparent per-seat pricing in your local currency.
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Adjust seats, per-mailbox storage quota (25 GB to 500 GB), currency, and billing
                cadence to model your exact run-rate and storage pool.
              </p>
            </div>

            {/* Currency Changer + Monthly / Annual Billing Controls */}
            <div className="flex flex-wrap items-center gap-2.5 self-start">
              <div className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <Globe className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                <label htmlFor="saas-pricing-currency" className="sr-only">
                  Display Currency
                </label>
                <select
                  id="saas-pricing-currency"
                  value={currencyCode}
                  onChange={(e) => handleCurrencyChange(e.target.value as PricingCurrencyCode)}
                  aria-label="Select pricing currency"
                  className="bg-transparent text-xs font-semibold font-mono text-slate-900 dark:text-white focus:outline-none cursor-pointer pr-1"
                >
                  {PRICING_CURRENCIES.map((cur) => (
                    <option
                      key={cur.code}
                      value={cur.code}
                      className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    >
                      {cur.code} ({cur.symbol.trim()}) — {cur.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setBillingCycle('Monthly')}
                  className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    billingCycle === 'Monthly'
                      ? 'bg-white dark:bg-slate-950 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('Annual')}
                  className={`px-3.5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    billingCycle === 'Annual'
                      ? 'bg-blue-700 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Annual · Save 15%
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Left 7 cols: Tactile Configuration Controls */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-8">
              {/* Control 1: SaaS Tier */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-950 dark:text-white">
                    1. Plan Tier
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {SAAS_PLAN_PRESETS[selectedPlan].defaultFeatures.length} of 26 modules included
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(['Growth', 'Enterprise Business', 'Enterprise Sovereign'] as SaasLicensePlan[]).map(
                    (tier) => {
                      const preset = SAAS_PLAN_PRESETS[tier];
                      const active = selectedPlan === tier;
                      return (
                        <button
                          key={tier}
                          type="button"
                          onClick={() => setSelectedPlan(tier)}
                          className={`p-4 rounded-lg border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-blue-600 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/40'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-950 dark:text-white">
                              {tier}
                            </span>
                            <span className="font-mono text-sm font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                              {formatUnitPrice(preset.pricePerSeatUsd, true)}
                              <span className="text-[10px] font-normal text-slate-500">/mo</span>
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                            {preset.defaultFeatures.length} modules · {preset.defaultMaxDomains} domains
                          </div>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Control 2: Licensed Mailbox Seats */}
              <div className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="calc-user-count"
                    className="text-xs font-semibold text-slate-950 dark:text-white flex items-center gap-1.5"
                  >
                    <Users className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    <span>2. Licensed Mailboxes</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="calc-user-count"
                      type="number"
                      min={5}
                      max={25000}
                      value={userCount}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val)) {
                          setUserCount(Math.max(1, Math.min(25000, Math.round(val))));
                        }
                      }}
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-right font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white"
                    />
                    <span className="text-xs text-slate-500 dark:text-slate-400">users</span>
                  </div>
                </div>

                <input
                  type="range"
                  min={10}
                  max={5000}
                  step={10}
                  value={Math.min(5000, userCount)}
                  onChange={(e) => setUserCount(Number(e.target.value))}
                  aria-label="Slide to adjust number of users"
                  className="w-full accent-blue-700 cursor-pointer"
                />

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {USER_COUNT_PRESETS.map((presetCount) => (
                    <button
                      key={presetCount}
                      type="button"
                      onClick={() => setUserCount(presetCount)}
                      className={`px-2.5 py-1 rounded-md text-xs font-mono tabular-nums border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        userCount === presetCount
                          ? 'border-blue-600 bg-blue-600 text-white font-semibold'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      {presetCount.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Control 3: Per-Mailbox Storage Quota */}
              <div className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-950 dark:text-white flex items-center gap-1.5">
                    <HardDrive className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    <span>3. Per-Mailbox Storage Quota</span>
                  </span>
                  <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                    Pool: <strong>{pricingSummary.totalStoragePoolTb} TB</strong>
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {MAILBOX_SIZE_OPTIONS.map((opt) => {
                    const active = mailboxSizeGb === opt.gb;
                    return (
                      <button
                        key={opt.gb}
                        type="button"
                        onClick={() => setMailboxSizeGb(opt.gb)}
                        className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-600 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/40'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="font-mono text-sm font-bold text-slate-950 dark:text-white tabular-nums">
                          {opt.label}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                          {opt.tierNote}
                        </div>
                        <div className="text-[11px] font-mono text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
                          {opt.upliftPerSeatUsd === 0
                            ? 'Included'
                            : `+${formatUnitPrice(opt.upliftPerSeatUsd)}/mo`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right 5 cols: Clean Commercial Summary Ledger */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-5">
                <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div>
                    <div className="text-xs font-mono text-blue-700 dark:text-blue-400">
                      Live Estimate
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white mt-0.5">
                      {selectedPlan}
                    </h3>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                      {formatUnitPrice(pricingSummary.effectiveMonthlyPerUser)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      per user / month ({activeCurrency.code})
                    </div>
                  </div>
                </div>

                <dl className="space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600 dark:text-slate-400">Licensed Seats</dt>
                    <dd className="font-mono font-semibold text-slate-950 dark:text-white tabular-nums">
                      {userCount.toLocaleString()} users
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600 dark:text-slate-400">Storage Quota</dt>
                    <dd className="font-mono font-semibold text-slate-950 dark:text-white tabular-nums">
                      {mailboxSizeGb} GB / user ({pricingSummary.totalStoragePoolTb} TB)
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600 dark:text-slate-400">Billing Cycle</dt>
                    <dd className="font-mono font-semibold text-slate-950 dark:text-white">
                      {billingCycle} {billingCycle === 'Annual' ? '(15% off)' : '(Flexible)'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600 dark:text-slate-400">Currency</dt>
                    <dd className="font-mono font-semibold text-slate-950 dark:text-white tabular-nums">
                      {activeCurrency.code}
                      {activeCurrency.code !== 'USD'
                        ? ` · 1 USD ≈ ${activeCurrency.rateFromUsd} ${activeCurrency.code}`
                        : ' · US Dollar'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600 dark:text-slate-400">Domain White-Labeling</dt>
                    <dd className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      Included
                    </dd>
                  </div>

                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-baseline justify-between gap-2">
                    <dt className="text-sm font-semibold text-slate-900 dark:text-white">
                      Monthly Total
                    </dt>
                    <dd className="text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
                      {formatTotalPrice(pricingSummary.monthlyTotalUsd)}
                      <span className="text-xs font-normal text-slate-500">/mo</span>
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="text-slate-600 dark:text-slate-400">Annual Contract</dt>
                    <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                      {formatTotalPrice(pricingSummary.annualTotalUsd)}/yr
                    </dd>
                  </div>
                </dl>

                {/* Quiet Savings Summary (No Thick Left Accent Bar, Subtle Hairline Only) */}
                <div className="p-4 rounded-lg border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30 space-y-1 text-xs">
                  <div className="font-semibold text-emerald-900 dark:text-emerald-200 tabular-nums">
                    Estimated Annual Savings:{' '}
                    {formatTotalPrice(pricingSummary.vsHyperscalerSavingsUsd)}/yr
                  </div>
                  <p className="text-[11px] text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    Versus typical {formatUnitPrice(18, true)}/user/mo legacy suites with compliance
                    archiving and DLP add-ons.
                    {billingCycle === 'Annual' &&
                      ` Includes ${formatTotalPrice(pricingSummary.annualSavingsUsd)}/yr annual discount.`}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleApplyQuoteToAuth}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Provision Workspace with This Plan</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <div className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                  Instant DNS verification · Custom logo &amp; name per @domain
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET, EDITABLE CORPORATE FOOTER (MANAGED FROM SAAS ADMIN) */}
      <footer
        id="company-footer"
        className="border-t border-slate-200/80 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-950 text-xs text-slate-600 dark:text-slate-400"
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-10 py-14 space-y-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            {/* Column 1: Editable Company Identity */}
            <div className="md:col-span-5 space-y-3.5">
              <div className="flex items-center gap-3">
                {companyConfig.logoUrl ? (
                  <img
                    src={companyConfig.logoUrl}
                    alt={companyConfig.companyName}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover border border-slate-200 dark:border-slate-800 shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4" />
                  </div>
                )}
                <div>
                  <div className="font-display text-sm font-bold text-slate-950 dark:text-white">
                    {companyConfig.companyName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {companyConfig.productName} · {companyConfig.tagline}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
                {companyConfig.description}
              </p>

              <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {companyConfig.registrationText}
              </div>
            </div>

            {/* Column 2: Headquarters & Global Regions */}
            <div className="md:col-span-4 space-y-3">
              <div className="text-xs font-semibold text-slate-950 dark:text-white">
                Headquarters &amp; Regions
              </div>
              <div className="space-y-2 leading-relaxed">
                <div>{companyConfig.headquartersAddress}</div>
                <div className="text-slate-500 dark:text-slate-400">
                  {companyConfig.regionalOffices}
                </div>
              </div>
            </div>

            {/* Column 3: Direct Contact Details */}
            <div className="md:col-span-3 space-y-3">
              <div className="text-xs font-semibold text-slate-950 dark:text-white">
                Contact
              </div>
              <div className="space-y-2 font-mono text-[11px]">
                <div className="truncate">Sales: {companyConfig.salesEmail}</div>
                <div className="truncate">Support: {companyConfig.supportEmail}</div>
                <div>{companyConfig.phone}</div>
                <div className="truncate text-blue-700 dark:text-blue-400">
                  {companyConfig.websiteUrl}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px]">
            <div>{companyConfig.copyrightText}</div>
            <div className="flex flex-wrap items-center gap-5">
              <a
                href="#overview"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('overview');
                }}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Overview
              </a>
              <a
                href="#platform"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('platform');
                }}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Platform
              </a>
              <a
                href="#saas-pricing"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('saas-pricing');
                }}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Pricing
              </a>
              <button
                type="button"
                onClick={() => focusLoginPanel('login')}
                className="font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                Sign In
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
