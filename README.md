# AlphaNova Mail — Multi-Tenant Enterprise Email, Collaboration & Native Client Platform

![AlphaNova Mail Version](https://img.shields.io/badge/version-2.5.0--enterprise-1d4ed8)
![License](https://img.shields.io/badge/license-Enterprise%20SaaS%20%2F%20Sovereign-059669)
![Protocols](https://img.shields.io/badge/protocols-SMTP%20%7C%20IMAP4rev2%20%7C%20JMAP%20%7C%20CalDAV%20%7C%20CardDAV-4f46e5)
![Clients](https://img.shields.io/badge/native%20clients-Webmail%20%7C%20Windows%20Outlook%20Express%20%7C%20Android%20Material%203-0284c7)
![AI Gateway](https://img.shields.io/badge/AI%20Gateway-Gemini%20%7C%20Claude%20%7C%20ChatGPT%20%7C%20Llama%20%7C%20Ollama-7c3aed)

**AlphaNova Mail** is a cloud-neutral, multi-tenant enterprise email, calendar, contacts, tasks, and compliance platform engineered to replace hyperscaler lock-in (Microsoft 365 Exchange Online / Google Workspace) with open RFC standards (**Postfix SMTP/Submission**, **Dovecot IMAP4rev2/LMTP/Sieve**, **Rspamd DKIM/DMARC**, **PostgreSQL 16 Row-Level Security**, and **S3 Object Lock 7-Year WORM Journaling**).

It ships with a full-featured **3-Pane Webmail Workspace**, a **Windows Native Desktop Application (`AlphaNova Express — Outlook Express Edition`)**, an **Android Native Mobile Application (`Kotlin + Jetpack Compose Material 3`)**, a **Multi-Model AI Engine API Gateway (`Gemini`, `Claude`, `ChatGPT`, `Llama LLM`, & `Custom OpenAI-Compatible APIs`)**, an **Animated SaaS Sales & Pricing Deck Landing Page**, and **Per-Domain Customer Mailbox White-Labeling**.

---

## Table of Contents

1. [Core Platform Highlights](#1-core-platform-highlights)
2. [System Architecture Overview](#2-system-architecture-overview)
3. [Quick Start & Local Installation Guide](#3-quick-start--local-installation-guide)
4. [Environment Variables & Multi-Model AI Engine Setup](#4-environment-variables--multi-model-ai-engine-setup)
5. [Default Directory Accounts & Role Matrix](#5-default-directory-accounts--role-matrix)
6. [Windows Native App (Outlook Express Edition) & Android Native App Guide](#6-windows-native-app-outlook-express-edition--android-native-app-guide)
7. [Administrator & Super Admin Governance Manual](#7-administrator--super-admin-governance-manual)
8. [End-User Webmail & Collaboration Guide](#8-end-user-webmail--collaboration-guide)
9. [Production Server Deployment Manual (Ubuntu 24.04 LTS)](#9-production-server-deployment-manual-ubuntu-2404-lts)
10. [Repository Structure & NPM Scripts](#10-repository-structure--npm-scripts)

---

## 1. Core Platform Highlights

### A. End-User Email & Collaboration Clients
- **Responsive 3-Pane Enterprise Webmail**: Conversation threading, rich HTML/Plain-text composer, HTML signatures, reusable templates, scheduled send, 5–20s configurable Undo Send, internal message recall with immutable audit trail, RFC 3798 MDN read receipts, and offline IndexedDB/Service Worker caching (PWA).
- **AlphaNova Express for Windows (`Outlook Express Edition`)**: Classic high-speed Windows native 3-pane desktop experience featuring the classic Menu Bar (`File`, `Edit`, `View`, `Tools`, `Message`, `Help`), Tactile Outlook Express Toolbar (`Create Mail`, `Reply`, `Reply All`, `Forward`, `Send/Recv`, `Archive`, `Delete`, `Find`, `Headers`, `AI Summary`), IMAP Folder Tree + Quick Contacts Address Book pane, Upper Message List Table (`!`, `📎`, `🚩`, `From`, `Subject`, `Received`, `Size`), Lower Reading Pane with beveled header block & inline reply, plus 1-click download of `.REG` Windows Registry profiles, `autoconfig.xml`, and the Win64 `.PS1` Electron/WinUI3 MSI builder.
- **AlphaNova Mail for Android (`Material 3 Native App`)**: Interactive Android 15 Material You mobile client with Drawer navigation, category filter chips (`All Mail`, `Unread`, `Starred`, `Files`), conversation reader with **1-Tap AI Mobile Digest**, inline quick reply bar, integrated CalDAV Calendar & CardDAV Contacts tabs, and 1-click download of the Kotlin + Jetpack Compose (`MainActivity.kt`) source bundle, Android Enterprise MDM `.json` policy, and `alphanova://provision` deep-link URI.

### B. Multi-Model AI Engine API Gateway
- Connect, test, and route **AI Thread Summarization** (`/api/ai/summarize-thread`) and **AI Quick Category Triage** (`/api/quick-category`) across:
  - **Google Gemini** (`@google/genai` SDK — `gemini-4-hydrogen`, `gemini-4-neon`, `gemini-4-carbon`, `gemini-3.1-flash-lite`)
  - **Anthropic Claude** (`/v1/messages` — `claude-3-7-sonnet-latest`, `claude-3-5-haiku-latest`, `claude-3-opus-latest`)
  - **OpenAI ChatGPT** (`/v1/chat/completions` — `gpt-4o`, `gpt-4o-mini`, `o3-mini`)
  - **Meta Llama LLMs** (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant` via Groq, Together AI, OpenRouter, or self-hosted **Ollama / vLLM** with zero API key required)
  - **Custom OpenAI-Compatible REST Endpoints** (Mistral, DeepSeek, Azure OpenAI, vLLM, LiteLLM)
- Includes live latency probes (`/api/ai/engines/test`) and automatic **Google Gemini Failover**.

### C. SaaS Commercial Engine, Landing Deck & Domain White-Labeling
- **Animated Product Landing & Sales Deck**: Default entry experience for unauthenticated visitors featuring an interactive **SaaS Pricing & Flexible Capacity Calculator** (10–25,000 seats, 25 GB / 50 GB / 100 GB / 250 GB / 500 GB per-mailbox storage quota with pooled TB calculation, and Monthly vs. 15%-off Annual billing).
- **Super Admin Landing Page Toggle**: Super Admin can switch off the Product Landing Page for existing customers so returning tenants go directly to the login console.
- **SaaS Admin Editable Footer & Company Profile**: Customize corporate logo (upload, URL, or vector preset), legal entity name, headquarters, regional offices, sales/support contacts, compliance badges, and copyright notice.
- **Domain-Based Customer Mailbox White-Labeling**: Automatically resolves `@domain` (e.g., `@acme-corp.com`, `@northstarfin.com`, `@kestrelbio.eu`) to apply the customer's custom logo, brand name, tagline, and accent color across the login console, webmail header, Windows Express client, and Android mobile app.

### D. Security, Multi-Tenant Isolation & Compliance
- **Super Admin 1-Click Mailbox Switchover**: Instant passwordless login into any user mailbox across tenants with a 1-click **Return to Super Admin** banner and immutable `SUPERADMIN_MAILBOX_SWITCHOVER` audit logging.
- **26-Module Domain-Wise SaaS Entitlement Engine**: Per-domain feature toggling, seat cap enforcement, and license validity dates governed exclusively by Super Admin.
- **DLP, Legal Hold & 7-Year WORM Journaling**: Per-mailbox document classification enforcement (`Public`, `Internal`, `Confidential`, `Restricted`), outbound DLP scanning, quarantine release/purge, and EML/MBOX/JSON/PDF eDiscovery export.

---

## 2. System Architecture Overview

```text
+-----------------------------------------------------------------------------------+
|                        CLIENT & NATIVE APPLICATION TIER                           |
|  [React 19 Webmail SPA]   [Windows Native: AlphaNova Express]   [Android Native]  |
+--------------------+------------------------+--------------------------+----------+
                     | HTTPS / REST / WSS     | IMAPS 993 / Submission 587 / JMAP
                     v                        v
+-----------------------------------------------------------------------------------+
|                        EDGE & PROTOCOL INGRESS TIER                               |
|  [Nginx 1.24+ TLS 1.3 & MTA-STS]   [Postfix 3.8+ MTA]   [Dovecot 2.3+ IMAP/LMTP]  |
|                                    [Rspamd 3.8+ DKIM]   [ClamAV Antivirus]        |
+--------------------+------------------------+--------------------------+----------+
                     |                        |
                     v                        v
+-----------------------------------------------------------------------------------+
|                   CONTROL PLANE & MULTI-MODEL AI GATEWAY                          |
|  [Node/Express & Go Control Plane API]   [Multi-Model AI Gateway: Gemini/Claude/  |
|  [RBAC, SaaS 26-Module Engine & Audit]    ChatGPT/Llama/Ollama Router]            |
+--------------------+------------------------+--------------------------+----------+
                     |                        |
                     v                        v
+-----------------------------------------------------------------------------------+
|                     MULTI-TENANT PERSISTENCE & WORM TIER                          |
|  [PostgreSQL 16 HA + Row-Level Security]   [Redis 7 ACL Session & Revocation]     |
|  [S3 Encrypted MIME + 7-Year WORM Lock]    [OpenSearch 2.x Tenant-Routed Index]   |
+-----------------------------------------------------------------------------------+
```

---

## 3. Quick Start & Local Installation Guide

### Prerequisites
- **Node.js**: v22.x LTS (or v20.11+)
- **Package Manager**: `npm` (v10+) or `bun`
- **Git**: v2.40+

### Step 1: Clone the Repository & Install Dependencies
```bash
git clone https://github.com/acme-corp/alphanova-mail.git
cd alphanova-mail
npm install
```

### Step 2: Configure Environment Variables
Copy `.env.example` to `.env` and populate any desired secrets (all variables have safe development defaults):
```bash
cp .env.example .env
```

### Step 3: Start the Full-Stack Development Server
Starts the Express API server (`server.ts`) and Vite frontend middleware on port `3000`:
```bash
npm run dev
```
Open **`http://localhost:3000`** in your browser.

### Step 4: Production Build & TypeScript Verification
```bash
# Run strict TypeScript type-checking
npm run lint

# Compile production frontend assets into dist/
npm run build

# Start production server on port 3000
npm start
```

---

## 4. Environment Variables & Multi-Model AI Engine Setup

Define the following variables in `.env` (or in AI Studio **Settings → Secrets**):

| Variable | Description | Required |
| --- | --- | --- |
| `ALPHANOVA_SUPERADMIN_PASSWORD` | Bootstrap password for the platform Super Admin account (`claire.vance@acme-corp.com`) | Optional in dev (auto-bootstrapped) |
| `ALPHANOVA_MAILBOX_PASSWORD` | Default password assigned to seeded tenant directory mailboxes | Optional in dev (`AlphaNova!2026`) |
| `GEMINI_API_KEY` | Google Gemini API key (`@google/genai` server-side SDK) | Recommended for AI features |
| `ANTHROPIC_API_KEY` | Anthropic Claude API key (`https://api.anthropic.com/v1/messages`) | Optional (Multi-Model AI Gateway) |
| `OPENAI_API_KEY` | OpenAI ChatGPT API key (`https://api.openai.com/v1/chat/completions`) | Optional (Multi-Model AI Gateway) |
| `LLAMA_API_KEY` | Meta Llama API key (Groq, Together AI, Fireworks, or OpenRouter) | Optional (Multi-Model AI Gateway) |
| `CUSTOM_LLM_API_KEY` | Bearer key for custom OpenAI-compatible REST LLM endpoints | Optional (Multi-Model AI Gateway) |

> **Self-Hosted Ollama / vLLM Support**: Select **Llama LLM** or **Custom LLM** in the **Multi-Model AI Engine Studio**, set the endpoint to `http://127.0.0.1:11434/v1/chat/completions`, and choose **`NONE_LOCAL (No API Key Required)`**.

---

## 5. Default Directory Accounts & Role Matrix

| Account Email | Role | Tenant | Capabilities |
| --- | --- | --- | --- |
| `claire.vance@acme-corp.com` | **Super Admin** | Acme Global Corp | Full access to Webmail, Windows & Android Native Apps, Multi-Model AI Studio, 26-Module SaaS Engine, 1-Click Mailbox Switchover across all tenants, Landing Page Footer Editor, and Blueprint Manual. |
| `marcus.chen@acme-corp.com` | **Tenant Admin** | Acme Global Corp | Tenant-scoped domain DNS verification, user RBAC, DLP policies, quarantine management, Webmail, and Windows/Android Native Apps. |
| `elena.rostova@acme-corp.com` | **Member** | Acme Global Corp | End-user Webmail, Windows Native (Outlook Express Edition), Android Native App, Calendar, Contacts, Tasks, and @domain white-label suggestions. |
| `david.kim@northstarfin.com` | **Tenant Admin** | NorthStar Financial | Regulated financial tenant with 7-year WORM journaling and custom `@northstarfin.com` white-labeling. |

---

## 6. Windows Native App (Outlook Express Edition) & Android Native App Guide

Every end-user can access their live mailbox through native desktop and mobile interfaces:

1. **Launching Inside the Workspace**:
   - Click the **`Windows & Android Apps`** button (`Monitor + Smartphone` icon) in the top workspace header bar, or open the user **Avatar Menu → Workspace Options → Native Apps**.
2. **Using AlphaNova Express for Windows (`Outlook Express Edition`)**:
   - Navigate folders in the left **IMAP Folder Tree** (`Inbox`, `Sent Items`, `Drafts`, `Outbox`, `Archive Vault`, `Junk E-mail`, `Deleted Items`, `VIP / Starred`, and custom folders).
   - Click any contact in the lower-left **Contacts** pane to compose a message immediately.
   - Use the classic **Outlook Express Menu Bar** (`File`, `Edit`, `View`, `Tools`, `Message`, `Help`) and **Tactile Toolbar** (`Create Mail`, `Reply`, `Reply All`, `Forward`, `Send/Recv`, `Archive`, `Delete`, `Find`, `Headers`, `AI Summary`).
   - Inspect raw RFC 5322 headers (`Ctrl+F3`) or click **Server Config (993/587)** to view IMAPS/SMTP properties and export a Windows Registry (`.REG`) profile.
3. **Using AlphaNova Mail for Android (`Material 3 Native App`)**:
   - Switch to **Android Native App** (or **Side-by-Side Windows + Android** mode).
   - Tap any thread to open the full-screen mobile conversation reader, tap **AI Summary** for a 1-tap mobile digest, or send an instant reply from the bottom bar.
   - Use the bottom navigation bar to switch between **Mail**, **Calendar (CalDAV)**, **Contacts (CardDAV)**, and **Account & Push Settings**.
4. **Downloading Native Installers & Auto-Config Artifacts**:
   - Open the **`Installers & Auto-Config`** tab inside Native Apps Studio to download:
     - `Build-AlphaNovaExpress-Win64.ps1` (Windows 10/11 x64 Electron/WinUI3 native desktop packager)
     - `OutlookExpress-<domain>.reg` (Windows Registry automatic IMAP/SMTP account profile)
     - `autoconfig-<domain>.xml` (RFC Autoconfig XML for instant desktop client discovery)
     - `MainActivity-<domain>.kt` (Native Android Kotlin + Jetpack Compose Material 3 project source)
     - `android-enterprise-mdm-<domain>.json` (Android Enterprise managed configuration policy)

---

## 7. Administrator & Super Admin Governance Manual

- **SaaS Engine (`Admin → SaaS Engine`)**: Exclusively visible to Super Admin. Manage per-domain 26-module entitlements, configure seat caps, edit the Product Landing Page Company Footer & Logo, govern the Domain White-Label Studio, and open the Multi-Model AI Engine API Gateway.
- **1-Click Mailbox Switchover**: Super Admin can click **Switch Mailbox** in the top bar (or **1-Click Login** in `Admin → Users & Mailboxes`) to troubleshoot any user mailbox and return in 1 click.
- **Domains & DNS (`Admin → Domains & DNS`)**: Verify MX, SPF, 2048-bit RSA DKIM, DMARC (`p=reject`), and MTA-STS records.
- **Message Trace & Quarantine (`Admin → Message Trace`)**: Inspect inbound/outbound TLS hops, release false-positive quarantined emails, or purge threats.

---

## 8. End-User Webmail & Collaboration Guide

- **Adaptive Hover Controls**: Toolbar buttons remain compact icons by default and smoothly reveal their action label to the left on hover.
- **AI Thread Summary & Smart Folder Triage**: Select any email thread and click **AI Summarize** (or choose your preferred AI Engine—Gemini, Claude, ChatGPT, or Llama—from the selector dropdown) for an instant executive summary and key takeaway.
- **Message Recall & Read Receipts**: Recall accidentally sent internal messages from the `Sent` folder (logged to the immutable audit trail) and track RFC 3798 MDN read receipts in real time.

---

## 9. Production Server Deployment Manual (Ubuntu 24.04 LTS)

The complete **11-Stage (48-Step) Production Server Deployment Manual** is built directly into the application under **`Blueprint → 04. Deployment & Production Manual`** (and exportable to bookmarked PDF or Markdown):

- **Stage 01**: OS Hardening, Hostname/PTR & Firewall (`ufw`)
- **Stage 02**: Authoritative DNS (MX, SPF, DKIM, DMARC, MTA-STS) & Let's Encrypt TLS 1.3 SAN Certificates
- **Stage 03**: PostgreSQL 16 Multi-Tenant Row-Level Security (RLS), PgBouncer & Redis 7 ACLs
- **Stage 04**: Postfix 3.8+ Anti-Open-Relay MTA, Rspamd 3.8+ DKIM Signing & ClamAV
- **Stage 05**: Dovecot 2.3+ IMAP4rev2, LMTP, Sieve & S3 Encrypted MIME Object Storage
- **Stage 06**: Identity, OIDC/FIDO2 MFA, `/etc/alphanova/alphanova.env` & Multi-Model AI Secrets
- **Stage 07**: Deterministic `npm ci`, Production Vite Build & Hardened `systemd` Service
- **Stage 08**: Nginx HTTP/2 TLS 1.3 Reverse Proxy, CSP/HSTS Headers & MTA-STS Host
- **Stage 09**: Prometheus + Alertmanager Observability & `pgBackRest` Encrypted S3 PITR Backups
- **Stage 10**: Pre-Cutover `imapsync` Bulk Migration, `swaks` Smoke Tests & 5-Minute Rollback Net
- **Stage 11**: Windows Native (Outlook Express Edition), Android Native App & Multi-Model AI Gateway Setup

---

## 10. Repository Structure & NPM Scripts

```text
├── .env.example                       # Environment & Multi-Model AI secret template
├── README.md                          # GitHub Repository README & Installation Guide
├── package.json                       # Dependencies & build/dev/lint scripts
├── server.ts                          # Express API server, Auth, & Multi-Model AI Gateway
├── src/
│   ├── App.tsx                        # Main workspace shell, navigation & state orchestration
│   ├── types.ts                       # TypeScript interfaces across Mail, SaaS, AI & Native Apps
│   ├── components/
│   │   ├── ProductLandingPage.tsx     # Animated Sales & Pricing Deck + Embedded Login
│   │   ├── MailView.tsx               # 3-Pane Webmail + AI Thread Summary + Quick Category
│   │   ├── NativeAppsStudioView.tsx   # Windows Native (Outlook Express) & Android Native App
│   │   ├── AiEnginesManagerModal.tsx  # Multi-Model AI Engine Gateway Studio (Gemini/Claude/GPT/Llama)
│   │   ├── AdminConsoleView.tsx       # Enterprise Admin Console & SaaS Engine
│   │   ├── SaasEngineSection.tsx      # 26-Module Domain Entitlements, White-Label & Footer Studio
│   │   └── BlueprintView.tsx          # 5-Tab Master PRD, Mermaid Architecture, SQL, Manual & README
│   ├── data/
│   │   ├── blueprintData.ts           # PRD, ADRs, Mermaid Specs & PostgreSQL 16 RLS Schema
│   │   ├── deploymentManualData.ts    # 11-Stage Ubuntu 24.04 Production Deployment Manual
│   │   ├── githubReadmeData.ts        # GitHub README, Installation & User Guide generator
│   │   └── seedData.ts                # Multi-tenant directory, threads, calendars & policies
│   └── utils/
│       ├── aiEnginesClient.ts         # Client SDK for Multi-Model AI Gateway management
│       ├── threadSummaryClient.ts     # Multi-Model AI Thread Summarization client
│       ├── quickCategoryClient.ts     # Multi-Model AI Quick Category folder triage client
│       └── whiteLabelEngine.ts        # @domain white-label resolver & footer persistence
```

### Available NPM Scripts
- `npm run dev` — Run full-stack Express + Vite server on `http://localhost:3000`
- `npm run build` — Compile production Vite bundle into `dist/`
- `npm run lint` — Run `tsc --noEmit` to validate TypeScript types across the codebase
- `npm start` — Run production server (`node server.ts`)
