import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  KeyRound,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  AuthProvider,
  AuthProviderProtocol,
  AuthProviderVendor,
  Tenant,
} from '../types';
import {
  VENDOR_PRESETS,
  buildTenantRedirectUri,
  maskClientSecretInput,
  validateExternalHttpsUrl,
} from '../utils/authProviderValidation';

export type NewAuthProviderInput = Omit<
  AuthProvider,
  'id' | 'tenantId' | 'status' | 'lastTestedAt' | 'activeSsoUsers' | 'createdAt'
>;

interface AuthProvidersSectionProps {
  tenant: Tenant;
  onAddAuthProvider: (tenantId: string, provider: NewAuthProviderInput) => void;
  onUpdateAuthProvider: (tenantId: string, provider: AuthProvider) => void;
  onToggleAuthProvider: (tenantId: string, providerId: string) => void;
  onSetDefaultAuthProvider: (tenantId: string, providerId: string) => void;
  onDeleteAuthProvider: (tenantId: string, providerId: string) => void;
  onTestAuthProvider: (tenantId: string, providerId: string) => void;
  onNotify: (message: string) => void;
}

const VENDOR_LIST: AuthProviderVendor[] = [
  'Microsoft Entra ID',
  'Okta',
  'Google Workspace',
  'Keycloak',
  'Auth0',
  'Custom OIDC',
  'Custom OAuth2',
];

export function AuthProvidersSection({
  tenant,
  onAddAuthProvider,
  onUpdateAuthProvider,
  onToggleAuthProvider,
  onSetDefaultAuthProvider,
  onDeleteAuthProvider,
  onTestAuthProvider,
  onNotify,
}: AuthProvidersSectionProps) {
  const [search, setSearch] = useState('');
  const [protocolFilter, setProtocolFilter] = useState<'all' | AuthProviderProtocol>('all');
  const [expandedId, setExpandedId] = useState<string | null>(
    tenant.authProviders[0]?.id ?? null
  );
  const [testingId, setTestingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Add / Edit Provider Modal state
  const [showModal, setShowModal] = useState(false);
  const [editingProvider, setEditingProvider] = useState<AuthProvider | null>(null);
  const [vendor, setVendor] = useState<AuthProviderVendor>('Microsoft Entra ID');
  const [protocol, setProtocol] = useState<AuthProviderProtocol>('OIDC');
  const [name, setName] = useState('');
  const [issuerUrl, setIssuerUrl] = useState('');
  const [authorizationUrl, setAuthorizationUrl] = useState('');
  const [tokenUrl, setTokenUrl] = useState('');
  const [jwksUri, setJwksUri] = useState('');
  const [userInfoUrl, setUserInfoUrl] = useState('');
  const [clientId, setClientId] = useState('');
  const [newClientSecret, setNewClientSecret] = useState('');
  const [secretVaultRef, setSecretVaultRef] = useState('');
  const [scopesText, setScopesText] = useState('openid profile email');
  const [allowedDomainsText, setAllowedDomainsText] = useState('');
  const [emailClaim, setEmailClaim] = useState('email');
  const [groupsClaim, setGroupsClaim] = useState('groups');
  const [pkceRequired, setPkceRequired] = useState(true);
  const [jitProvisioning, setJitProvisioning] = useState(true);
  const [enforceSsoOnly, setEnforceSsoOnly] = useState(false);
  const [isDefaultSso, setIsDefaultSso] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [formError, setFormError] = useState('');

  const tenantRedirectUri = buildTenantRedirectUri(tenant.slug);
  const verifiedDomains = useMemo(
    () => tenant.domains.map((d) => d.domain),
    [tenant.domains]
  );

  const filteredProviders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenant.authProviders.filter((idp) => {
      if (protocolFilter !== 'all' && idp.protocol !== protocolFilter) return false;
      if (!q) return true;
      return (
        idp.name.toLowerCase().includes(q) ||
        idp.vendor.toLowerCase().includes(q) ||
        idp.issuerUrl.toLowerCase().includes(q) ||
        idp.clientId.toLowerCase().includes(q) ||
        idp.allowedDomains.some((d) => d.toLowerCase().includes(q))
      );
    });
  }, [tenant.authProviders, search, protocolFilter]);

  const enabledCount = tenant.authProviders.filter((p) => p.enabled).length;
  const totalSsoUsers = tenant.authProviders
    .filter((p) => p.enabled)
    .reduce((acc, p) => acc + p.activeSsoUsers, 0);
  const ssoCoveragePct =
    tenant.seatsUsed > 0 ? Math.min(100, Math.round((totalSsoUsers / tenant.seatsUsed) * 100)) : 0;
  const defaultProvider = tenant.authProviders.find((p) => p.isDefaultSso);

  const copyValue = (key: string, value: string, label: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    onNotify(`Copied ${label} to clipboard.`);
    setTimeout(() => setCopiedKey((curr) => (curr === key ? null : curr)), 1800);
  };

  const applyVendorPreset = (selectedVendor: AuthProviderVendor, overwriteName = true) => {
    const preset = VENDOR_PRESETS[selectedVendor];
    setVendor(selectedVendor);
    setProtocol(preset.protocol);
    if (overwriteName) {
      setName(preset.defaultName);
    }
    setIssuerUrl(preset.issuerUrl);
    setAuthorizationUrl(preset.authorizationUrl);
    setTokenUrl(preset.tokenUrl);
    setJwksUri(preset.jwksUri);
    setUserInfoUrl(preset.userInfoUrl);
    setScopesText(preset.scopes.join(' '));
    setEmailClaim(preset.emailClaim);
    setGroupsClaim(preset.groupsClaim);
    setSecretVaultRef(
      `kms://alphanova-sso/${tenant.slug}/${selectedVendor
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}-secret`
    );
    setFormError('');
  };

  const openAddModal = () => {
    setEditingProvider(null);
    applyVendorPreset('Microsoft Entra ID', true);
    setClientId('');
    setNewClientSecret('');
    setAllowedDomainsText(verifiedDomains.join(', '));
    setPkceRequired(true);
    setJitProvisioning(true);
    setEnforceSsoOnly(false);
    setIsDefaultSso(tenant.authProviders.length === 0);
    setEnabled(true);
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (idp: AuthProvider) => {
    setEditingProvider(idp);
    setVendor(idp.vendor);
    setProtocol(idp.protocol);
    setName(idp.name);
    setIssuerUrl(idp.issuerUrl);
    setAuthorizationUrl(idp.authorizationUrl);
    setTokenUrl(idp.tokenUrl);
    setJwksUri(idp.jwksUri ?? '');
    setUserInfoUrl(idp.userInfoUrl ?? '');
    setClientId(idp.clientId);
    setNewClientSecret('');
    setSecretVaultRef(idp.secretVaultRef ?? '');
    setScopesText(idp.scopes.join(' '));
    setAllowedDomainsText(idp.allowedDomains.join(', '));
    setEmailClaim(idp.emailClaim);
    setGroupsClaim(idp.groupsClaim);
    setPkceRequired(idp.pkceRequired);
    setJitProvisioning(idp.jitProvisioning);
    setEnforceSsoOnly(idp.enforceSsoOnly);
    setIsDefaultSso(idp.isDefaultSso);
    setEnabled(idp.enabled);
    setFormError('');
    setShowModal(true);
  };

  const handleRunTest = (providerId: string) => {
    setTestingId(providerId);
    setTimeout(() => {
      onTestAuthProvider(tenant.id, providerId);
      setTestingId(null);
    }, 550);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = name.trim();
    const cleanedClientId = clientId.trim();
    if (!cleanedName) {
      setFormError('Provide a display name for this identity provider.');
      return;
    }
    if (!cleanedClientId) {
      setFormError('Client ID is required.');
      return;
    }

    // Strict HTTPS validation on all external identity endpoints
    const checks = [
      validateExternalHttpsUrl(issuerUrl, 'Issuer URL'),
      validateExternalHttpsUrl(authorizationUrl, 'Authorization Endpoint'),
      validateExternalHttpsUrl(tokenUrl, 'Token Endpoint'),
    ];
    if (jwksUri.trim()) {
      checks.push(validateExternalHttpsUrl(jwksUri, 'JWKS URI'));
    }
    if (userInfoUrl.trim()) {
      checks.push(validateExternalHttpsUrl(userInfoUrl, 'UserInfo Endpoint'));
    }

    const firstFailure = checks.find((c) => !c.valid);
    if (firstFailure) {
      setFormError(firstFailure.error ?? 'Check provider endpoint URLs.');
      return;
    }

    const parsedScopes = scopesText
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (protocol === 'OIDC' && !parsedScopes.includes('openid')) {
      parsedScopes.unshift('openid');
    }

    const parsedDomains = allowedDomainsText
      .split(',')
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean);

    const maskedSecret = newClientSecret.trim()
      ? maskClientSecretInput(newClientSecret)
      : editingProvider
        ? editingProvider.clientSecretMasked
        : maskClientSecretInput('');

    // Clear raw secret immediately from memory before dispatching state update
    setNewClientSecret('');
    setFormError('');

    if (editingProvider) {
      onUpdateAuthProvider(tenant.id, {
        ...editingProvider,
        name: cleanedName,
        vendor,
        protocol,
        enabled,
        isDefaultSso,
        enforceSsoOnly,
        issuerUrl: issuerUrl.trim(),
        authorizationUrl: authorizationUrl.trim(),
        tokenUrl: tokenUrl.trim(),
        jwksUri: jwksUri.trim() || undefined,
        userInfoUrl: userInfoUrl.trim() || undefined,
        clientId: cleanedClientId,
        clientSecretMasked: maskedSecret,
        secretVaultRef: secretVaultRef.trim() || undefined,
        scopes: parsedScopes.length > 0 ? parsedScopes : ['openid', 'email'],
        pkceRequired,
        jitProvisioning,
        allowedDomains: parsedDomains.length > 0 ? parsedDomains : verifiedDomains,
        emailClaim: emailClaim.trim() || 'email',
        groupsClaim: groupsClaim.trim() || 'groups',
      });
    } else {
      onAddAuthProvider(tenant.id, {
        name: cleanedName,
        vendor,
        protocol,
        enabled,
        isDefaultSso,
        enforceSsoOnly,
        issuerUrl: issuerUrl.trim(),
        authorizationUrl: authorizationUrl.trim(),
        tokenUrl: tokenUrl.trim(),
        jwksUri: jwksUri.trim() || undefined,
        userInfoUrl: userInfoUrl.trim() || undefined,
        clientId: cleanedClientId,
        clientSecretMasked: maskedSecret,
        secretVaultRef: secretVaultRef.trim() || undefined,
        scopes: parsedScopes.length > 0 ? parsedScopes : ['openid', 'email'],
        pkceRequired,
        jitProvisioning,
        allowedDomains: parsedDomains.length > 0 ? parsedDomains : verifiedDomains,
        emailClaim: emailClaim.trim() || 'email',
        groupsClaim: groupsClaim.trim() || 'groups',
      });
    }

    setShowModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-950 dark:text-white">
            Authentication Providers (OAuth2 / OIDC SSO)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Federate {tenant.name} webmail, Admin Console, and IMAP/SMTP OAUTHBEARER logins with external identity providers.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Identity Provider
        </button>
      </div>

      {/* 4-Column Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 dark:border-slate-800 rounded-lg divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-950">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Providers
          </div>
          <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-950 dark:text-white">
            {enabledCount}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {tenant.authProviders.length}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            OIDC &amp; OAuth 2.0 federation
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Federated SSO Users
          </div>
          <div className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-950 dark:text-white">
            {totalSsoUsers.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {ssoCoveragePct}% of {tenant.seatsUsed.toLocaleString()} active mailboxes
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Default Login Provider
          </div>
          <div className="mt-1.5 text-sm font-semibold text-slate-950 dark:text-white truncate">
            {defaultProvider ? defaultProvider.name : 'Local Passkey / Password'}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {defaultProvider?.enforceSsoOnly
              ? 'SSO-only enforced'
              : defaultProvider
                ? `${defaultProvider.protocol} · PKCE ${defaultProvider.pkceRequired ? 'S256' : 'Optional'}`
                : 'No default SSO assigned'}
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tenant Callback URI
            </span>
            <button
              type="button"
              onClick={() => copyValue('tenant-redirect', tenantRedirectUri, 'Callback Redirect URI')}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedKey === 'tenant-redirect' ? (
                <>
                  <Check className="w-3 h-3" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  Copy
                </>
              )}
            </button>
          </div>
          <div
            className="mt-1.5 text-xs font-mono text-slate-800 dark:text-slate-200 truncate"
            title={tenantRedirectUri}
          >
            {tenantRedirectUri}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Register as Redirect URI in IdP
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by provider name, vendor, issuer, domain, or client ID..."
            className="w-full pl-9 pr-8 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div
          className="flex items-center gap-1 p-1 rounded-md bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          role="group"
          aria-label="Filter by protocol"
        >
          {(['all', 'OIDC', 'OAuth2'] as const).map((proto) => (
            <button
              key={proto}
              type="button"
              onClick={() => setProtocolFilter(proto)}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                protocolFilter === proto
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {proto === 'all' ? 'All Protocols' : proto}
            </button>
          ))}
        </div>
      </div>

      {/* Providers List */}
      <div className="border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
        {filteredProviders.map((idp) => {
          const isExpanded = expandedId === idp.id;
          const isTesting = testingId === idp.id;
          const isConfirmingDelete = confirmDeleteId === idp.id;

          return (
            <div key={idp.id} className="transition-colors">
              {/* Primary Provider Row */}
              <div className="p-4 sm:px-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : idp.id)}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-slate-950 dark:text-white hover:text-blue-700 dark:hover:text-blue-400 text-left cursor-pointer"
                    >
                      <KeyRound className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{idp.name}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                    {idp.isDefaultSso && (
                      <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                        · Default SSO
                      </span>
                    )}
                    {idp.enforceSsoOnly && (
                      <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                        · SSO-Only
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {idp.vendor}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{idp.protocol}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono truncate max-w-[300px]" title={idp.issuerUrl}>
                      {idp.issuerUrl}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {idp.activeSsoUsers.toLocaleString()} users
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        idp.status === 'Verified'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : idp.status === 'Misconfigured'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {idp.status === 'Verified' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : idp.status === 'Misconfigured' ? (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
                      )}
                      {idp.status}
                    </span>
                    <span className="text-slate-400 font-mono tabular-nums">
                      Last verified: {idp.lastTestedAt}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      Domains: {idp.allowedDomains.join(', ')}
                    </span>
                  </div>
                </div>

                {/* Controls Column */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={idp.enabled}
                    onClick={() => onToggleAuthProvider(tenant.id, idp.id)}
                    className={`px-2.5 py-1.5 rounded text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      idp.enabled
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    {idp.enabled ? 'Enabled' : 'Disabled'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleRunTest(idp.id)}
                    disabled={isTesting}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
                    {isTesting ? 'Testing...' : 'Test OIDC'}
                  </button>

                  {!idp.isDefaultSso && idp.enabled && (
                    <button
                      type="button"
                      onClick={() => onSetDefaultAuthProvider(tenant.id, idp.id)}
                      className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Set Default
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditModal(idp)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit
                  </button>

                  {isConfirmingDelete ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteAuthProvider(tenant.id, idp.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1.5 rounded bg-red-700 hover:bg-red-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                      >
                        Confirm Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(idp.id)}
                      className="p-1.5 rounded text-slate-400 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
                      aria-label={`Remove ${idp.name}`}
                      title="Remove identity provider"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Expanded Configuration & Endpoints Inspector */}
              {isExpanded && (
                <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
                  <div className="space-y-2.5">
                    <h3 className="font-semibold text-slate-800 dark:text-slate-200">
                      Protocol Endpoints &amp; Discovery
                    </h3>
                    <dl className="space-y-2">
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">Issuer URL</dt>
                        <dd className="font-mono text-slate-800 dark:text-slate-200 break-all mt-0.5">
                          {idp.issuerUrl}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">
                          Authorization Endpoint
                        </dt>
                        <dd className="font-mono text-slate-800 dark:text-slate-200 break-all mt-0.5">
                          {idp.authorizationUrl}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">Token Endpoint</dt>
                        <dd className="font-mono text-slate-800 dark:text-slate-200 break-all mt-0.5">
                          {idp.tokenUrl}
                        </dd>
                      </div>
                      {idp.jwksUri && (
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">JWKS Public Keys URI</dt>
                          <dd className="font-mono text-slate-800 dark:text-slate-200 break-all mt-0.5">
                            {idp.jwksUri}
                          </dd>
                        </div>
                      )}
                      {idp.userInfoUrl && (
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">UserInfo Endpoint</dt>
                          <dd className="font-mono text-slate-800 dark:text-slate-200 break-all mt-0.5">
                            {idp.userInfoUrl}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="font-semibold text-slate-800 dark:text-slate-200">
                      Client Credentials, Claims &amp; Security Policy
                    </h3>
                    <dl className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">Client ID</dt>
                        <dd className="font-mono text-slate-800 dark:text-slate-200 flex items-center gap-2">
                          <span>{idp.clientId}</span>
                          <button
                            type="button"
                            onClick={() => copyValue(`cid-${idp.id}`, idp.clientId, 'Client ID')}
                            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                            aria-label="Copy client ID"
                          >
                            {copiedKey === `cid-${idp.id}` ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                          </button>
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">Client Secret</dt>
                        <dd className="font-mono text-slate-700 dark:text-slate-300">
                          {idp.clientSecretMasked}
                        </dd>
                      </div>
                      {idp.secretVaultRef && (
                        <div className="flex items-center justify-between gap-2">
                          <dt className="text-slate-500 dark:text-slate-400">KMS Secret Vault</dt>
                          <dd className="font-mono text-slate-700 dark:text-slate-300 truncate max-w-[260px]">
                            {idp.secretVaultRef}
                          </dd>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">Requested Scopes</dt>
                        <dd className="font-mono text-slate-800 dark:text-slate-200">
                          {idp.scopes.join(' ')}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">Claim Mapping</dt>
                        <dd className="font-mono text-slate-800 dark:text-slate-200">
                          email→{idp.emailClaim} · groups→{idp.groupsClaim}
                        </dd>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">Security Controls</dt>
                        <dd className="text-slate-800 dark:text-slate-200">
                          {idp.pkceRequired ? 'PKCE S256 Required' : 'PKCE Optional'} ·{' '}
                          {idp.jitProvisioning ? 'JIT Provisioning On' : 'Pre-Provisioned Only'} ·{' '}
                          {idp.enforceSsoOnly ? 'Local Auth Blocked' : 'Passkey Fallback Allowed'}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {filteredProviders.length === 0 && (
          <div className="p-10 text-center space-y-3">
            <ShieldCheck className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {tenant.authProviders.length === 0
                ? `No external OAuth2/OIDC identity providers configured for ${tenant.name}.`
                : 'No identity providers match your search filter.'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Connect Microsoft Entra ID, Okta, Google Workspace, Keycloak, or a custom OIDC/OAuth2 provider to enable enterprise Single Sign-On.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Identity Provider
            </button>
          </div>
        )}
      </div>

      {/* Add / Edit External OAuth2/OIDC Provider Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label={editingProvider ? 'Edit Authentication Provider' : 'Add Authentication Provider'}
        >
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div>
                <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                  {editingProvider
                    ? 'Edit External Identity Provider'
                    : 'Configure External OAuth2 / OIDC Provider'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tenant: {tenant.name} · All endpoints require HTTPS and verified public hosts
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewClientSecret('');
                  setShowModal(false);
                }}
                className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
              {formError && (
                <div className="p-3 rounded border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 font-medium">
                  {formError}
                </div>
              )}

              {/* Vendor Quick Presets */}
              <div>
                <span className="block font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Identity Provider Template
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {VENDOR_LIST.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => applyVendorPreset(v, !editingProvider)}
                      className={`px-2.5 py-1.5 rounded border text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        vendor === v
                          ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-200'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tenant Redirect URI Reference */}
              <div className="p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium text-slate-700 dark:text-slate-300">
                    Authorized Redirect URI (copy into your IdP app registration)
                  </div>
                  <div className="font-mono text-slate-800 dark:text-slate-200 truncate mt-0.5">
                    {tenantRedirectUri}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyValue('modal-redirect', tenantRedirectUri, 'Redirect URI')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-medium whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedKey === 'modal-redirect' ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-600" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      Copy URI
                    </>
                  )}
                </button>
              </div>

              {/* Basic Identity Settings */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Provider Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Okta Workforce SSO"
                    className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Protocol
                  </label>
                  <select
                    value={protocol}
                    onChange={(e) => setProtocol(e.target.value as AuthProviderProtocol)}
                    className="w-full px-2.5 py-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    <option value="OIDC">OpenID Connect (OIDC)</option>
                    <option value="OAuth2">OAuth 2.0</option>
                  </select>
                </div>
              </div>

              {/* Endpoints */}
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h3 className="font-semibold text-slate-800 dark:text-slate-200">
                  OAuth2 / OIDC Endpoints (HTTPS Required)
                </h3>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Issuer / Discovery Base URL
                  </label>
                  <input
                    type="url"
                    required
                    value={issuerUrl}
                    onChange={(e) => setIssuerUrl(e.target.value)}
                    placeholder="https://idp.example.com/oauth2/default"
                    className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Authorization Endpoint
                    </label>
                    <input
                      type="url"
                      required
                      value={authorizationUrl}
                      onChange={(e) => setAuthorizationUrl(e.target.value)}
                      placeholder="https://idp.example.com/oauth2/authorize"
                      className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Token Endpoint
                    </label>
                    <input
                      type="url"
                      required
                      value={tokenUrl}
                      onChange={(e) => setTokenUrl(e.target.value)}
                      placeholder="https://idp.example.com/oauth2/token"
                      className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      JWKS URI {protocol === 'OIDC' ? '(Recommended)' : '(Optional)'}
                    </label>
                    <input
                      type="url"
                      value={jwksUri}
                      onChange={(e) => setJwksUri(e.target.value)}
                      placeholder="https://idp.example.com/.well-known/jwks.json"
                      className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      UserInfo Endpoint (Optional)
                    </label>
                    <input
                      type="url"
                      value={userInfoUrl}
                      onChange={(e) => setUserInfoUrl(e.target.value)}
                      placeholder="https://idp.example.com/oauth2/userinfo"
                      className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
              </div>

              {/* Client Credentials */}
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h3 className="font-semibold text-slate-800 dark:text-slate-200">
                  Client Registration &amp; Vaulted Secret
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Client ID
                    </label>
                    <input
                      type="text"
                      required
                      value={clientId}
                      onChange={(e) => setClientId(e.target.value)}
                      placeholder="alphanova-sso-client-01"
                      className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {editingProvider
                        ? 'Rotate Client Secret (leave blank to keep)'
                        : 'Client Secret (optional with PKCE)'}
                    </label>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={newClientSecret}
                      onChange={(e) => setNewClientSecret(e.target.value)}
                      placeholder={
                        editingProvider
                          ? editingProvider.clientSecretMasked
                          : 'Stored vaulted — never re-displayed'
                      }
                      className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Server KMS Secret Reference (Optional)
                  </label>
                  <input
                    type="text"
                    value={secretVaultRef}
                    onChange={(e) => setSecretVaultRef(e.target.value)}
                    placeholder={`kms://alphanova-sso/${tenant.slug}/oidc-client-secret`}
                    className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Scopes, Claims & Domain Routing */}
              <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <h3 className="font-semibold text-slate-800 dark:text-slate-200">
                  Scopes, Claims &amp; Email Domain Routing
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      OAuth Scopes (space-separated)
                    </label>
                    <input
                      type="text"
                      value={scopesText}
                      onChange={(e) => setScopesText(e.target.value)}
                      placeholder="openid profile email groups"
                      className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Allowed Email Domains (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={allowedDomainsText}
                      onChange={(e) => setAllowedDomainsText(e.target.value)}
                      placeholder={verifiedDomains.join(', ')}
                      className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Email Claim Attribute
                    </label>
                    <input
                      type="text"
                      value={emailClaim}
                      onChange={(e) => setEmailClaim(e.target.value)}
                      placeholder="email"
                      className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Groups / Role Claim Attribute
                    </label>
                    <input
                      type="text"
                      value={groupsClaim}
                      onChange={(e) => setGroupsClaim(e.target.value)}
                      placeholder="groups"
                      className="w-full px-3 py-2 font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>
              </div>

              {/* Security & Provisioning Flags */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pkceRequired}
                    onChange={(e) => setPkceRequired(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  Require PKCE (S256 challenge)
                </label>
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={jitProvisioning}
                    onChange={(e) => setJitProvisioning(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  Just-in-Time (JIT) mailbox provisioning
                </label>
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enforceSsoOnly}
                    onChange={(e) => setEnforceSsoOnly(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  Enforce SSO-only (disable password fallback)
                </label>
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isDefaultSso}
                    onChange={(e) => setIsDefaultSso(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  Set as default tenant SSO provider
                </label>
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(e) => setEnabled(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-700"
                  />
                  Enable provider immediately
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setNewClientSecret('');
                  setShowModal(false);
                }}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 rounded hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-semibold bg-blue-700 hover:bg-blue-800 text-white rounded cursor-pointer"
              >
                {editingProvider ? 'Save Provider' : 'Add Provider'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
