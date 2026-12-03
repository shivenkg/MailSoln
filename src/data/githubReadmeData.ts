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

![AlphaNova Mail Version](https://img.shields.io/badge/version-2.5.0--enterprise-1d4ed8)
![License](https://img.shields.io/badge/license-Enterprise%20SaaS%20%2F%20Sovereign-059669)
![Protocols](https://img.shields.io/badge/protocols-SMTP%20%7C%20IMAP4rev2%20%7C%20JMAP%20%7C%20CalDAV%20%7C%20CardDAV-4f46e5)
![Clients](https://img.shields.io/badge/native%20clients-Webmail%20%7C%20Windows%20Outlook%20Express%20%7C%20Android%20Material%203-0284c7)
![AI Gateway](https://img.shields.io/badge/AI%20Gateway-Gemini%20%7C%20Claude%20%7C%20ChatGPT%20%7C%20Llama%20%7C%20Ollama-7c3aed)

**AlphaNova Mail** is a cloud-neutral, multi-tenant enterprise email, calendar, contacts, tasks, and compliance platform engineered to replace hyperscaler lock-in (Microsoft 365 Exchange Online / Google Workspace) with open RFC standards (**Postfix SMTP/Submission**, **Dovecot IMAP4rev2/LMTP/Sieve**, **Rspamd DKIM/DMARC**, **PostgreSQL 16 Row-Level Security**, and **S3 Object Lock 7-Year WORM Journaling**).

It ships with a full-featured **3-Pane Webmail Workspace**, a **Windows Native Desktop Application (\`AlphaNova Express — Outlook Express Edition\`)**, an **Android Native Mobile Application (\`Kotlin + Jetpack Compose Material 3\`)**, a **Multi-Model AI Engine API Gateway (\`Gemini\`, \`Claude\`, \`ChatGPT\`, \`Llama LLM\`, & \`Custom OpenAI-Compatible APIs\`)**, an **Animated SaaS Sales & Pricing Deck Landing Page**, and **Per-Domain Customer Mailbox White-Labeling**.

---

## 1. Core Platform Highlights

### A. End-User Email & Collaboration Clients
- **Responsive 3-Pane Enterprise Webmail**: Conversation threading, rich HTML/Plain-text composer, HTML signatures, reusable templates, scheduled send, 5–20s configurable Undo Send, internal message recall with immutable audit trail, RFC 3798 MDN read receipts, and offline IndexedDB/Service Worker caching (PWA).
- **AlphaNova Express for Windows (\`Outlook Express Edition\`)**: Classic high-speed Windows native 3-pane desktop experience featuring the classic Menu Bar (\`File\`, \`Edit\`, \`View\`, \`Tools\`, \`Message\`, \`Help\`), Tactile Outlook Express Toolbar (\`Create Mail\`, \`Reply\`, \`Reply All\`, \`Forward\`, \`Send/Recv\`, \`Archive\`, \`Delete\`, \`Find\`, \`Headers\`, \`AI Summary\`), IMAP Folder Tree + Quick Contacts Address Book pane, Upper Message List Table (\`!\`, \`📎\`, \`🚩\`, \`From\`, \`Subject\`, \`Received\`, \`Size\`), Lower Reading Pane with beveled header block & inline reply, plus 1-click download of \`.REG\` Windows Registry profiles, \`autoconfig.xml\`, and the Win64 \`.PS1\` Electron/WinUI3 MSI builder.
- **AlphaNova Mail for Android (\`Material 3 Native App\`)**: Interactive Android 15 Material You mobile client with Drawer navigation, category filter chips (\`All Mail\`, \`Unread\`, \`Starred\`, \`Files\`), conversation reader with **1-Tap AI Mobile Digest**, inline quick reply bar, integrated CalDAV Calendar & CardDAV Contacts tabs, and 1-click download of the Kotlin + Jetpack Compose (\`MainActivity.kt\`) source bundle, Android Enterprise MDM \`.json\` policy, and \`alphanova://provision\` deep-link URI.

### B. Multi-Model AI Engine API Gateway
- Connect, test, and route **AI Thread Summarization** (\`/api/ai/summarize-thread\`) and **AI Quick Category Triage** (\`/api/quick-category\`) across:
  - **Google Gemini** (\`@google/genai\` SDK — \`gemini-4-hydrogen\`, \`gemini-4-neon\`, \`gemini-4-carbon\`, \`gemini-3.1-flash-lite\`)
  - **Anthropic Claude** (\`/v1/messages\` — \`claude-3-7-sonnet-latest\`, \`claude-3-5-haiku-latest\`, \`claude-3-opus-latest\`)
  - **OpenAI ChatGPT** (\`/v1/chat/completions\` — \`gpt-4o\`, \`gpt-4o-mini\`, \`o3-mini\`)
  - **Meta Llama LLMs** (\`llama-3.3-70b-versatile\`, \`llama-3.1-8b-instant\` via Groq, Together AI, OpenRouter, or self-hosted **Ollama / vLLM** with zero API key required)
  - **Custom OpenAI-Compatible REST Endpoints** (Mistral, DeepSeek, Azure OpenAI, vLLM, LiteLLM)
- Includes live latency probes (\`/api/ai/engines/test\`) and automatic **Google Gemini Failover**.

### C. SaaS Commercial Engine, Landing Deck & Domain White-Labeling
- **Animated Product Landing & Sales Deck**: Default entry experience for unauthenticated visitors featuring an interactive **SaaS Pricing & Flexible Capacity Calculator** (10–25,000 seats, 25 GB / 50 GB / 100 GB / 250 GB / 500 GB per-mailbox storage quota with pooled TB calculation, and Monthly vs. 15%-off Annual billing).
- **Super Admin Landing Page Toggle**: Super Admin can switch off the Product Landing Page for existing customers so returning tenants go directly to the login console.
- **SaaS Admin Editable Footer & Company Profile**: Customize corporate logo (upload, URL, or vector preset), legal entity name, headquarters, regional offices, sales/support contacts, compliance badges, and copyright notice.
- **Domain-Based Customer Mailbox White-Labeling**: Automatically resolves \`@domain\` (e.g., \`@acme-corp.com\`, \`@northstarfin.com\`, \`@kestrelbio.eu\`) to apply the customer's custom logo, brand name, tagline, and accent color across the login console, webmail header, Windows Express client, and Android mobile app.

---

## 2. Quick Start & Local Installation Guide

\`\`\`bash
# 1. Clone the repository & install dependencies
git clone https://github.com/acme-corp/alphanova-mail.git
cd alphanova-mail
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Start the full-stack Express + Vite development server on port 3000
npm run dev

# 4. Verify TypeScript types & build production bundle
npm run lint
npm run build
npm start
\`\`\`

---

## 3. Environment Variables (\`.env.example\`)

| Variable | Description |
| --- | --- |
| \`ALPHANOVA_SUPERADMIN_PASSWORD\` | Bootstrap password for Super Admin (\`claire.vance@acme-corp.com\`) |
| \`ALPHANOVA_MAILBOX_PASSWORD\` | Default password for seeded directory accounts (\`AlphaNova!2026\`) |
| \`GEMINI_API_KEY\` | Google Gemini API key (\`@google/genai\` SDK) |
| \`ANTHROPIC_API_KEY\` | Anthropic Claude API key (\`/v1/messages\`) |
| \`OPENAI_API_KEY\` | OpenAI ChatGPT API key (\`/v1/chat/completions\`) |
| \`LLAMA_API_KEY\` | Meta Llama API key (Groq, Together AI, Fireworks, or OpenRouter) |
| \`CUSTOM_LLM_API_KEY\` | Custom OpenAI-compatible REST LLM API key |

---

## 4. Windows Native (Outlook Express Edition) & Android Native App Packaging

1. Click **\`Windows & Android Apps\`** in the top workspace header bar.
2. Open the **\`Installers & Auto-Config\`** tab to download artifacts pre-populated for your logged-in \`@domain\`:
   - **Windows Native Desktop Builder**: \`Build-AlphaNovaExpress-Win64.ps1\`
   - **Windows Outlook Express Registry Profile**: \`OutlookExpress-<domain>.reg\`
   - **Desktop Autoconfig XML**: \`autoconfig-<domain>.xml\`
   - **Android Native Kotlin + Jetpack Compose App**: \`MainActivity-<domain>.kt\`
   - **Android Enterprise MDM Managed Config**: \`android-enterprise-mdm-<domain>.json\`
`;
