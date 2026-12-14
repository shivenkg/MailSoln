export interface GuideSectionCard {
  id: string;
  category: 'Installation Guide' | 'Native Apps Guide' | 'AI Gateway Guide' | 'Admin & User Manual';
  title: string;
  subtitle: string;
  steps: string[];
  codeLabel?: string;
  code?: string;
}

export const INSTALLATION_AND_OPERATIONS_GUIDES: GuideSectionCard[] = [
  {
    id: 'guide-local-install',
    category: 'Installation Guide',
    title: '01. Local & Container Quick-Start Installation Guide',
    subtitle:
      'Clone the repository, configure environment variables (.env), install deterministic dependencies, and launch the full-stack Express + Vite server on port 3000.',
    steps: [
      'Ensure Node.js 22.x LTS (or >= 20.11) and npm (or bun) are installed on your workstation or build node.',
      'Clone the AlphaNova Mail repository and copy .env.example to .env.',
      'Populate optional AI Engine keys (GEMINI_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY, LLAMA_API_KEY, CUSTOM_LLM_API_KEY) or use built-in development defaults.',
      'Run npm install followed by npm run dev to start the server on http://localhost:3000, or npm run build && npm start for production.',
    ],
    codeLabel: 'Quick-Start Terminal Commands',
    code: `git clone https://github.com/acme-corp/alphanova-mail.git
cd alphanova-mail
cp .env.example .env

# Install dependencies & verify TypeScript compilation
npm install
npm run lint

# Start full-stack dev server on http://localhost:3000
npm run dev

# Or compile & run production bundle
npm run build && npm start`,
  },
  {
    id: 'guide-windows-native',
    category: 'Native Apps Guide',
    title: '02. Windows Native App Guide (AlphaNova Express — Outlook Express Edition)',
    subtitle:
      'End-user guide and enterprise MSI/Registry installation instructions for the classic 3-pane Windows Outlook Express desktop experience.',
    steps: [
      'Click "Windows & Android Apps" in the top workspace header bar (or select Native Apps in the Avatar Workspace Options menu) and select "Windows Native (Outlook Express)".',
      'Use the classic Menu Bar (File, Edit, View, Tools, Message, Help) and Tactile Toolbar (Create Mail, Reply, Reply All, Forward, Send/Recv, Archive, Delete, Find, Headers, AI Summary).',
      'Browse system & custom IMAP folders in the upper-left Folders Tree, or click any person in the lower-left Contacts pane to compose an email directly to them.',
      'Select any message in the upper-right grid to inspect SPF/DKIM/DMARC verification, view raw RFC 5322 headers (Ctrl+F3), run 1-click AI Thread Summary, or send an inline reply from the reading pane.',
      'To install natively on Windows 10/11 endpoints, download Build-AlphaNovaExpress-Win64.ps1, OutlookExpress-<domain>.reg, or autoconfig-<domain>.xml from the "Installers & Auto-Config" tab.',
    ],
    codeLabel: 'Windows 10/11 Native Desktop Packaging & Registry Import',
    code: `# 1. Build signed Windows x64 Desktop Installer (.MSI / .EXE)
pwsh -ExecutionPolicy Bypass -File ./Build-AlphaNovaExpress-Win64.ps1
cd ./AlphaNovaExpress-Win64 && npm install && npm run dist:msi

# 2. Import Classic Outlook Express / Windows Mail Account Registry Profile
reg import ./OutlookExpress-acme-corp.com.reg`,
  },
  {
    id: 'guide-android-native',
    category: 'Native Apps Guide',
    title: '03. Android Native Mobile App Guide (Material 3 / Jetpack Compose)',
    subtitle:
      'End-user mobile manual and Kotlin Jetpack Compose / Android Enterprise MDM installation instructions.',
    steps: [
      'Open "Windows & Android Apps" and select "Android Native App" (or "Side-by-Side Windows + Android" to operate both clients simultaneously).',
      'Use the Material 3 Search Bar and slide-out Navigation Drawer to switch across Inbox, Starred, Sent, Drafts, Archive, Junk, Trash, and Custom IMAP Folders.',
      'Tap any conversation to open the full-screen Android Thread Reader, tap "AI Summary" for a 1-tap AI Mobile Digest, or reply immediately from the bottom quick-reply bar.',
      'Switch across the bottom navigation tabs for Mail, Calendar (CalDAV schedule), Contacts (CardDAV directory), and Account & Push Settings.',
      'Download MainActivity-<domain>.kt and android-enterprise-mdm-<domain>.json from the "Installers & Auto-Config" tab to compile the signed APK or push zero-touch MDM configuration.',
    ],
    codeLabel: 'Android Kotlin Gradle Build & Deep-Link Account Provisioning',
    code: `# Compile signed Android Material 3 APK & App Bundle
cd android-app
./gradlew assembleRelease bundleRelease

# Provision end-user mailbox instantly via Android Deep-Link URI
adb shell am start -a android.intent.action.VIEW \\
  -d "alphanova://provision?email=claire.vance%40acme-corp.com&domain=acme-corp.com&imap=mx1.acme-corp.com:993&smtp=smtp.acme-corp.com:587"`,
  },
  {
    id: 'guide-ai-engines',
    category: 'AI Gateway Guide',
    title: '04. Multi-Model AI Engine API Gateway Setup Guide (Gemini, Claude, ChatGPT, Llama & Ollama)',
    subtitle:
      'Configure server-side LLM API connectors, run live latency tests, and route AI Thread Summarization & Quick Category folder triage.',
    steps: [
      'Click the AI Engine pill in the Webmail reading pane (or open Admin → SaaS Engine → Manage AI Engine APIs) to launch the Multi-Model AI Engine API Studio.',
      'Choose a provider family: Google Gemini (@google/genai), Anthropic Claude (/v1/messages), OpenAI ChatGPT (/v1/chat/completions), Meta Llama LLM (Groq, Together AI, OpenRouter, or local Ollama/vLLM), or Custom OpenAI-Compatible REST API.',
      'Bind the connector to a server-side secret slot (GEMINI_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY, LLAMA_API_KEY, CUSTOM_LLM_API_KEY) or select NONE_LOCAL for self-hosted Ollama / vLLM endpoints.',
      'Click "Test API" on any connector card to verify live round-trip latency and JSON response formatting, then assign your primary engines for Thread Summarization and Quick Category Triage.',
      'Keep "Auto-Failover to Google Gemini" enabled so mailbox AI features remain uninterrupted if an external third-party API rate-limits.',
    ],
    codeLabel: '.env Multi-Model AI Engine Configuration',
    code: `GEMINI_API_KEY=your_google_gemini_api_key
ANTHROPIC_API_KEY=your_anthropic_claude_api_key
OPENAI_API_KEY=your_openai_chatgpt_api_key
LLAMA_API_KEY=your_groq_together_or_openrouter_key
CUSTOM_LLM_API_KEY=your_custom_openai_compatible_key

# For self-hosted local Llama via Ollama (no API key required):
# Endpoint: http://127.0.0.1:11434/v1/chat/completions | Secret Slot: NONE_LOCAL`,
  },
  {
    id: 'guide-admin-user-manual',
    category: 'Admin & User Manual',
    title: '05. Super Admin, Tenant Admin & End-User Operations Manual',
    subtitle:
      'Complete reference for the Product Landing Deck, Interactive SaaS Pricing Calculator, Editable Company Footer, Domain White-Labeling, and 1-Click Mailbox Switchover.',
    steps: [
      'Product Landing & Pricing Deck: Unauthenticated visitors start on the animated Product Landing Page by default, where they can model seat count (10–25,000), mailbox quota (25–500 GB), and Monthly vs. Annual (15% off) pricing. Super Admin can toggle the landing page OFF for existing customers via the Avatar menu or SaaS Engine.',
      'Editable Company Footer & Domain White-Labeling: Super Admin can edit the landing page footer (company logo, legal name, offices, contacts, compliance badges) in Admin → SaaS Engine. Customers and admins can white-label any mailbox domain (@domain) with a custom logo and brand name.',
      'Super Admin 1-Click Mailbox Switchover: Super Admin can click "Switch Mailbox" in the top bar (or "1-Click Login" in Admin → Users & Mailboxes) to authenticate into any user mailbox without password resets and click "Return to Super Admin" in 1 click.',
      '26-Module Per-Domain SaaS Entitlements: Super Admin governs all 26 capabilities per domain across Webmail, AI & Search, Security & DLP, Compliance, Identity & RBAC, and Collaboration.',
    ],
    codeLabel: 'Default Demo Accounts for Testing All Roles',
    code: `Super Admin  : claire.vance@acme-corp.com   (Full SaaS Engine, 1-Click Switchover, AI Studio, Native Apps)
Tenant Admin : marcus.chen@acme-corp.com    (Domains & DNS, RBAC, DLP, Quarantine, Native Apps)
End-User     : elena.rostova@acme-corp.com  (Webmail, Windows Outlook Express, Android App, Calendar)
Regulated    : david.kim@northstarfin.com   (NorthStar Financial @northstarfin.com White-Labeled Tenant)`,
  },
];

export const GITHUB_README_MARKDOWN = `# AlphaNova Mail — Multi-Tenant Enterprise Email, Collaboration & Native Client Platform

![Version](https://img.shields.io/badge/version-2.5.0--enterprise-1d4ed8)
![License](https://img.shields.io/badge/license-Enterprise%20SaaS%20%2F%20Sovereign-059669)
![Protocols](https://img.shields.io/badge/protocols-SMTP%20%7C%20IMAP4rev2%20%7C%20JMAP%20%7C%20CalDAV%20%7C%20CardDAV-4f46e5)
![Clients](https://img.shields.io/badge/clients-Webmail%20PWA%20%7C%20Windows%20Outlook%20Express%20%7C%20Android%20Material%203-0284c7)
![AI Gateway](https://img.shields.io/badge/AI%20Gateway-Gemini%20%7C%20Claude%20%7C%20ChatGPT%20%7C%20Llama%20%7C%20Ollama-7c3aed)

**AlphaNova Mail** is a cloud-neutral, multi-tenant enterprise email, calendar, contacts, tasks, and compliance platform engineered to replace hyperscaler lock-in (Microsoft 365 Exchange Online / Google Workspace) with open RFC standards (**Postfix 3.8+ SMTP/Submission**, **Dovecot 2.3+ IMAP4rev2/LMTP/Sieve**, **Rspamd 3.8+ DKIM/DMARC**, **PostgreSQL 16 Row-Level Security**, **OpenSearch 2.x**, and **S3 Object Lock 7-Year WORM Journaling**).

---

## 1. System Architecture

### Multi-Tier Architecture
- **Client & Native Tier**: React 19 Webmail SPA/PWA (IndexedDB offline sync), Windows Native Desktop (\`AlphaNova Express — Outlook Express Edition\`), and Android Native Mobile (\`Kotlin + Jetpack Compose Material 3\`).
- **Edge & Protocol Ingress Tier**: Nginx 1.24+ TLS 1.3 Reverse Proxy & MTA-STS Host (\`80/443\`), Postfix 3.8+ MTA (\`25/465/587\`), Dovecot 2.3+ IMAP4rev2/LMTP/Sieve (\`993/24\`), Rspamd 3.8+ 2048-bit DKIM/DMARC & ClamAV Antivirus.
- **Control Plane & Multi-Model AI Gateway**: Express API (\`server.ts\`, port \`3000\`), Scrypt + OIDC/FIDO2 Auth, RBAC & 26-Module SaaS Engine, and server-side Multi-Model AI Gateway (**Google Gemini**, **Anthropic Claude**, **OpenAI ChatGPT**, **Meta Llama / Groq / Together / OpenRouter / Self-Hosted Ollama & vLLM**, **Custom OpenAI-Compatible APIs**) with automatic Gemini failover.
- **Persistence & Compliance Tier (Private VLAN)**: PostgreSQL 16 HA + Row-Level Security (\`tenant_id\`) behind PgBouncer (\`5432/6432\`), Redis 7 ACLs (\`6379\`), Kafka/Redpanda (\`9092\`), OpenSearch 2.x (\`9200\`), and SSE-KMS S3 MIME + 7-Year Object Lock WORM Vault (\`9000\`).

### Infrastructure Sizing & Port Matrix
| Tier | Services | Pilot (<= 250 Seats) | HA Production (5,000+ Seats) | Ports |
| --- | --- | --- | --- | --- |
| Edge & Web | Nginx TLS 1.3 + SPA + MTA-STS | 2 vCPU · 4 GB RAM | 2× Active-Active (4 vCPU · 8 GB) | 80, 443 |
| Mail Transport | Postfix + Rspamd + ClamAV | 4 vCPU · 8 GB RAM | 2× MX (8 vCPU · 16 GB) | 25, 465, 587 |
| Mail Store | Dovecot IMAP4rev2 / LMTP / Sieve | 4 vCPU · 8 GB RAM · 200 GB NVMe | 3× Directors + Backends | 993, 24 (Private) |
| Control Plane | Node 22 (\`server.ts\`) + AI Gateway | 2 vCPU · 4 GB RAM | 3× Stateless API Nodes | 3000 (Private) |
| DB & Cache | PostgreSQL 16 RLS + PgBouncer + Redis 7 | 4 vCPU · 16 GB RAM · 200 GB SSD | Primary + Standby (8 vCPU · 32 GB) | 5432, 6432, 6379 |
| Search & WORM | OpenSearch 2.x + Redpanda + S3 WORM | 4 vCPU · 16 GB RAM · 500 GB Object | 3-Node OpenSearch + 3-Node Kafka + S3 | 9200, 9092, 9000 |

---

## 2. Quick Start & Local Development

\`\`\`bash
git clone https://github.com/acme-corp/alphanova-mail.git
cd alphanova-mail
npm install
cp .env.example .env

# Verify TypeScript & start full-stack dev server on http://localhost:3000
npm run lint
npm run dev

# Production build & start
npm run build && npm start
\`\`\`

### Environment Variables (\`.env.example\`)
| Variable | Description |
| --- | --- |
| \`GEMINI_API_KEY\` | Google Gemini API key (\`@google/genai\` SDK) |
| \`ANTHROPIC_API_KEY\` | Anthropic Claude API key (\`/v1/messages\`) |
| \`OPENAI_API_KEY\` | OpenAI ChatGPT API key (\`/v1/chat/completions\`) |
| \`LLAMA_API_KEY\` | Meta Llama key (Groq, Together AI, Fireworks, OpenRouter, or vLLM) |
| \`CUSTOM_LLM_API_KEY\` | Bearer token for custom OpenAI-compatible REST LLM gateways |
| \`APP_URL\` | Canonical public HTTPS URL (e.g., \`https://mail.acme-corp.com\`) |
| \`ALPHANOVA_SUPERADMIN_PASSWORD\` | Dedicated password override for Super Admin accounts |
| \`ALPHANOVA_MAILBOX_PASSWORD\` | Default password override for provisioned directory mailboxes |

---

## 3. Production Server Deployment Steps (Ubuntu 24.04 LTS)

1. **Stage 01 — OS Hardening & UFW**: Set FQDN (\`mx1.<domain>\`), enable Chrony UTC NTP, disable SSH root/password auth, tune \`sysctl\` socket ceilings, install Node 22 + Docker, and open only \`22, 80, 443, 25, 465, 587, 993\`.
2. **Stage 02 — DNS, PTR & TLS 1.3**: Publish \`A/AAAA\`, \`MX\`, \`SPF (-all)\`, \`2048-bit DKIM\`, \`DMARC (p=reject)\`, \`MTA-STS\`, \`TLS-RPT\`, Forward-Confirmed rDNS (\`PTR\`), and issue multi-domain SAN certs via \`certbot\` with reload hook.
3. **Stage 03 — PostgreSQL 16 RLS, PgBouncer, Redis 7 & S3 WORM**: Provision least-privilege \`alphanova_app\` (\`NOBYPASSRLS\`), apply the multi-tenant RLS schema, bind Redis 7 to loopback with ACLs, and enable SSE-KMS + 7-year Object Lock \`COMPLIANCE\` WORM on S3.
4. **Stage 04 — Postfix, Dovecot, Rspamd & ClamAV**: Enforce anti-open-relay Postfix + TLS 1.3 Submission (\`587/465\`), wire Rspamd milter (\`127.0.0.1:11332\`) with 2048-bit DKIM signing + ClamAV, and deliver via Dovecot private LMTP.
5. **Stage 05 — OpenSearch 2.x & Redpanda/Kafka**: Run loopback-bound Docker Compose stack for OpenSearch and Redpanda and create topics (\`mail.inbound\`, \`mail.outbound\`, \`audit.events\`, \`dlp.alerts\`).
6. **Stage 06 — Secrets & Identity**: Author \`/etc/alphanova/alphanova.env\` (\`chmod 640\`, \`root:alphanova\`) with 256-bit \`SESSION_SIGNING_KEY\`, database/Redis URLs, and Multi-Model AI keys; wire OIDC/PKCE + SCIM 2.0 revocation.
7. **Stage 07 — SPA Build & Systemd**: Run \`npm ci && npm run lint && npm run build\` under \`/opt/alphanova/app\` and launch hardened \`alphanova-api.service\` listening on \`127.0.0.1:3000\`.
8. **Stage 08 — Nginx TLS 1.3 & MTA-STS**: Configure Nginx HTTP/2 TLS 1.3 reverse proxy with HSTS/CSP headers and serve \`https://mta-sts.<domain>/.well-known/mta-sts.txt\`.
9. **Stage 09 — Observability & PITR Backups**: Deploy Prometheus exporters + Alertmanager SLO rules and \`pgBackRest\` continuous WAL archiving to off-site encrypted S3 with live PITR restore drills.
10. **Stage 10 — Migration & Cutover**: Lower legacy MX TTL to \`300s\`, run \`imapsync\` bulk sync, execute \`swaks\` TLS 1.3 + SPF/DKIM/DMARC smoke tests, cut over MX records, run final delta sync, and keep a 5-minute rollback script ready.
11. **Stage 11 — Native Apps & AI Verification**: Download pre-configured Windows (\`.PS1\`, \`.REG\`, \`autoconfig.xml\`) and Android (\`MainActivity.kt\`, MDM \`.json\`) artifacts from **Windows & Android Apps → Installers & Auto-Config** and run **Test API** in the Multi-Model AI Studio.

> Full copy-pasteable production configuration blocks and commands are available in the root \`README.md\` and in **Blueprint → 04. Deployment & Production Manual**.
`;
