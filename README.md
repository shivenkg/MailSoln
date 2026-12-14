# AlphaNova Mail — Multi-Tenant Enterprise Email, Collaboration & Native Client Platform

![Version](https://img.shields.io/badge/version-2.5.0--enterprise-1d4ed8)
![License](https://img.shields.io/badge/license-Enterprise%20SaaS%20%2F%20Sovereign-059669)
![Protocols](https://img.shields.io/badge/protocols-SMTP%20%7C%20IMAP4rev2%20%7C%20JMAP%20%7C%20CalDAV%20%7C%20CardDAV-4f46e5)
![Clients](https://img.shields.io/badge/clients-Webmail%20PWA%20%7C%20Windows%20Outlook%20Express%20%7C%20Android%20Material%203-0284c7)
![AI Gateway](https://img.shields.io/badge/AI%20Gateway-Gemini%20%7C%20Claude%20%7C%20ChatGPT%20%7C%20Llama%20%7C%20Ollama-7c3aed)

**AlphaNova Mail** is a cloud-neutral, multi-tenant enterprise email, calendar, contacts, tasks, and compliance platform engineered to replace hyperscaler lock-in (Microsoft 365 Exchange Online / Google Workspace) with open RFC standards (**Postfix 3.8+ SMTP/Submission**, **Dovecot 2.3+ IMAP4rev2/LMTP/Sieve**, **Rspamd 3.8+ DKIM/DMARC**, **PostgreSQL 16 Row-Level Security**, **OpenSearch 2.x**, and **S3 Object Lock 7-Year WORM Journaling**).

It ships as a full-stack TypeScript web application (`React 19` + `Vite 8` + `Tailwind CSS 4` + `Express 4` API) paired with:
- **Responsive 3-Pane Enterprise Webmail & PWA** (offline IndexedDB sync, threaded conversations, HTML signatures, scheduled send, undo send, internal recall with audit trail, animated RFC 3798 MDN read receipts & delivery confirmations).
- **Windows Native Desktop Client (`AlphaNova Express — Outlook Express Edition`)** + downloadable `.PS1` Win64 MSI packager, `.REG` Windows Registry profiles, and RFC `autoconfig.xml`.
- **Android Native Mobile App (`Kotlin + Jetpack Compose Material 3`)** + downloadable `MainActivity.kt` source, Android Enterprise MDM `.json` policy, and `alphanova://provision` deep-link URI.
- **Multi-Model AI Engine API Gateway** supporting **Google Gemini**, **Anthropic Claude**, **OpenAI ChatGPT**, **Meta Llama LLMs (Groq / Together / OpenRouter / Self-Hosted Ollama & vLLM)**, and **Custom OpenAI-Compatible APIs** with automatic Gemini failover.
- **SaaS Commercial Engine, 26-Module Domain Entitlements, Animated Product Landing Deck, Editable Corporate Footer & Per-Domain Customer White-Labeling**.

---

## Table of Contents

1. [System Architecture](#1-system-architecture)
   - [1.1 High-Level Multi-Tier Architecture](#11-high-level-multi-tier-architecture)
   - [1.2 Inbound & Outbound Mail Pipeline](#12-inbound--outbound-mail-pipeline)
   - [1.3 Multi-Tenant Isolation & Security Model](#13-multi-tenant-isolation--security-model)
   - [1.4 Multi-Model AI Engine API Gateway Architecture](#14-multi-model-ai-engine-api-gateway-architecture)
   - [1.5 Application Backend REST API Surface](#15-application-backend-rest-api-surface)
   - [1.6 Infrastructure Sizing & Network Port Matrix](#16-infrastructure-sizing--network-port-matrix)
2. [Quick Start & Local Development](#2-quick-start--local-development)
   - [2.1 Prerequisites](#21-prerequisites)
   - [2.2 Installation & Local Run](#22-installation--local-run)
   - [2.3 Environment Variables](#23-environment-variables)
   - [2.4 Seeded Directory Accounts & RBAC Roles](#24-seeded-directory-accounts--rbac-roles)
3. [Production Server Deployment Guide (Ubuntu 24.04 LTS)](#3-production-server-deployment-guide-ubuntu-2404-lts)
   - [Pre-Deployment Checklist](#pre-deployment-checklist)
   - [Stage 01: Server Provisioning, OS Hardening & UFW Firewall](#stage-01-server-provisioning-os-hardening--ufw-firewall)
   - [Stage 02: Authoritative DNS, Reverse DNS (PTR) & Automated TLS 1.3 SAN Certificates](#stage-02-authoritative-dns-reverse-dns-ptr--automated-tls-13-san-certificates)
   - [Stage 03: PostgreSQL 16 (Multi-Tenant RLS), PgBouncer, Redis 7 & S3 WORM Store](#stage-03-postgresql-16-multi-tenant-rls-pgbouncer-redis-7--s3-worm-store)
   - [Stage 04: Postfix MTA, Dovecot IMAP4rev2/LMTP, Rspamd & ClamAV](#stage-04-postfix-mta-dovecot-imap4rev2lmtp-rspamd--clamav)
   - [Stage 05: OpenSearch Full-Text Index & Async Event Workers (Kafka / Redpanda)](#stage-05-opensearch-full-text-index--async-event-workers-kafka--redpanda)
   - [Stage 06: Cryptographic Secrets, OIDC / Passkey SSO & Instant Revocation](#stage-06-cryptographic-secrets-oidc--passkey-sso--instant-revocation)
   - [Stage 07: Production SPA Build, Express API Server & Hardened Systemd Service](#stage-07-production-spa-build-express-api-server--hardened-systemd-service)
   - [Stage 08: Nginx Reverse Proxy, TLS 1.3 Termination & MTA-STS Policy Host](#stage-08-nginx-reverse-proxy-tls-13-termination--mta-sts-policy-host)
   - [Stage 09: Prometheus/Alertmanager Observability & pgBackRest S3 PITR Backups](#stage-09-prometheusalertmanager-observability--pgbackrest-s3-pitr-backups)
   - [Stage 10: Zero-Downtime Migration, Deliverability Smoke Tests & Production Cutover](#stage-10-zero-downtime-migration-deliverability-smoke-tests--production-cutover)
   - [Stage 11: Windows Native App, Android Native App & Multi-Model AI Verification](#stage-11-windows-native-app-android-native-app--multi-model-ai-verification)
4. [Repository Structure & NPM Scripts](#4-repository-structure--npm-scripts)

---

## 1. System Architecture

### 1.1 High-Level Multi-Tier Architecture

```mermaid
flowchart TB
    subgraph Clients["Client & Native Application Tier"]
        WEB["Webmail SPA & PWA<br/>(React 19 · Vite 8 · IndexedDB Offline Sync)"]
        WIN["Windows Native Desktop<br/>(AlphaNova Express — Outlook Express Edition)"]
        AND["Android Native Mobile<br/>(Kotlin · Jetpack Compose · Material 3)"]
    end

    subgraph Edge["Edge, TLS 1.3 & Protocol Ingress Tier"]
        NGX["Nginx 1.24+ Reverse Proxy<br/>TLS 1.3 · HTTP/2 · HSTS/CSP · MTA-STS"]
        PFX["Postfix 3.8+ MTA<br/>SMTP 25 · SMTPS 465 · Submission 587"]
        DOV["Dovecot 2.3+ Mail Store<br/>IMAPS 993 · Private LMTP 24 · Sieve"]
        RSP["Rspamd 3.8+ & ClamAV<br/>SPF · 2048-bit DKIM · DMARC · Antivirus"]
    end

    subgraph ControlPlane["Control Plane & Multi-Model AI Gateway"]
        API["Express Control Plane API (server.ts)<br/>Port 3000 · Scrypt Auth · RBAC · SaaS Engine"]
        AIGW["Multi-Model AI Engine Gateway<br/>Gemini · Claude · ChatGPT · Llama · Ollama/vLLM"]
        WRK["Async Event Workers<br/>Search Indexing · WORM Journaling · Quota Alerts"]
    end

    subgraph DataTier["Multi-Tenant Persistence & Compliance Tier (Private VLAN)"]
        PG["PostgreSQL 16 HA + PgBouncer<br/>Row-Level Security (tenant_id)"]
        RED["Redis 7 ACL<br/>Session Revocation · Rate Limits · Rspamd Bayes"]
        KAF["Kafka / Redpanda<br/>mail.inbound · mail.outbound · audit.events"]
        OS["OpenSearch 2.x<br/>Tenant-Routed Fuzzy Mail Index"]
        S3["S3 / MinIO Encrypted Storage<br/>SSE-KMS MIME Blobs · 7-Year Object Lock WORM"]
    end

    WEB -->|HTTPS 443| NGX
    WIN -->|HTTPS 443 / IMAPS 993 / 587| NGX
    WIN -->|IMAPS 993 / Submission 587| PFX
    WIN -->|IMAPS 993| DOV
    AND -->|HTTPS 443 / CalDAV / CardDAV| NGX
    AND -->|IMAPS 993 / Submission 587| DOV

    NGX -->|HTTP 127.0.0.1:3000| API
    PFX <-->|Milter| RSP
    PFX -->|LMTP 24| DOV
    API --> AIGW
    API --> PG
    API --> RED
    API --> OS
    DOV --> PG
    DOV --> S3
    DOV --> KAF
    KAF --> WRK
    WRK --> OS
    WRK --> S3
    WRK --> PG
```

### 1.2 Inbound & Outbound Mail Pipeline

```mermaid
sequenceDiagram
    autonumber
    participant Ext as External MTA
    participant Pfx as Postfix 3.8+ (25/587)
    participant Rsp as Rspamd 3.8+ & ClamAV
    participant Dov as Dovecot LMTP/IMAP
    participant S3 as S3 Encrypted + WORM
    participant K as Kafka / Event Worker
    participant OS as OpenSearch 2.x

    Ext->>Pfx: SMTP STARTTLS (TLS 1.3)
    Pfx->>Rsp: Milter Inspection (SPF, DKIM, DMARC, AV, DLP)
    alt Threat or DMARC Reject
        Rsp-->>Pfx: Reject / Route to Quarantine
    else Clean Message
        Rsp-->>Pfx: Pass + Auth-Results Header
        Pfx->>Dov: Deliver via Private LMTP (Port 24)
        Dov->>S3: Store Encrypted MIME Blob + Legal Hold WORM Copy
        Dov->>K: Emit mail.inbound Event (tenant_id, mailbox_id, msg_id)
        K->>OS: Index Subject, Body, Attachments (Tenant-Routed)
        Dov-->>Ext: 250 2.0.0 Ok: Queued & Delivered (RFC 3798 MDN ready)
    end
```

### 1.3 Multi-Tenant Isolation & Security Model

| Security Layer | Implementation |
| --- | --- |
| **Database Tenant Isolation** | PostgreSQL 16 **Row-Level Security (RLS)** on every tenant-scoped table (`mailboxes`, `threads`, `messages`, `domains`, `audit_logs`, `dlp_policies`) keyed by `current_setting('app.current_tenant_id')`. Application role connects through PgBouncer with zero superuser privileges. |
| **Authentication & Passwords** | Salted `crypto.scrypt` password hashing with timing-safe verification (`crypto.timingSafeEqual`), HMAC-SHA256 signed session tokens, configurable OIDC + PKCE SSO, and FIDO2/WebAuthn passkeys. |
| **Instant Session Revocation** | SCIM 2.0 suspension writes to Redis 7 ACL revocation sets and triggers `doveadm kick` to terminate active IMAP IDLE sessions within 2 seconds. |
| **Role-Based Access Control (RBAC)** | Strict role hierarchy: `Super Admin` (cross-tenant governance, 26-module SaaS entitlements, 1-Click Mailbox Switchover, AI Gateway, landing footer), `Tenant Admin` (domain-scoped containment—cannot escalate privileges or assign unauthorized domains), and `Member`. |
| **Compliance & Data Protection** | Per-mailbox Document Classification (`Public`, `Internal`, `Confidential`, `Restricted`), outbound DLP rules, internal message recall logged to immutable audit trail, and S3 Object Lock **7-Year WORM Journaling** (`COMPLIANCE` mode). |
| **Domain White-Labeling** | Automatic `@domain` resolution (`whiteLabelEngine.ts`) applies tenant-specific logo, brand name, tagline, and accent theme across the login console, webmail header, Windows Express client, and Android mobile client. |

### 1.4 Multi-Model AI Engine API Gateway Architecture

All LLM requests are executed **strictly server-side** inside `server.ts` so provider API keys never reach browser code:

- **Supported Providers**:
  - **Google Gemini** (`@google/genai` SDK — `gemini-4-hydrogen`, `gemini-4-neon`, `gemini-4-carbon`, `gemini-3.1-flash-lite`)
  - **Anthropic Claude** (`https://api.anthropic.com/v1/messages` — `claude-3-7-sonnet-latest`, `claude-3-5-haiku-latest`, `claude-3-opus-latest`)
  - **OpenAI ChatGPT** (`https://api.openai.com/v1/chat/completions` — `gpt-4o`, `gpt-4o-mini`, `o3-mini`)
  - **Meta Llama LLMs** (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant` via Groq, Together AI, Fireworks, OpenRouter, or self-hosted **Ollama / vLLM**)
  - **Custom OpenAI-Compatible REST APIs** (Mistral, DeepSeek, Azure OpenAI, LiteLLM, private sovereign clusters)
- **Workload Routing & Resilience**:
  - Separate primary engine routing for **AI Thread Summarization** (`/api/ai/summarize-thread`) and **AI Quick Category Triage** (`/api/ai/quick-category`).
  - Built-in live connectivity & latency probe (`/api/ai/engines/test`).
  - Automatic **Google Gemini Failover** when an external third-party provider times out or rate-limits.
  - Zero-key local mode (`NONE_LOCAL`) for air-gapped Ollama/vLLM deployments.

### 1.5 Application Backend REST API Surface

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/auth/status` | Public | Returns bootstrap state, active providers, and directory readiness |
| `POST` | `/api/auth/setup` | Public (1st run) | Initial Super Admin account bootstrap |
| `POST` | `/api/auth/login` | Public | Email/password scrypt login issuing signed session token |
| `POST` | `/api/auth/register` | Public | Self-service tenant mailbox registration |
| `POST` | `/api/auth/forgot-password` | Public | Generates time-bounded password reset token |
| `POST` | `/api/auth/reset-password` | Public | Completes password reset with fresh scrypt hash |
| `GET` | `/api/auth/me` | Bearer | Returns active authenticated mailbox session & impersonation state |
| `POST` | `/api/auth/logout` | Bearer | Invalidates active session token |
| `POST` | `/api/auth/provision-user` | Admin | Provisions a new mailbox user with role, quota, and domain scope |
| `POST` | `/api/auth/admin/reset-default-password` | Admin | Resets one user or all scoped tenant users to default credentials |
| `POST` | `/api/auth/admin/update-rbac` | Admin | Updates RBAC role, permissions, allowed domains & DNS access level |
| `POST` | `/api/auth/admin/switch-mailbox` | Super Admin | 1-click switchover into any user mailbox + return to Super Admin |
| `GET` | `/api/mailbox/threads` | Bearer | Fetches persisted mailbox thread snapshot for authenticated user |
| `PUT` | `/api/mailbox/threads` | Bearer | Persists synchronized mailbox threads (bounded 2 MB payload) |
| `GET` | `/api/ai/engines` | Bearer | Lists configured AI connectors, secret slot statuses & routing |
| `POST` | `/api/ai/engines` | Bearer | Creates or updates a Multi-Model AI connector profile |
| `DELETE` | `/api/ai/engines/:id` | Bearer | Removes a custom AI connector profile |
| `PUT` | `/api/ai/engines/routing` | Bearer | Updates active Summarize/Triage engines & Gemini failover flag |
| `POST` | `/api/ai/engines/test` | Bearer | Runs live round-trip latency and completion test against an AI engine |
| `POST` | `/api/ai/quick-category` | Bearer | AI-powered folder & label classification for an email thread |
| `POST` | `/api/ai/summarize-thread` | Bearer | Executive summary, key points & action items for an email thread |

### 1.6 Infrastructure Sizing & Network Port Matrix

| Tier | Services | Pilot / Small Org (<= 250 Seats) | HA Production (5,000+ Seats) | Firewall / Network Ports |
| --- | --- | --- | --- | --- |
| **Edge & Web Tier** | Nginx 1.24+ TLS 1.3 + Static SPA + MTA-STS | 2 vCPU · 4 GB RAM | 2× Active-Active (4 vCPU · 8 GB RAM + LB) | `80` (redirect), `443` (HTTPS) |
| **Mail Transport (MTA)** | Postfix 3.8+ + Rspamd 3.8+ + ClamAV | 4 vCPU · 8 GB RAM | 2× Active-Active MX (8 vCPU · 16 GB RAM) | `25` (SMTP), `465` (SMTPS), `587` (Submission) |
| **Mail Store & Protocols** | Dovecot 2.3+ IMAP4rev2 / LMTP / Sieve | 4 vCPU · 8 GB RAM · 200 GB NVMe | 3× Dovecot Directors + Backends | `993` (IMAPS), `24` (Private LMTP) |
| **Control Plane & API** | Node.js 22 (`server.ts`) + AI Gateway | 2 vCPU · 4 GB RAM | 3× Stateless API Nodes (4 vCPU · 8 GB RAM) | `3000` (Private VLAN / loopback only) |
| **Database & Cache** | PostgreSQL 16 (RLS) + PgBouncer + Redis 7 | 4 vCPU · 16 GB RAM · 200 GB SSD | Primary + Sync Standby (8 vCPU · 32 GB RAM) | `5432`, `6432`, `6379` (Private VLAN only) |
| **Search, Queue & Blob** | OpenSearch 2.x + Kafka/Redpanda + S3/MinIO | 4 vCPU · 16 GB RAM · 500 GB Object | 3-Node OpenSearch + 3-Node Kafka + S3 WORM | `9200`, `9092`, `9000` (Private VLAN only) |

---

## 2. Quick Start & Local Development

### 2.1 Prerequisites
- **Node.js**: `v22.x LTS` (or `>= v20.11`)
- **Package Manager**: `npm` (`v10+`) or `bun`
- **Git**: `v2.40+`

### 2.2 Installation & Local Run

```bash
# 1. Clone the repository
git clone https://github.com/acme-corp/alphanova-mail.git
cd alphanova-mail

# 2. Install dependencies
npm install

# 3. Copy environment template and optionally add AI API keys
cp .env.example .env

# 4. Run TypeScript validation
npm run lint

# 5. Start the full-stack Express + Vite dev server on http://localhost:3000
npm run dev
```

To build and run the production bundle locally:

```bash
npm run build
npm start
```

### 2.3 Environment Variables

Configure these keys in `.env` (for local development) or `/etc/alphanova/alphanova.env` (in production):

| Variable | Description | Required |
| --- | --- | --- |
| `GEMINI_API_KEY` | Google Gemini API key used by `@google/genai` SDK | Recommended for AI features |
| `ANTHROPIC_API_KEY` | Anthropic Claude API key (`https://api.anthropic.com/v1/messages`) | Optional (Multi-Model AI) |
| `OPENAI_API_KEY` | OpenAI ChatGPT API key (`https://api.openai.com/v1/chat/completions`) | Optional (Multi-Model AI) |
| `LLAMA_API_KEY` | Meta Llama key (Groq, Together AI, Fireworks, OpenRouter, or hosted vLLM) | Optional (Multi-Model AI) |
| `CUSTOM_LLM_API_KEY` | Bearer token for custom OpenAI-compatible REST LLM gateways | Optional (Multi-Model AI) |
| `APP_URL` | Canonical public HTTPS URL (e.g., `https://mail.acme-corp.com`) | Recommended in production |
| `ALPHANOVA_SUPERADMIN_PASSWORD` | Dedicated password override for Super Admin directory accounts | Optional in dev |
| `ALPHANOVA_MAILBOX_PASSWORD` | Default password override for provisioned non-Super-Admin mailboxes | Optional in dev |

> **Air-Gapped / Self-Hosted Ollama or vLLM**: Open **AI Engine Studio**, choose **Llama LLM** or **Custom LLM**, set endpoint to `http://127.0.0.1:11434/v1/chat/completions`, and select **`NONE_LOCAL (No API Key Required)`**.

### 2.4 Seeded Directory Accounts & RBAC Roles

| Account Email | Role | Tenant | Access Scope |
| --- | --- | --- | --- |
| `claire.vance@acme-corp.com` | **Super Admin** | Acme Global Corp | Full SaaS Engine (26-module entitlements), 1-Click Mailbox Switchover, Multi-Model AI Studio, Landing Footer Editor, Domain White-Labeling, Webmail & Native Apps |
| `marcus.chen@acme-corp.com` | **Tenant Admin** | Acme Global Corp | Tenant-scoped Domains & DNS, RBAC, DLP Policies, Quarantine, Webmail & Native Apps |
| `elena.rostova@acme-corp.com` | **Member** | Acme Global Corp | Webmail, Windows Outlook Express Edition, Android Native App, Calendar, Contacts, Tasks |
| `david.kim@northstarfin.com` | **Tenant Admin** | NorthStar Financial | Regulated financial tenant with 7-year WORM journaling and `@northstarfin.com` white-labeling |

---

## 3. Production Server Deployment Guide (Ubuntu 24.04 LTS)

This runbook mirrors the built-in **11-Stage Production Server Deployment Manual** (also accessible inside the app at **`Blueprint → 04. Deployment & Production Manual`** with bookmarked PDF export). Replace `acme-corp.com` and `198.51.100.40` with your own primary domain and static IPv4.

### Pre-Deployment Checklist

1. **Authoritative DNS Access**: Write access to publish `A`, `AAAA`, `MX`, `TXT` (`SPF`, `DKIM`, `DMARC`, `MTA-STS`, `TLS-RPT`) and cloud provider Reverse DNS (`PTR`).
2. **Clean Static IP & Outbound Port 25**: Verify IP is absent from Spamhaus ZEN / Barracuda and outbound TCP `25` is unblocked (`nc -vz -w 5 gmail-smtp-in.l.google.com 25`).
3. **Ubuntu 24.04 LTS Host(s)**: Minimum `8 vCPU / 32 GB RAM / 500 GB NVMe` for a consolidated pilot, or isolated multi-tier nodes inside a private VPC (`10.20.0.0/16`).
4. **S3-Compatible Object Storage**: Bucket with SSE-KMS encryption and **S3 Object Lock** enabled (for 7-year Compliance WORM) plus a secondary-region DR bucket for `pgBackRest`.
5. **Low-TTL Cutover Prep**: Lower legacy MX record TTL to `300` seconds at least 48 hours prior to cutover.

---

### Stage 01: Server Provisioning, OS Hardening & UFW Firewall

```bash
# 1.1 Set FQDN matching future rDNS/PTR, sync UTC clock via Chrony, and install baseline tooling
sudo hostnamectl set-hostname mx1.acme-corp.com
echo "127.0.1.1 mx1.acme-corp.com mx1" | sudo tee -a /etc/hosts
sudo timedatectl set-timezone UTC
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y chrony curl git ufw fail2ban jq ca-certificates gnupg lsb-release unattended-upgrades
sudo systemctl enable --now chrony

# 1.2 Create non-root deploy user & lock down SSH (key-only, no root login)
sudo adduser --disabled-password --gecos "AlphaNova Deploy" deploy
sudo usermod -aG sudo deploy
sudo install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
sudo cp /root/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys
sudo chown deploy:deploy /home/deploy/.ssh/authorized_keys && sudo chmod 600 /home/deploy/.ssh/authorized_keys

sudo tee /etc/ssh/sshd_config.d/99-alphanova.conf <<'EOF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
MaxAuthTries 3
AllowUsers deploy
EOF
sudo sshd -t && sudo systemctl reload ssh

# 1.3 Tune Linux kernel socket ceilings for concurrent IMAP IDLE & SMTP connections
sudo tee /etc/sysctl.d/99-alphanova-mail.conf <<'EOF'
fs.file-max = 2097152
net.core.somaxconn = 65535
net.ipv4.tcp_max_syn_backlog = 16384
net.ipv4.tcp_tw_reuse = 1
net.core.rmem_max = 16777216
net.core.wmem_max = 16777216
EOF
sudo sysctl --system

# 1.4 Enforce strict UFW firewall (public Web/Mail ports only; keep DB/Redis/API private)
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp comment "SSH"
sudo ufw allow 80,443/tcp comment "Nginx HTTPS & ACME"
sudo ufw allow 25,465,587,993/tcp comment "SMTP, SMTPS, Submission, IMAPS"
sudo ufw --force enable

# 1.5 Install Node.js 22 LTS & Docker Engine 26+ (for OpenSearch & Redpanda)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs docker.io docker-compose-v2
sudo systemctl enable --now docker
```

---

### Stage 02: Authoritative DNS, Reverse DNS (PTR) & Automated TLS 1.3 SAN Certificates

Publish the following DNS records at your authoritative DNS provider:

```dns
; Host & Mail Exchange
mx1.acme-corp.com.             300  IN  A     198.51.100.40
mail.acme-corp.com.            300  IN  A     198.51.100.40
mta-sts.acme-corp.com.         300  IN  A     198.51.100.40
autoconfig.acme-corp.com.      300  IN  A     198.51.100.40
acme-corp.com.                 300  IN  MX    10 mx1.acme-corp.com.

; SPF, DMARC, MTA-STS & TLS-RPT
acme-corp.com.                 300  IN  TXT   "v=spf1 mx a:mx1.acme-corp.com -all"
_dmarc.acme-corp.com.          300  IN  TXT   "v=DMARC1; p=reject; rua=mailto:dmarc-agg@acme-corp.com; ruf=mailto:dmarc-agg@acme-corp.com; adkim=s; aspf=s; pct=100"
_mta-sts.acme-corp.com.        300  IN  TXT   "v=STSv1; id=2026121401"
_smtp._tls.acme-corp.com.      300  IN  TXT   "v=TLSRPTv1; rua=mailto:tls-rpt@acme-corp.com"

; 2048-bit DKIM (publish public key generated in Stage 04)
dkim2026._domainkey.acme-corp.com. 300 IN TXT "v=DKIM1; k=rsa; p=<PUBLIC_KEY_FROM_STAGE_04>"
```

Configure **Reverse DNS (PTR)** in your cloud provider portal so `198.51.100.40` resolves back to `mx1.acme-corp.com`, then issue multi-domain SAN TLS certificates:

```bash
# Verify Forward-Confirmed Reverse DNS (FCrDNS)
dig +short -x 198.51.100.40   # Expected: mx1.acme-corp.com.

# Issue SAN TLS 1.3 certificates via Certbot
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot certonly --standalone \
  --agree-tos --non-interactive -m security@acme-corp.com \
  -d mail.acme-corp.com -d mx1.acme-corp.com -d mta-sts.acme-corp.com -d autoconfig.acme-corp.com

# Auto-reload Nginx, Postfix & Dovecot on renewal
sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-alphanova.sh <<'EOF'
#!/usr/bin/env bash
systemctl reload nginx postfix dovecot
EOF
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-alphanova.sh
sudo certbot renew --dry-run
```

---

### Stage 03: PostgreSQL 16 (Multi-Tenant RLS), PgBouncer, Redis 7 & S3 WORM Store

```bash
# 3.1 Install PostgreSQL 16, PgBouncer & Redis 7
sudo apt-get install -y postgresql-16 postgresql-contrib-16 pgbouncer redis-server

# 3.2 Create database & least-privilege roles (migrator vs runtime RLS-enforced app role)
sudo -u postgres psql <<'SQL'
CREATE ROLE alphanova_migrator WITH LOGIN PASSWORD '<STRONG_MIGRATOR_PASS>';
CREATE ROLE alphanova_app      WITH LOGIN PASSWORD '<STRONG_APP_PASS>' NOSUPERUSER NOBYPASSRLS;
CREATE DATABASE alphanova_mail OWNER alphanova_migrator ENCODING 'UTF8';
\c alphanova_mail
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;
GRANT CONNECT ON DATABASE alphanova_mail TO alphanova_app;
GRANT USAGE ON SCHEMA public TO alphanova_app;
ALTER DEFAULT PRIVILEGES FOR ROLE alphanova_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO alphanova_app;
SQL

# 3.3 Harden Redis 7 (loopback only + ACL password)
sudo sed -i 's/^bind .*/bind 127.0.0.1 ::1/' /etc/redis/redis.conf
echo "user alphanova on >$(openssl rand -hex 24) ~* &* +@all" | sudo tee -a /etc/redis/redis.conf
sudo systemctl restart redis-server

# 3.4 Provision Encrypted S3 MIME Bucket & 7-Year Compliance WORM Bucket (AWS CLI / MinIO)
aws s3api create-bucket --bucket alphanova-mime-prod --region us-east-1
aws s3api put-bucket-encryption --bucket alphanova-mime-prod \
  --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"aws:kms"}}]}'

aws s3api create-bucket --bucket alphanova-worm-journal-prod --region us-east-1 --object-lock-enabled-for-bucket
aws s3api put-object-lock-configuration --bucket alphanova-worm-journal-prod \
  --object-lock-configuration '{"ObjectLockEnabled":"Enabled","Rule":{"DefaultRetention":{"Mode":"COMPLIANCE","Years":7}}}'
```

> **Schema Migration**: Export the complete multi-tenant PostgreSQL 16 RLS schema directly from the app at **`Blueprint → 03. Data & SQL Schema`** and execute it as `alphanova_migrator` via `psql`.

---

### Stage 04: Postfix MTA, Dovecot IMAP4rev2/LMTP, Rspamd & ClamAV

```bash
# 4.1 Install full open-standards mail stack
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y \
  postfix postfix-pgsql dovecot-core dovecot-imapd dovecot-lmtpd dovecot-sieve dovecot-pgsql \
  rspamd clamav-daemon

# 4.2 Generate 2048-bit RSA DKIM signing keypair for Rspamd
sudo install -d -m 750 -o _rspamd -g _rspamd /var/lib/rspamd/dkim
sudo rspamadm dkim_keygen -s dkim2026 -b 2048 -d acme-corp.com \
  -k /var/lib/rspamd/dkim/acme-corp.com.dkim2026.key | sudo tee /var/lib/rspamd/dkim/acme-corp.com.dkim2026.pub
sudo chown -R _rspamd:_rspamd /var/lib/rspamd/dkim
sudo chmod 600 /var/lib/rspamd/dkim/*.key
```

Key `/etc/postfix/main.cf` production hardening directives:

```ini
myhostname = mx1.acme-corp.com
mydomain = acme-corp.com
inet_interfaces = all
smtpd_tls_cert_file = /etc/letsencrypt/live/mail.acme-corp.com/fullchain.pem
smtpd_tls_key_file = /etc/letsencrypt/live/mail.acme-corp.com/privkey.pem
smtpd_tls_security_level = may
smtpd_tls_mandatory_protocols = >=TLSv1.2
smtp_tls_security_level = dane
smtpd_relay_restrictions = permit_mynetworks, permit_sasl_authenticated, defer_unauth_destination
smtpd_milters = inet:127.0.0.1:11332
non_smtpd_milters = inet:127.0.0.1:11332
milter_default_action = accept
virtual_transport = lmtp:unix:private/dovecot-lmtp
```

Enable Submission (`587` STARTTLS) and SMTPS (`465` implicit TLS) in `/etc/postfix/master.cf` with `smtpd_tls_security_level=encrypt` and Dovecot SASL (`smtpd_sasl_type=dovecot`), then restart all mail daemons:

```bash
sudo postfix check
sudo systemctl enable --now postfix dovecot rspamd clamav-daemon
```

---

### Stage 05: OpenSearch Full-Text Index & Async Event Workers (Kafka / Redpanda)

Deploy OpenSearch 2.x and Redpanda (Kafka-compatible event broker) bound exclusively to loopback/private VLAN via Docker Compose (`/opt/alphanova/infra/docker-compose.yml`):

```yaml
services:
  opensearch:
    image: opensearchproject/opensearch:2.17.1
    container_name: alphanova-opensearch
    environment:
      - discovery.type=single-node
      - "OPENSEARCH_JAVA_OPTS=-Xms2g -Xmx2g"
      - OPENSEARCH_INITIAL_ADMIN_PASSWORD=${OPENSEARCH_ADMIN_PASSWORD}
    ports:
      - "127.0.0.1:9200:9200"
    volumes:
      - opensearch-data:/usr/share/opensearch/data
    restart: unless-stopped

  redpanda:
    image: redpandadata/redpanda:v24.2.8
    container_name: alphanova-redpanda
    command:
      - redpanda start --smp 2 --memory 2G --overprovisioned
      - --kafka-addr internal://0.0.0.0:9092
      - --advertise-kafka-addr internal://127.0.0.1:9092
    ports:
      - "127.0.0.1:9092:9092"
    volumes:
      - redpanda-data:/var/lib/redpanda/data
    restart: unless-stopped

volumes:
  opensearch-data:
  redpanda-data:
```

```bash
sudo docker compose -f /opt/alphanova/infra/docker-compose.yml up -d
# Create production event topics
docker exec alphanova-redpanda rpk topic create mail.inbound mail.outbound audit.events dlp.alerts -p 6
```

---

### Stage 06: Cryptographic Secrets, OIDC / Passkey SSO & Instant Revocation

Create a dedicated system service user and locked-down environment file (`/etc/alphanova/alphanova.env`):

```bash
sudo useradd --system --home /opt/alphanova --shell /usr/sbin/nologin alphanova
sudo install -d -m 750 -o root -g alphanova /etc/alphanova

sudo tee /etc/alphanova/alphanova.env <<EOF
NODE_ENV=production
PORT=3000
APP_URL=https://mail.acme-corp.com

# Auth & Directory Bootstrap
SESSION_SIGNING_KEY=$(openssl rand -hex 32)
ALPHANOVA_SUPERADMIN_PASSWORD=<STRONG_SUPERADMIN_PASS>
ALPHANOVA_MAILBOX_PASSWORD=<STRONG_DEFAULT_MAILBOX_PASS>

# Database & Cache (Private VLAN)
DATABASE_URL=postgresql://alphanova_app:<STRONG_APP_PASS>@127.0.0.1:6432/alphanova_mail?sslmode=require
REDIS_URL=redis://alphanova:<REDIS_ACL_PASS>@127.0.0.1:6379

# Multi-Model AI Engine API Gateway (configure one or more)
GEMINI_API_KEY=<YOUR_GEMINI_API_KEY>
ANTHROPIC_API_KEY=<OPTIONAL_CLAUDE_API_KEY>
OPENAI_API_KEY=<OPTIONAL_OPENAI_API_KEY>
LLAMA_API_KEY=<OPTIONAL_GROQ_TOGETHER_OR_OPENROUTER_KEY>
CUSTOM_LLM_API_KEY=<OPTIONAL_CUSTOM_LLM_KEY>
EOF

sudo chown root:alphanova /etc/alphanova/alphanova.env
sudo chmod 640 /etc/alphanova/alphanova.env
```

---

### Stage 07: Production SPA Build, Express API Server & Hardened Systemd Service

```bash
# 7.1 Clone pinned release tag, install deterministic dependencies & build Vite SPA
sudo install -d -o deploy -g deploy /opt/alphanova/app
git clone --branch v2.5.0 https://github.com/acme-corp/alphanova-mail.git /opt/alphanova/app
cd /opt/alphanova/app
npm ci
npm run lint
npm run build
sudo chown -R alphanova:alphanova /opt/alphanova/app

# 7.2 Create hardened systemd unit
sudo tee /etc/systemd/system/alphanova-api.service <<'EOF'
[Unit]
Description=AlphaNova Mail Control Plane, Webmail & Multi-Model AI Gateway
After=network-online.target postgresql.service redis-server.service
Wants=network-online.target

[Service]
Type=simple
User=alphanova
Group=alphanova
WorkingDirectory=/opt/alphanova/app
EnvironmentFile=/etc/alphanova/alphanova.env
ExecStart=/usr/bin/npx tsx server.ts
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/opt/alphanova/app
LimitNOFILE=65535

[Install]
WantedBy=multi-user.target
EOF

# 7.3 Enable, start & verify loopback listener on 127.0.0.1:3000
sudo systemctl daemon-reload
sudo systemctl enable --now alphanova-api
sudo systemctl status alphanova-api --no-pager
curl -sf http://127.0.0.1:3000/api/auth/status | jq .
```

---

### Stage 08: Nginx Reverse Proxy, TLS 1.3 Termination & MTA-STS Policy Host

```bash
sudo apt-get install -y nginx
```

Create `/etc/nginx/sites-available/alphanova-mail.conf`:

```nginx
# Redirect HTTP -> HTTPS
server {
    listen 80;
    listen [::]:80;
    server_name mail.acme-corp.com mta-sts.acme-corp.com autoconfig.acme-corp.com;
    return 301 https://$host$request_uri;
}

# Primary Enterprise Webmail, Admin Console & API Gateway
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name mail.acme-corp.com;

    ssl_certificate     /etc/letsencrypt/live/mail.acme-corp.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mail.acme-corp.com/privkey.pem;
    ssl_protocols TLSv1.3 TLSv1.2;
    ssl_prefer_server_ciphers off;

    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    client_max_body_size 35M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 120s;
    }
}

# RFC 8461 MTA-STS Policy Host
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name mta-sts.acme-corp.com;

    ssl_certificate     /etc/letsencrypt/live/mail.acme-corp.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mail.acme-corp.com/privkey.pem;
    ssl_protocols TLSv1.3 TLSv1.2;

    location = /.well-known/mta-sts.txt {
        default_type text/plain;
        return 200 "version: STSv1\nmode: enforce\nmx: mx1.acme-corp.com\nmax_age: 604800\n";
    }
}
```

Enable and verify TLS 1.3 + MTA-STS:

```bash
sudo ln -sf /etc/nginx/sites-available/alphanova-mail.conf /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx

curl -sfI https://mail.acme-corp.com | grep -iE "HTTP/|strict-transport-security"
curl -sf https://mta-sts.acme-corp.com/.well-known/mta-sts.txt
```

---

### Stage 09: Prometheus/Alertmanager Observability & pgBackRest S3 PITR Backups

```bash
# Install Prometheus exporters & pgBackRest
sudo apt-get install -y prometheus-node-exporter prometheus-postgres-exporter pgbackrest

# Configure pgBackRest continuous WAL archiving to off-site encrypted S3
sudo tee /etc/pgbackrest/pgbackrest.conf <<'EOF'
[global]
repo1-type=s3
repo1-s3-bucket=alphanova-pg-dr-backups
repo1-s3-region=us-west-2
repo1-s3-endpoint=s3.us-west-2.amazonaws.com
repo1-cipher-type=aes-256-cbc
repo1-cipher-pass=<STRONG_BACKUP_PASSPHRASE>
repo1-retention-full=14
start-fast=y

[alphanova_main]
pg1-path=/var/lib/postgresql/16/main
EOF

# Initialize stanza and run initial full encrypted base backup
sudo -u postgres pgbackrest --stanza=alphanova_main stanza-create
sudo -u postgres pgbackrest --stanza=alphanova_main --type=full backup
sudo -u postgres pgbackrest --stanza=alphanova_main info
```

Key SLO alerts to monitor in Prometheus/Alertmanager:
- Postfix active/deferred queue depth `> 500` for `5m`
- TLS certificate expiry `< 14 days`
- PostgreSQL replication lag `> 5s` or PgBouncer pool saturation `> 85%`
- Dovecot IMAP authentication failures spike (brute-force anomaly)

---

### Stage 10: Zero-Downtime Migration, Deliverability Smoke Tests & Production Cutover

```bash
# 10.1 Pre-cutover bulk mailbox sync from legacy IMAP (Microsoft 365 / Google Workspace / Dovecot)
imapsync \
  --host1 legacy-imap.example.com --ssl1 --user1 user@acme-corp.com --passfile1 /root/.legacy.pass \
  --host2 mx1.acme-corp.com       --ssl2 --user2 user@acme-corp.com --passfile2 /root/.alphanova.pass \
  --automap --syncinternaldates --useuid

# 10.2 Live TLS 1.3 SMTP submission & SPF/DKIM/DMARC smoke test via swaks
swaks --to external-verify@gmail.com \
  --from claire.vance@acme-corp.com \
  --server mx1.acme-corp.com --port 587 --tls \
  --auth LOGIN --auth-user claire.vance@acme-corp.com \
  --header "Subject: AlphaNova Production Deliverability Verification" \
  --body "Automated TLS 1.3 + SPF + 2048-bit DKIM + DMARC verification."

# 10.3 Cut over authoritative MX record to mx1.acme-corp.com (priority 10)
# 10.4 Run final incremental delta imapsync after MX propagation completes
# 10.5 Monitor live mail logs & keep 5-minute DNS MX rollback script ready
sudo journalctl -fu postfix dovecot rspamd alphanova-api
```

---

### Stage 11: Windows Native App, Android Native App & Multi-Model AI Verification

Every end-user and administrator can download pre-configured native client installers directly from **`Windows & Android Apps → Installers & Auto-Config`**:

1. **Windows Native Client (`AlphaNova Express — Outlook Express Edition`)**:
   ```powershell
   # Build signed Windows 10/11 x64 Native Desktop Installer (.MSI / .EXE)
   pwsh -ExecutionPolicy Bypass -File ./Build-AlphaNovaExpress-Win64.ps1
   cd ./AlphaNovaExpress-Win64 && npm install && npm run dist:msi

   # Or import classic Outlook Express / Windows Mail IMAP+SMTP profile
   reg import ./OutlookExpress-acme-corp.com.reg
   ```
2. **Host RFC Autoconfig XML** at `https://autoconfig.acme-corp.com/mail/config-v1.1.xml` (downloaded directly from the app) for automatic desktop client discovery.
3. **Android Native Mobile App (`Kotlin + Jetpack Compose Material 3`)**:
   ```bash
   # Compile signed Android APK & Play Store App Bundle
   cd android-app && ./gradlew assembleRelease bundleRelease

   # Push zero-touch enterprise configuration via Android Enterprise MDM JSON
   # Or deep-link provision a device:
   adb shell am start -a android.intent.action.VIEW \
     -d "alphanova://provision?email=claire.vance%40acme-corp.com&domain=acme-corp.com&imap=mx1.acme-corp.com:993&smtp=smtp.acme-corp.com:587"
   ```
4. **Verify Multi-Model AI Engine API Gateway**:
   - Sign in as Super Admin (`claire.vance@acme-corp.com`), open **Admin → SaaS Engine → Manage AI Engine APIs** (or click the AI Engine selector in Webmail), click **Test API** on each configured provider (`Gemini`, `Claude`, `ChatGPT`, `Llama`, or local `Ollama`), and confirm **Auto-Failover to Google Gemini** is active.

---

## 4. Repository Structure & NPM Scripts

```text
├── .env.example                          # Environment & Multi-Model AI secret template
├── README.md                             # Complete Architecture & Production Deployment Guide
├── index.html                            # SPA entry point & metadata
├── metadata.json                         # Platform capability manifest
├── package.json                          # Runtime dependencies & NPM scripts
├── server.ts                             # Express 4 API, Scrypt Auth, RBAC & Multi-Model AI Gateway
├── vite.config.ts                        # Vite 8 + Tailwind CSS 4 build configuration
├── public/                               # Static PWA manifest, service worker & assets
└── src/
    ├── App.tsx                           # Root shell, navigation, polling, white-label & toast engine
    ├── index.css                         # Tailwind v4 theme tokens, accent presets & receipt animations
    ├── types.ts                          # Domain models (Mail, Calendar, Tasks, SaaS, AI, Native Apps)
    ├── components/
    │   ├── ProductLandingPage.tsx        # Animated SaaS Sales Deck, Capacity Pricing Calculator & Footer
    │   ├── MailboxAuthScreen.tsx         # White-labeled Login, Registration & Password Reset Console
    │   ├── MailView.tsx                  # 3-Pane Webmail, RFC 3798 Receipts, AI Summary & Quick Category
    │   ├── ComposeModal.tsx              # Rich Composer, Signatures, Templates, DLP & Scheduled Send
    │   ├── NativeAppsStudioView.tsx      # Windows Outlook Express Edition & Android Material 3 Client
    │   ├── AiEnginesManagerModal.tsx     # Multi-Model AI Engine API Studio & Live Latency Tester
    │   ├── AdminConsoleView.tsx          # Enterprise Admin Console (Domains, RBAC, DLP, Message Trace)
    │   ├── SaasEngineSection.tsx         # 26-Module Domain Entitlements, White-Label & Footer Editor
    │   ├── BlueprintView.tsx             # 5-Tab PRD, Mermaid Architecture, SQL Schema, Manual & README
    │   ├── CalendarView.tsx              # CalDAV Multi-Calendar & Scheduling Workspace
    │   ├── ContactsView.tsx              # CardDAV Directory & Address Book
    │   ├── TasksView.tsx                 # Tasks & Gantt Timeline Workspace
    │   ├── MailSettingsPanel.tsx         # Mail Preferences, Rules, Signatures & Offline Sync Controls
    │   ├── MailboxAnalyticsSection.tsx   # Recharts Telemetry & Quota Analytics
    │   └── MermaidDiagram.tsx            # Interactive Mermaid v12 Architecture Renderer
    ├── data/
    │   ├── blueprintData.ts              # Master PRD, ADRs, Mermaid Diagrams & PostgreSQL 16 RLS SQL
    │   ├── deploymentManualData.ts       # 11-Stage (48-Step) Ubuntu 24.04 Production Runbook
    │   ├── githubReadmeData.ts           # In-App Installation Guides & Copyable README Generator
    │   └── seedData.ts                   # Multi-Tenant Directory, Mailboxes, Calendars & Policies
    └── utils/
        ├── aiEnginesClient.ts            # Multi-Model AI Gateway client SDK
        ├── authClient.ts                 # Session, RBAC & 1-Click Switchover client
        ├── blueprintPdfExport.ts         # Bookmarked PDF & Markdown Blueprint exporter
        ├── mailboxDlp.ts                 # Document Classification & Outbound DLP evaluator
        ├── mailboxExport.ts              # eDiscovery EML / MBOX / JSON / PDF exporter
        ├── offlineMailboxSync.ts         # IndexedDB offline caching & PWA sync engine
        ├── quickCategoryClient.ts        # AI Quick Category thread classifier client
        ├── readReceiptService.ts         # RFC 3798 MDN tracking & polling service
        ├── saasEngine.ts                 # 26-Module per-domain entitlement engine
        ├── searchIndex.ts                # Full-text fuzzy client search index
        ├── threadSummaryClient.ts        # Multi-Model AI Thread Summarization client
        └── whiteLabelEngine.ts           # @domain white-label resolver & footer persistence
```

### Available NPM Scripts

| Script | Command | Description |
| --- | --- | --- |
| `npm run dev` | `tsx server.ts` | Start full-stack Express API + Vite dev middleware on port `3000` |
| `npm run lint` | `tsc --noEmit` | Run strict TypeScript type-checking across frontend and backend |
| `npm run build` | `vite build` | Compile optimized production frontend bundle into `dist/` |
| `npm start` | `node server.ts` | Run production server on port `3000` |
| `npm run preview` | `vite preview` | Preview built static frontend bundle |
| `npm run clean` | `rm -rf dist server.js` | Clean compiled build artifacts |
