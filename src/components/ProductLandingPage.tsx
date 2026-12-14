import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Globe,
  HardDrive,
  Lock,
  LogIn,
  Mail,
  MailCheck,
  MapPin,
  Monitor,
  Moon,
  Palette,
  Phone,
  Send,
  ShieldCheck,
  SlidersHorizontal,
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

interface PitchSlide {
  index: string;
  kicker: string;
  title: string;
  headline: string;
  summary: string;
  metrics: Array<{ value: string; label: string }>;
  highlights: string[];
}

const DECK_SLIDES: PitchSlide[] = [
  {
    index: '01',
    kicker: '01 / Executive Architecture Thesis',
    title: 'Cloud-Neutral Sovereign Enterprise Email',
    headline: 'Own your enterprise mail plane without hyperscaler lock-in.',
    summary:
      'Deploy multi-tenant webmail, CalDAV calendar, CardDAV contacts, and domain-based white-labeling on open standards (Postfix, Dovecot, Rspamd, PostgreSQL 16 RLS, OpenSearch, and S3 WORM storage).',
    metrics: [
      { value: '99.97%', label: 'Deliverability SLA' },
      { value: '< 120 ms', label: 'OpenSearch Query p95' },
      { value: '100%', label: 'Domain White-Labeling' },
    ],
    highlights: [
      'Automatic domain-based white-labeling: every @customer-domain.com displays the customer’s logo and brand name.',
      'Strict PostgreSQL 16 Row-Level Security (RLS) and per-tenant KMS encryption keys.',
      'Instant 1-click Super Admin mailbox switchover and delegated domain-scoped Tenant Admin RBAC.',
    ],
  },
  {
    index: '02',
    kicker: '02 / Intelligent Mail & Collaboration Workspace',
    title: 'Unified Mail, Calendar, Contacts, Tasks & AI Triage',
    headline: 'Every daily executive workflow in one low-latency workspace.',
    summary:
      'Designed for high-volume enterprise teams: sub-second thread navigation, Gemini AI thread summarization, smart auto-classification folders, RFC 3798 read receipts, and offline PWA caching.',
    metrics: [
      { value: '26', label: 'Entitled SaaS Modules' },
      { value: '18', label: 'Calibrated Theme Modes' },
      { value: '0 ms', label: 'Offline Service Worker Read' },
    ],
    highlights: [
      'Server-side Gemini AI thread summaries and 1-click AI Quick Categorize with zero client key exposure.',
      'Slide-left hover toolbar ergonomics, rich HTML signatures, scheduled send, and undo-send grace window.',
      'Built-in CalDAV room/equipment booking, Global Address List (GAL), and task reminders.',
    ],
  },
  {
    index: '03',
    kicker: '03 / Zero-Trust Security, DLP & Compliance',
    title: 'End-to-End Transport Security & 7-Year WORM Archiving',
    headline: 'Audit-ready compliance and automated data loss prevention.',
    summary:
      'Enforce mandatory Document Classification labels (Public, Internal, Confidential, Restricted), block external data leaks, verify SPF/DKIM/DMARC/MTA-STS, and journal every envelope to immutable WORM storage.',
    metrics: [
      { value: 'TLS 1.3', label: 'DANE & MTA-STS Enforced' },
      { value: '7-Year', label: 'FINRA 4511 WORM Vault' },
      { value: '4-Tier', label: 'DLP Classification Policy' },
    ],
    highlights: [
      'Hop-by-hop visual SMTP Message Trace and admin Quarantine inspection with 1-click safe release.',
      'Per-user and per-tenant DLP attachment size limits and external recipient blocking.',
      'Automated retention purge engines with Legal Hold immunity and cryptographic audit logs.',
    ],
  },
  {
    index: '04',
    kicker: '04 / Flexible SaaS Commercial & Licensing Engine',
    title: 'Transparent Per-User & Per-GB SaaS Economics',
    headline: 'Scale seats, mailbox quotas, and white-label domains on demand.',
    summary:
      'Mix and match mailbox storage quotas from 25 GB to 500 GB per user, choose flexible Monthly or discounted Annual billing, and white-label every customer domain with their own logo and brand identity.',
    metrics: [
      { value: '52%', label: 'Lower TCO vs. Legacy Suites' },
      { value: '15%', label: 'Annual Billing Discount' },
      { value: '25–500 GB', label: 'Per-Mailbox Quota Tiers' },
    ],
    highlights: [
      'Super Admin can toggle this product landing page off for existing customers at any time.',
      'Landing page footer company details & logo are directly editable from the SaaS Admin Console.',
      'Customers and admins can white-label each mailbox domain with a custom logo and workspace name.',
    ],
  },
];

interface MailboxSizeTierOption {
  gb: number;
  label: string;
  tierNote: string;
  upliftPerSeatUsd: number;
}

const MAILBOX_SIZE_OPTIONS: MailboxSizeTierOption[] = [
  { gb: 25, label: '25 GB / user', tierNote: 'Standard SSD', upliftPerSeatUsd: 0 },
  { gb: 50, label: '50 GB / user', tierNote: 'Enterprise SSD', upliftPerSeatUsd: 1.5 },
  { gb: 100, label: '100 GB / user', tierNote: 'Sovereign Encrypted', upliftPerSeatUsd: 3.0 },
  { gb: 250, label: '250 GB / user', tierNote: 'High-Capacity + Archive', upliftPerSeatUsd: 6.0 },
  { gb: 500, label: '500 GB / user', tierNote: 'Executive Unlimited WORM', upliftPerSeatUsd: 10.0 },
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

  // Interactive Sales & Marketing Deck Slide State
  const [activeSlideIdx, setActiveSlideIdx] = useState<number>(0);
  const [autoPlayDeck, setAutoPlayDeck] = useState<boolean>(true);

  // Interactive SaaS Pricing Calculator State
  const [selectedPlan, setSelectedPlan] = useState<SaasLicensePlan>('Enterprise Business');
  const [userCount, setUserCount] = useState<number>(250);
  const [mailboxSizeGb, setMailboxSizeGb] = useState<number>(50);
  const [billingCycle, setBillingCycle] = useState<SaasBillingCycle>('Annual');
  const [currencyCode, setCurrencyCode] = useState<PricingCurrencyCode>(loadSavedPricingCurrency);
  const [quoteAppliedBanner, setQuoteAppliedBanner] = useState<string | null>(null);

  const activeCurrency = useMemo(
    () => PRICING_CURRENCIES.find((c) => c.code === currencyCode) ?? PRICING_CURRENCIES[0],
    [currencyCode]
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

  // Deck auto-advance timer (pauses when user interacts)
  useEffect(() => {
    if (!autoPlayDeck) return;
    const timer = window.setInterval(() => {
      setActiveSlideIdx((prev) => (prev + 1) % DECK_SLIDES.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [autoPlayDeck]);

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
  };

  const handleApplyQuoteToAuth = () => {
    setQuoteAppliedBanner(
      `${selectedPlan} · ${userCount.toLocaleString()} users · ${mailboxSizeGb} GB/mailbox (${pricingSummary.totalStoragePoolTb} TB pool) · ${billingCycle} Billing (${formatTotalPrice(pricingSummary.monthlyTotalUsd)}/mo ${activeCurrency.code})`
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
      `Applied white-label brand "${trimmedBrand}" with custom logo for @${domain}.`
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

  const activeSlide = DECK_SLIDES[activeSlideIdx];

  return (
    <div className="min-h-screen w-full flex flex-col bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-blue-600 selection:text-white">
      {/* 3-Zone Minimal Sticky Navigation Bar with Editable SaaS Company Logo & Name */}
      <header className="sticky top-0 z-40 h-16 shrink-0 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md px-6 lg:px-12 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Identity (from SaaS Admin Company Config) */}
        <div className="flex items-center gap-3 min-w-0">
          {companyConfig.logoUrl ? (
            <img
              src={companyConfig.logoUrl}
              alt={companyConfig.companyName}
              className="w-8 h-8 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
              <Mail className="w-4 h-4" />
            </div>
          )}
          <div className="flex items-baseline gap-2 truncate">
            <span className="font-display text-base font-bold tracking-tight text-slate-950 dark:text-white truncate">
              {companyConfig.productName}
            </span>
            <span className="hidden sm:inline text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
              by {companyConfig.companyName}
            </span>
          </div>
        </div>

        {/* Zone 2: Minimal Section Anchors */}
        <nav aria-label="Product deck sections" className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-600 dark:text-slate-300">
          <a
            href="#deck-overview"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('deck-overview');
            }}
            className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Sales &amp; Product Deck
          </a>
          <a
            href="#saas-pricing"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('saas-pricing');
            }}
            className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            SaaS Pricing Calculator
          </a>
          <a
            href="#company-footer"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('company-footer');
            }}
            className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Company &amp; Contact
          </a>
        </nav>

        {/* Zone 3: Theme & Direct Sign-In Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onCycleThemeMode}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={`Switch theme mode, currently ${themeMode}`}
          >
            {themeMode === 'light' ? (
              <Sun className="w-3.5 h-3.5" />
            ) : themeMode === 'dark' ? (
              <Moon className="w-3.5 h-3.5" />
            ) : (
              <Monitor className="w-3.5 h-3.5" />
            )}
            <span className="capitalize hidden sm:inline">{themeMode}</span>
          </button>

          {onOpenDirectSignIn && (
            <button
              type="button"
              onClick={onOpenDirectSignIn}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-700 hover:text-slate-950 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Direct Login View</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => focusLoginPanel('login')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Mailbox Sign In</span>
          </button>
        </div>
      </header>

      <main className="flex-1">
        {/* SECTION 1: HERO PITCH DECK & DOMAIN WHITE-LABELED USER LOGIN INTERFACE */}
        <section className="max-w-7xl mx-auto px-6 lg:px-12 pt-10 pb-14 border-b border-slate-200 dark:border-slate-800">
          {/* Interactive Deck Slide Progress Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-slate-200/70 dark:border-slate-800/70">
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
              {DECK_SLIDES.map((slide, idx) => {
                const isActive = idx === activeSlideIdx;
                return (
                  <button
                    key={slide.index}
                    type="button"
                    onClick={() => {
                      setActiveSlideIdx(idx);
                      setAutoPlayDeck(false);
                    }}
                    className={`group flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 font-semibold'
                        : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900'
                    }`}
                  >
                    <span className="font-mono text-[11px] opacity-75">{slide.index}</span>
                    <span>{slide.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAutoPlayDeck((prev) => !prev)}
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {autoPlayDeck ? 'Auto-Slide: ON' : 'Auto-Slide: PAUSED'}
              </button>
            </div>
          </div>

          {/* 2-Column Split: Left Interactive Sales & Marketing Deck | Right Domain White-Labeled Login Interface */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            {/* LEFT COLUMN (7 cols): Interactive Sales & Marketing Pitch Deck */}
            <div id="deck-overview" className="lg:col-span-7 flex flex-col justify-between space-y-7">
              <div className="space-y-4">
                <div className="text-xs font-mono text-blue-700 dark:text-blue-400">
                  Interactive Sales &amp; Marketing Deck · Slide {activeSlide.index} of 04
                </div>

                <h1
                  className="font-display font-bold tracking-tight text-slate-950 dark:text-white leading-[1.12]"
                  style={{ fontSize: 'clamp(2.1rem, 3.4vw, 3.25rem)', textWrap: 'balance' }}
                >
                  {activeSlide.headline}
                </h1>

                <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
                  {activeSlide.summary}
                </p>
              </div>

              {/* Interactive Slide Deck Card */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-6 sm:p-7 space-y-6 transition-all duration-200">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 dark:border-slate-800 pb-4">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {activeSlide.kicker}
                    </div>
                    <h2 className="text-base font-semibold text-slate-950 dark:text-white mt-0.5">
                      {activeSlide.title}
                    </h2>
                  </div>

                  {/* Slide Selector Controls */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPlayDeck(false);
                        setActiveSlideIdx(
                          (prev) => (prev - 1 + DECK_SLIDES.length) % DECK_SLIDES.length
                        );
                      }}
                      aria-label="Previous deck slide"
                      className="p-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    {DECK_SLIDES.map((s, idx) => (
                      <button
                        key={s.index}
                        type="button"
                        onClick={() => {
                          setAutoPlayDeck(false);
                          setActiveSlideIdx(idx);
                        }}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          activeSlideIdx === idx
                            ? 'bg-blue-700 text-white'
                            : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                        }`}
                      >
                        {s.index}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPlayDeck(false);
                        setActiveSlideIdx((prev) => (prev + 1) % DECK_SLIDES.length);
                      }}
                      aria-label="Next deck slide"
                      className="p-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Slide Quantitative Metrics Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {activeSlide.metrics.map((m) => (
                    <div
                      key={m.label}
                      className="p-4 rounded-lg bg-white dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800"
                    >
                      <div className="text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
                        {m.value}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {m.label}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Slide Executive Takeaways */}
                <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                  {activeSlide.highlights.map((item, i) => (
                    <li key={i} className="flex items-start gap-2.5 leading-relaxed">
                      <Check className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                {/* Slide Action Footer */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200/80 dark:border-slate-800">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Live SaaS Estimate:{' '}
                    <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                      {userCount.toLocaleString()} users · {mailboxSizeGb} GB ·{' '}
                      {formatTotalPrice(pricingSummary.monthlyTotalUsd)}/mo ({activeCurrency.code} · {billingCycle})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => scrollToSection('saas-pricing')}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Configure Users, Mailbox Size &amp; Billing</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN (5 cols): Domain White-Labeled User Login Interface */}
            <div
              id="workspace-login"
              ref={loginPanelRef}
              className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-7 flex flex-col justify-between space-y-5 shadow-xs"
            >
              <div className="space-y-4">
                {/* Dynamic Domain White-Label Header inside Login Box */}
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3 min-w-0">
                    {activeDomainWhiteLabel?.logoUrl ? (
                      <img
                        src={activeDomainWhiteLabel.logoUrl}
                        alt={activeDomainWhiteLabel.brandName}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : companyConfig.logoUrl ? (
                      <img
                        src={companyConfig.logoUrl}
                        alt={companyConfig.productName}
                        className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
                        <Mail className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono text-blue-700 dark:text-blue-400 truncate">
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          {activeDomainWhiteLabel
                            ? `@${resolvedDomainContext.domain} · White-Labeled Mailbox`
                            : 'TLS 1.3 · Enterprise Mailbox Login'}
                        </span>
                      </div>
                      <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white truncate mt-0.5">
                        {activeDomainWhiteLabel
                          ? activeDomainWhiteLabel.brandName
                          : `Sign In to ${companyConfig.productName}`}
                      </h2>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {activeDomainWhiteLabel
                          ? activeDomainWhiteLabel.companyName
                          : companyConfig.companyName}
                      </div>
                    </div>
                  </div>

                  {mode === 'forgot' ? (
                    <button
                      type="button"
                      onClick={() => handleModeSwitch('login')}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setShowWhiteLabelSuggester((prev) => !prev)}
                      title="Customize or suggest white-label logo and mailbox name for your domain"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 hover:border-blue-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Palette className="w-3 h-3" />
                      <span>White-Label</span>
                    </button>
                  )}
                </div>

                {/* Collapsible Customer Domain White-Label Customizer / Suggestion Box */}
                {showWhiteLabelSuggester && (
                  <div className="p-3.5 rounded-lg border border-blue-200 dark:border-blue-900/70 bg-blue-50/50 dark:bg-blue-950/30 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        Domain White-Label Branding (@
                        {extractDomainFromEmail(email) || 'customer-domain.com'})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowWhiteLabelSuggester(false)}
                        className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                      White-label the mailbox based on the email domain with your customer-suggested logo and brand name:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Mailbox Brand Name
                        </label>
                        <input
                          type="text"
                          value={customBrandNameInput}
                          onChange={(e) => setCustomBrandNameInput(e.target.value)}
                          placeholder="e.g. Acme Global Mail"
                          className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Customer Company Name
                        </label>
                        <input
                          type="text"
                          value={customCompanyNameInput}
                          onChange={(e) => setCustomCompanyNameInput(e.target.value)}
                          placeholder="e.g. Acme Corporation"
                          className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300">
                        Customer Logo (Upload Image, Paste URL, or Choose Crest)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={customLogoUrlInput}
                          onChange={(e) => setCustomLogoUrlInput(e.target.value)}
                          placeholder="https://... or data:image/svg+xml..."
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                        />
                        <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium cursor-pointer shrink-0 hover:bg-slate-50">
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
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-[10px] hover:border-blue-500 cursor-pointer"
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
                      className="w-full py-1.5 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
                    >
                      Apply White-Label Brand for @{extractDomainFromEmail(email) || 'acme-corp.com'}
                    </button>
                  </div>
                )}

                {customSuggestionSavedNotice && (
                  <div className="p-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{customSuggestionSavedNotice}</span>
                  </div>
                )}

                {/* Mode Tabs */}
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

                  {/* Minimal Demo Directory Quick-Fill Dropdown Trigger */}
                  {directoryAccounts.length > 0 && mode === 'login' && (
                    <div className="relative pb-1.5">
                      <button
                        type="button"
                        onClick={() => setShowDemoAccountPicker((prev) => !prev)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <span>Switch Domain / User</span>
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
                    <div className="font-semibold">Selected SaaS Plan Configuration</div>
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
                      Dispatch a single-use cryptographic recovery token (valid 15 minutes) to reset your mailbox password.
                    </p>
                    <form onSubmit={handleSendRecoveryEmail} className="space-y-2.5">
                      <label
                        htmlFor="landing-recovery-email"
                        className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        Mailbox Email Address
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
                          className="flex-1 min-w-0 px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                        />
                        <button
                          type="submit"
                          disabled={submitting}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {recoveryDispatch ? 'Resend' : 'Send Token'}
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
                              <span className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                                {recoveryDispatch.simulatedEmail.resetToken}
                              </span>
                              <div className="flex items-center gap-1.5">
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
                                  Apply Token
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
                            className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type={showPassword ? 'text' : 'password'}
                              required
                              minLength={8}
                              value={newResetPassword}
                              onChange={(e) => setNewResetPassword(e.target.value)}
                              placeholder="New password (8+)"
                              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                            />
                            <input
                              type={showPassword ? 'text' : 'password'}
                              required
                              minLength={8}
                              value={confirmResetPassword}
                              onChange={(e) => setConfirmResetPassword(e.target.value)}
                              placeholder="Confirm password"
                              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={submitting}
                            className="w-full py-2 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer"
                          >
                            Verify Token &amp; Reset Password
                          </button>
                        </form>
                      </div>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-3.5">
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
                            className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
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
                            className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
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
                          Mailbox Email Address
                        </label>
                        {resolvedDomainContext.domain && (
                          <span className="text-[10px] font-mono text-blue-700 dark:text-blue-400">
                            Domain: @{resolvedDomainContext.domain}
                          </span>
                        )}
                      </div>
                      <input
                        id="landing-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@acme-corp.com"
                        className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                    </div>

                    {/* Quick Domain White-Label Switcher Pills (Acme / Acme EU / Northstar / Kestrel) */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">
                        Preview domain white-label:
                      </span>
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
                            className={`px-2 py-0.5 rounded text-[10px] font-mono border transition-colors cursor-pointer ${
                              isCurrentDomain
                                ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-300 font-semibold'
                                : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:border-slate-300'
                            }`}
                          >
                            {sample.label}
                          </button>
                        );
                      })}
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
                            Forgot Password?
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
                              : 'Enter your mailbox password'
                          }
                          className="w-full pl-3 pr-9 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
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
                          className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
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
                          {submitting ? 'Provisioning Mailbox…' : 'Create & Launch Mailbox'}
                        </>
                      ) : requiresInitialSetup ? (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          {submitting ? 'Configuring…' : 'Save Password & Enter Workspace'}
                        </>
                      ) : (
                        <>
                          <LogIn className="w-3.5 h-3.5" />
                          {submitting
                            ? 'Authenticating…'
                            : `Sign In to ${
                                activeDomainWhiteLabel
                                  ? activeDomainWhiteLabel.brandName
                                  : companyConfig.productName
                              }`}
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
                <span>
                  {activeDomainWhiteLabel
                    ? `White-labeled for ${activeDomainWhiteLabel.companyName}`
                    : 'Domain-based mailbox white-labeling enabled'}
                </span>
                <span className="font-mono shrink-0">Scrypt · RBAC</span>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: INTERACTIVE SAAS PRICING & FLEXIBLE CAPACITY CALCULATOR */}
        <section
          id="saas-pricing"
          className="max-w-7xl mx-auto px-6 lg:px-12 py-14 lg:py-16 space-y-8"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="text-xs font-mono text-blue-700 dark:text-blue-400">
                02. Interactive SaaS Pricing &amp; Capacity Calculator
              </div>
              <h2
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-950 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                Flexible per-seat SaaS pricing tailored to your user count, mailbox size, and billing model.
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Adjust the number of users, per-user mailbox quota (25 GB to 500 GB), and Monthly vs. Annual billing cycle to calculate your exact run-rate and storage pool in real time.
              </p>
            </div>

            {/* Currency Changer + Monthly / Annual Billing Controls */}
            <div className="flex flex-wrap items-center gap-2.5 self-start">
              {/* Currency Selector */}
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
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

              {/* Monthly / Annual Billing Segmented Toggle */}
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
                  Monthly Billing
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
                  Annual Billing · Save 15%
                </button>
              </div>
            </div>
          </div>

          {/* Calculator Controls + Live SaaS Commercial Summary Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Left 7 cols: Interactive Controls (Plan Tier, No. of Users, Mailbox Size) */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-7">
              {/* Control 1: Select SaaS Tier */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    1. Select SaaS Entitlement Tier
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    {SAAS_PLAN_PRESETS[selectedPlan].defaultFeatures.length} of 26 modules included by default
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
                          className={`p-4 rounded-lg border text-left transition-all cursor-pointer ${
                            active
                              ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/50'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-xs font-bold text-slate-950 dark:text-white">
                              {tier}
                            </span>
                            <span className="font-mono text-sm font-bold text-blue-700 dark:text-blue-400 tabular-nums">
                              {formatUnitPrice(preset.pricePerSeatUsd, true)}
                              <span className="text-[10px] font-normal text-slate-500">/mo</span>
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                            {preset.defaultFeatures.length} modules · Up to {preset.defaultMaxDomains} domains
                          </div>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Control 2: Number of Users (Slider + Direct Numeric Input + Quick Presets) */}
              <div className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="calc-user-count"
                    className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5"
                  >
                    <Users className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    <span>2. Number of Users (Licensed Mailboxes)</span>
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
                      className="w-24 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-right font-mono text-sm font-bold tabular-nums text-slate-950 dark:text-white"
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
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                    Quick presets:
                  </span>
                  {USER_COUNT_PRESETS.map((presetCount) => (
                    <button
                      key={presetCount}
                      type="button"
                      onClick={() => setUserCount(presetCount)}
                      className={`px-2.5 py-1 rounded text-xs font-mono tabular-nums border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        userCount === presetCount
                          ? 'border-blue-600 bg-blue-600 text-white font-semibold'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                      }`}
                    >
                      {presetCount.toLocaleString()} users
                    </button>
                  ))}
                </div>
              </div>

              {/* Control 3: Per-User Mailbox Storage Size (25 GB / 50 GB / 100 GB / 250 GB / 500 GB) */}
              <div className="space-y-3 pt-6 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <HardDrive className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    <span>3. Per-Mailbox Storage Quota Size</span>
                  </span>
                  <span className="font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                    Total Tenant Pool: <strong>{pricingSummary.totalStoragePoolTb} TB</strong>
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
                        className={`p-3 rounded-lg border text-left transition-all cursor-pointer ${
                          active
                            ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/50'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="font-mono text-sm font-bold text-slate-950 dark:text-white tabular-nums">
                          {opt.gb} GB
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

            {/* Right 5 cols: Real-Time SaaS Quote & TCO Breakdown Card */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 p-6 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <div className="text-xs font-mono text-blue-700 dark:text-blue-400">
                      Live SaaS Commercial Quote
                    </div>
                    <h3 className="text-lg font-bold text-slate-950 dark:text-white mt-0.5">
                      {selectedPlan}
                    </h3>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold font-mono tabular-nums text-slate-950 dark:text-white">
                      {formatUnitPrice(pricingSummary.effectiveMonthlyPerUser)}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      per user / month ({activeCurrency.code} · {billingCycle})
                    </div>
                  </div>
                </div>

                <dl className="space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600 dark:text-slate-400">Licensed Mailbox Users</dt>
                    <dd className="font-mono font-semibold text-slate-950 dark:text-white tabular-nums">
                      {userCount.toLocaleString()} seats
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600 dark:text-slate-400">Per-Mailbox Quota &amp; Pool</dt>
                    <dd className="font-mono font-semibold text-slate-950 dark:text-white tabular-nums">
                      {mailboxSizeGb} GB / user ({pricingSummary.totalStoragePoolTb} TB total)
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600 dark:text-slate-400">Billing Model</dt>
                    <dd className="font-mono font-semibold text-slate-950 dark:text-white">
                      {billingCycle} {billingCycle === 'Annual' ? '(15% Discount Applied)' : '(Flexible Monthly)'}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600 dark:text-slate-400">Display Currency</dt>
                    <dd className="font-mono font-semibold text-slate-950 dark:text-white tabular-nums">
                      {activeCurrency.code} ({activeCurrency.name}
                      {activeCurrency.code !== 'USD'
                        ? ` · 1 USD ≈ ${activeCurrency.rateFromUsd} ${activeCurrency.code}`
                        : ''}
                      )
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-600 dark:text-slate-400">Domain White-Labeling</dt>
                    <dd className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      Included (Logo &amp; Brand per Domain)
                    </dd>
                  </div>
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-baseline justify-between gap-2">
                    <dt className="text-sm font-semibold text-slate-900 dark:text-white">
                      Estimated Monthly Total
                    </dt>
                    <dd className="text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
                      {formatTotalPrice(pricingSummary.monthlyTotalUsd)}
                      <span className="text-xs font-normal text-slate-500">/mo</span>
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <dt className="text-slate-600 dark:text-slate-400">Estimated Annual Contract</dt>
                    <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                      {formatTotalPrice(pricingSummary.annualTotalUsd)}/yr
                    </dd>
                  </div>
                </dl>

                {/* Savings Callout Box */}
                <div className="p-4 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-1 text-xs">
                  <div className="font-semibold text-emerald-900 dark:text-emerald-200">
                    Estimated Annual TCO Savings:{' '}
                    {formatTotalPrice(pricingSummary.vsHyperscalerSavingsUsd)}/yr
                  </div>
                  <p className="text-[11px] text-emerald-800 dark:text-emerald-300 leading-relaxed">
                    Compared to typical {formatUnitPrice(18, true)}/user/mo legacy bundles with compliance archiving and DLP add-ons.
                    {billingCycle === 'Annual' &&
                      ` Includes ${formatTotalPrice(pricingSummary.annualSavingsUsd)}/yr annual billing discount.`}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleApplyQuoteToAuth}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Provision Workspace with This SaaS Plan</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <div className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                  Instant domain DNS verification · White-label each domain with customer logo &amp; name
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* EDITABLE LANDING PAGE FOOTER WITH COMPANY DETAILS & LOGO (MANAGED FROM SAAS ADMIN) */}
      <footer
        id="company-footer"
        className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950 text-xs text-slate-600 dark:text-slate-400"
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-12 py-12 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            {/* Column 1 (5 cols): Editable Company Logo, Company Name, Product Name & Description */}
            <div className="md:col-span-5 space-y-3.5">
              <div className="flex items-center gap-3">
                {companyConfig.logoUrl ? (
                  <img
                    src={companyConfig.logoUrl}
                    alt={companyConfig.companyName}
                    className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-lg bg-blue-700 text-white flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5" />
                  </div>
                )}
                <div>
                  <div className="font-display text-base font-bold text-slate-950 dark:text-white">
                    {companyConfig.companyName}
                  </div>
                  <div className="text-xs font-medium text-blue-700 dark:text-blue-400">
                    {companyConfig.productName} · {companyConfig.tagline}
                  </div>
                </div>
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {companyConfig.description}
              </p>

              <div className="pt-1 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {companyConfig.registrationText}
              </div>
            </div>

            {/* Column 2 (4 cols): Corporate Headquarters & Global Data Center Regions */}
            <div className="md:col-span-4 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
                Corporate Headquarters &amp; Regions
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                  <span>{companyConfig.headquartersAddress}</span>
                </div>
                <div className="flex items-start gap-2">
                  <Globe className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                  <span>{companyConfig.regionalOffices}</span>
                </div>
              </div>
            </div>

            {/* Column 3 (3 cols): Enterprise Sales, SOC Support & Direct Contact Details */}
            <div className="md:col-span-3 space-y-3">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
                Company Contact Details
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span className="font-mono truncate">Sales: {companyConfig.salesEmail}</span>
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span className="font-mono truncate">Support: {companyConfig.supportEmail}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span className="font-mono">{companyConfig.phone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Globe className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                  <span className="font-mono truncate">{companyConfig.websiteUrl}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Bar: Copyright & SaaS Admin Editable Attribution */}
          <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>{companyConfig.copyrightText}</div>
            <div className="flex flex-wrap items-center gap-4 text-[11px]">
              <span className="text-slate-500 dark:text-slate-400">
                Company details, logo &amp; domain white-labeling editable from SaaS Admin Console
              </span>
              <a
                href="#deck-overview"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('deck-overview');
                }}
                className="font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                Pitch Deck
              </a>
              <a
                href="#saas-pricing"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('saas-pricing');
                }}
                className="font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                SaaS Pricing
              </a>
              <a
                href="#workspace-login"
                onClick={(e) => {
                  e.preventDefault();
                  focusLoginPanel('login');
                }}
                className="font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                Mailbox Login
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
