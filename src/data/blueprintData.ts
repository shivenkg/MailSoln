import { buildDeploymentManualMarkdown } from './deploymentManualData';
import { GITHUB_README_MARKDOWN } from './githubReadmeData';

export interface ArchitectureDecision {
  topic: string;
  selection: string;
  alternative: string;
  rationale: string;
}

export interface TargetSegment {
  segment: string;
  seatRange: string;
  primaryPain: string;
  buyingTrigger: string;
  deploymentModel: string;
}

export interface PersonaProfile {
  name: string;
  role: string;
  organization: string;
  goals: string[];
  frustrations: string[];
  primaryModules: string;
}

export interface UserJourney {
  id: string;
  title: string;
  actor: string;
  trigger: string;
  steps: string[];
  successOutcome: string;
}

export interface RequirementGroup {
  category: 'Functional' | 'Non-Functional';
  domain: string;
  requirements: string[];
}

export interface MoscowItem {
  priority: 'Must Have' | 'Should Have' | 'Could Have' | 'Won’t Have (V1)';
  module: string;
  capabilities: string;
  milestone: string;
}

export interface RoadmapPhase {
  phase: string;
  timeline: string;
  focus: string;
  deliverables: string[];
  exitGate: string;
}

export interface CompetitorRow {
  dimension: string;
  alphanova: string;
  exchange: string;
  workspace: string;
}

export interface PricingTier {
  name: string;
  audience: string;
  priceMonthly: string;
  mailboxQuota: string;
  compliance: string;
  sla: string;
}

export interface ArchitectureDiagramSpec {
  id: string;
  title: string;
  subtitle: string;
  mermaid: string;
  explanation: string[];
}

export const TARGET_SEGMENTS: TargetSegment[] = [
  {
    segment: 'Regulated Mid-Market & Enterprise',
    seatRange: '250 – 5,000 seats',
    primaryPain: 'Escalating M365 E5 / Workspace Enterprise Plus fees just to unlock DLP, journaling, and legal hold.',
    buyingTrigger: 'Annual renewal shock or SOC 2 / ISO 27001 / FINRA 4511 compliance audit.',
    deploymentModel: 'Multi-Tenant Sovereign SaaS (Regional Data Pinning)',
  },
  {
    segment: 'Sovereign & Critical Infrastructure',
    seatRange: '1,000 – 25,000+ seats',
    primaryPain: 'Inability to run modern collaborative email in private clouds, sovereign EU regions, or air-gapped VPCs.',
    buyingTrigger: 'GDPR / NIS2 / DORA sovereignty mandates or Exchange Server SE decommissioning.',
    deploymentModel: 'Dedicated Kubernetes VPC / Sovereign On-Premises',
  },
  {
    segment: 'High-Growth Technology & SaaS',
    seatRange: '50 – 500 seats',
    primaryPain: 'Opaque spam filtering, slow deliverability diagnostics, and lack of programmable APIs for mailbox lifecycle.',
    buyingTrigger: 'Multi-brand domain expansion, SCIM automation needs, and predictable per-seat TCO.',
    deploymentModel: 'Multi-Tenant Cloud SaaS',
  },
  {
    segment: 'Managed Service Providers (MSPs)',
    seatRange: '5,000 – 50,000 managed seats',
    primaryPain: 'Fragmented single-tenant admin portals and thin resale margins on hyperscaler bundles.',
    buyingTrigger: 'Unified multi-tenant super-admin console with delegated RBAC and automated billing metering.',
    deploymentModel: 'White-Label Multi-Tenant SaaS',
  },
];

export const PERSONAS: PersonaProfile[] = [
  {
    name: 'Claire Vance',
    role: 'VP of Infrastructure / Enterprise IT Administrator',
    organization: '4,200-seat Global Manufacturing & Tech Enterprise',
    goals: [
      'Migrate off legacy Exchange/M365 with zero lost mail and verified SPF/DKIM/DMARC.',
      'Automate joiner/mover/leaver mailbox provisioning via Entra ID SCIM 2.0.',
      'Operate multi-region HA with predictable per-mailbox storage costs.',
    ],
    frustrations: [
      'Delayed message trace logs when executives ask why an external invoice bounced.',
      'Paying E5 uplift fees across all 4,200 seats when only 400 require WORM archiving.',
    ],
    primaryModules: 'Admin Console, Custom Domains & DNS, Message Trace, SCIM Sync',
  },
  {
    name: 'Marcus Chen',
    role: 'Chief Information Security Officer (CISO)',
    organization: 'Regulated Enterprise Security Office',
    goals: [
      'Enforce phishing-resistant FIDO2 passkeys and eliminate legacy IMAP Basic Auth.',
      'Prove strict tenant isolation (PostgreSQL RLS + KMS) and MTA-STS TLS 1.3 during audits.',
      'Rapidly quarantine BEC spoofing campaigns and inspect cryptographic headers.',
    ],
    frustrations: [
      'Black-box threat scoring with no raw SPF/DKIM/DMARC or quarantine release audit trail.',
      'Inability to revoke active mobile IMAP tokens within seconds of a compromised laptop.',
    ],
    primaryModules: 'Security & DLP Policies, Quarantine Queue, Immutable Audit Logs',
  },
  {
    name: 'Elena Rostova',
    role: 'Chief Financial Officer / Executive Knowledge Worker',
    organization: 'Executive Leadership & Finance',
    goals: [
      'Triage high-volume threaded email quickly across desktop webmail and mobile.',
      'Delegate calendar management, book boardrooms, and convert emails to tracked follow-ups.',
      'Schedule executive memos and retract accidental sends via Undo Send.',
    ],
    frustrations: [
      'Cluttered webmail interfaces with sluggish full-text search across 10+ years of archives.',
      'Broken conversation threading and unreliable external attachment previews.',
    ],
    primaryModules: 'Webmail, Calendar & Resource Rooms, Contacts GAL, Tasks',
  },
  {
    name: 'Hannah Lindholm',
    role: 'General Counsel & Compliance Officer',
    organization: 'Legal & Regulatory Compliance',
    goals: [
      'Place instant Litigation Holds on custodial mailboxes without alerting custodians.',
      'Guarantee 7-year immutable WORM journaling and export verifiable EML/PST eDiscovery sets.',
    ],
    frustrations: [
      'Disjointed third-party archiving appliances that drop drafts or break thread chains.',
    ],
    primaryModules: 'Legal Hold Governance, Retention Policies, eDiscovery & Audit Log',
  },
];

export const USER_JOURNEYS: UserJourney[] = [
  {
    id: 'jrn-1',
    title: '01. Tenant Onboarding & Cryptographic Domain Verification',
    actor: 'Enterprise IT Admin',
    trigger: 'Organization provisions a new AlphaNova tenant and adds acme-corp.com.',
    steps: [
      'Control Plane generates tenant UUID, dedicated KMS encryption key, and PostgreSQL RLS context.',
      'Admin registers custom domain; platform generates MX, SPF, 2048-bit RSA DKIM selector, DMARC p=reject, MTA-STS, and TLS-RPT records.',
      'Admin publishes DNS records at registrar and clicks Verify DNS; Go DNS resolver validates propagation and activates Postfix virtual transport map.',
      'Admin enables SCIM 2.0 sync or provisions initial mailboxes with quotas and FIDO2 passkey enforcement.',
    ],
    successOutcome: 'Domain passes 100% SPF/DKIM/DMARC alignment and begins receiving TLS 1.3 mail in < 10 minutes.',
  },
  {
    id: 'jrn-2',
    title: '02. Executive Daily Triage, Scheduled Send & Task Conversion',
    actor: 'Executive Knowledge Worker',
    trigger: 'User authenticates via OIDC Passkey and opens AlphaNova Webmail.',
    steps: [
      'Reads threaded architecture review email and expands Verified TLS header inspector (SPF/DKIM/DMARC Pass).',
      'Clicks Add to Tasks to spawn a linked follow-up in CalDAV VTODO without losing thread context.',
      'Composes board response with rich formatting, attaches encrypted PDF, selects signature, and triggers Send.',
      'Notices a typo during the 5-second Undo Send window, recalls message cleanly before SMTP egress, fixes it, and schedules delivery for Monday 8:00 AM.',
    ],
    successOutcome: 'Zero premature outbound errors; full mail-to-task traceability across web and mobile.',
  },
  {
    id: 'jrn-3',
    title: '03. Threat Quarantine Inspection & Admin Release',
    actor: 'CISO / Security Administrator',
    trigger: 'Partner customs manifest fails DKIM body-hash due to upstream gateway footer and enters Quarantine.',
    steps: [
      'Postfix + Rspamd flags DKIM mismatch, stores raw MIME in encrypted S3 quarantine prefix, and emits event to Kafka.',
      'Admin opens Message Trace, filters by Quarantined, inspects source IP, TLS version, and SPF/DKIM/DMARC results.',
      'Admin distinguishes legitimate logistics email from concurrent BEC lookalike spoof; purges spoof and clicks Release to Inbox on legitimate message.',
      'Control plane delivers released MIME via Dovecot LMTP into recipient Inbox and appends an immutable QUARANTINE_RELEASED entry to Audit Logs.',
    ],
    successOutcome: 'False positive resolved in < 60 seconds with full SOC 2 evidentiary trail.',
  },
  {
    id: 'jrn-4',
    title: '04. SaaS Engine Domain-Wise 26-Module Entitlement & Super Admin 1-Click Mailbox Switchover',
    actor: 'Platform Super Admin',
    trigger: 'Super Admin configures per-domain feature entitlements in the SaaS Engine and performs a 1-click troubleshooting login into a user mailbox.',
    steps: [
      'Super Admin opens the SaaS Engine (visible exclusively to Super Admin; hidden from Tenant Admins) and selects a specific verified domain (e.g., ops.acme-corp.com) to customize its 26-module entitlement matrix across Webmail, AI & Search, Security & DLP, Compliance, Identity & RBAC, and Collaboration.',
      'Applies a preset or toggles granular features (e.g., Gemini AI Thread Summarization, Document Classification & DLP Enforcement, WORM Journaling, or CalDAV Room Booking) with real-time license validity and seat-cap enforcement.',
      'Triggers 1-Click Mailbox Switchover from the top header switcher, avatar hover menu, or Users & Mailboxes directory table to seamlessly authenticate into any user mailbox across tenants without password resets.',
      'Inspects the target user’s gender-tailored SVG mailbox avatar, verifies domain-scoped feature availability, and clicks Return to Super Admin in 1 click while all switchover events are recorded in the immutable Audit Log.',
    ],
    successOutcome: 'Zero-friction multi-tenant support and per-domain commercial feature governance with 100% audit accountability.',
  },
  {
    id: 'jrn-5',
    title: '05. Product Landing & Sales Deck, SaaS Pricing Simulator, Editable Company Footer & Domain-Based Mailbox White-Labeling',
    actor: 'Prospective Buyer / Customer Domain User / Platform Super Admin',
    trigger: 'Unauthenticated visitor opens AlphaNova Mail (starts on Product Landing Page by default), models SaaS pricing, and authenticates into a domain-white-labeled mailbox.',
    steps: [
      'Visitor lands on the animated Sales & Marketing Deck Product Landing Page by default, explores interactive product story slides, and uses the live SaaS Pricing & Flexible Capacity Calculator to adjust user seats (10–25,000), per-mailbox storage quota (25 GB / 50 GB / 100 GB / 250 GB / 500 GB with pooled TB total), and Monthly vs. 15%-discounted Annual billing.',
      'Visitor enters their email address in the embedded Login Console; the platform automatically resolves the @domain against the Domain White-Label Registry (e.g., acme-corp.com, northstarfin.com, kestrelbio.eu) and dynamically renders the customer’s brand name, tagline, accent color, and custom SVG/uploaded logo.',
      'Customer can click White-Label by @domain on the landing login card or inside the authenticated mailbox Avatar Menu to suggest or apply their organization’s custom brand name and logo (custom upload, image URL, or SVG emblem preset) for their mailbox domain.',
      'Super Admin manages the Landing Page Footer & Company Profile (company logo, brand name, headquarters, regional offices, sales/support emails, phone, compliance badges, and copyright) from the SaaS Engine, and can toggle off the Product Landing Page for existing customers so returning tenants go straight to the dedicated login console.',
    ],
    successOutcome: 'Seamless self-service SaaS conversion, customizable corporate footer governance, and instant per-domain white-labeled mailbox identity.',
  },
  {
    id: 'jrn-6',
    title: '06. End-User Access via Windows Native (Outlook Express Edition), Android Native App & Multi-Model AI Gateway',
    actor: 'End-User Knowledge Worker / Platform Super Admin',
    trigger: 'End-user switches to Windows Native (Outlook Express Edition) or Android Native Mobile App and runs AI Thread Summarization across Gemini, Claude, ChatGPT, or Llama LLMs.',
    steps: [
      'End-user clicks the Windows & Android Apps quick-launch button in the top workspace bar (or selects Native Apps from the Avatar Workspace Options menu) to open the Native Applications Studio.',
      'In Windows Native (AlphaNova Express — Outlook Express Edition), the user navigates the classic 3-pane desktop layout (Menu Bar, Tactile Action Toolbar, IMAP Folders Tree + Quick Contacts pane, Upper Message Grid, and Lower Reading Pane with RFC 5322 / SPF / DKIM header inspector), replies inline, and triggers F5 Send/Receive sync.',
      'In Android Native (AlphaNova Mail for Android — Material 3), the user interacts with the Android smartphone client (Material 3 Search Bar, Navigation Drawer, Filter Chips, Conversation Reader, 1-Tap AI Mobile Digest, CalDAV Schedule, CardDAV Directory, and Bottom Navigation) or runs both Windows and Android clients side-by-side in real time.',
      'User or Admin opens the Multi-Model AI Engine API Studio to register, test, and route AI Thread Summarization and Quick Category triage across Google Gemini (@google/genai), Anthropic Claude, OpenAI ChatGPT, Meta Llama LLMs (Groq, Together AI, OpenRouter, or local Ollama/vLLM), or custom OpenAI-compatible endpoints, and downloads pre-configured Windows .REG / Autoconfig XML / Win64 MSI builder and Android Kotlin Jetpack Compose source & MDM packages.',
    ],
    successOutcome: 'Native desktop and mobile end-user productivity with multi-provider AI resilience and 1-click enterprise client provisioning.',
  },
];

export const REQUIREMENTS_MATRIX: RequirementGroup[] = [
  {
    category: 'Functional',
    domain: 'Mail Transport & Standards (RFC 5321/5322/9051)',
    requirements: [
      'Inbound SMTP (port 25) and authenticated Submission (port 587/465) with zero open-relay enforcement.',
      'Full SPF, DKIM (automated 90-day 2048-bit RSA/Ed25519 rotation), DMARC, MTA-STS, and TLS-RPT.',
      'IMAP4rev2 with IDLE push, QRESYNC, Sieve server-side filters, quotas, aliases, shared mailboxes, and distribution lists.',
    ],
  },
  {
    category: 'Functional',
    domain: 'Webmail, Adaptive Hover UX & Unified Collaboration',
    requirements: [
      'Responsive 3-pane desktop/tablet/mobile webmail with conversation threading, rich compose, signatures, scheduled send, 5-second undo send, message recall, and print/PDF export with optional user bookmarks.',
      'Adaptive hover UI: enclosed toolbar and header action buttons display only their icon by default and smoothly slide their text label out on the left side of the icon on mouse hover; hovering over user avatars reveals comprehensive profile and governance menus.',
      'Role-gated floating workspace sidemenu rail (visible exclusively to Super Admin and Tenant Admin users, with full module titles and descriptions always displayed) plus auto-fitting window minimize/restore and dual Light/Dark accent color themes.',
      'Gender-aware bespoke SVG mailbox avatars dynamically generated from each user’s full name and gender selection (Female, Male, Non-Binary, Prefer not to say) across the directory, thread headers, and account switchers.',
      'CalDAV shared calendars & resource room booking, CardDAV Global Address List (GAL), linked VTODO task management, and Gemini AI thread summarization & quick folder categorization.',
    ],
  },
  {
    category: 'Functional',
    domain: 'SaaS Engine, Multi-Tenant Administration & Compliance',
    requirements: [
      'SaaS Commercial & Domain Entitlement Engine (Super Admin exclusive) governing seat caps, license validity windows, and all 26 platform capabilities on a per-domain basis across 6 functional categories.',
      'Super Admin 1-Click Mailbox Switchover enabling instant passwordless impersonation into any user mailbox across tenants with a 1-click Return to Super Admin action and immutable SUPERADMIN_MAILBOX_SWITCHOVER audit logging.',
      'Delegated RBAC (Super Admin, Tenant Admin, Security Auditor, Member) with domain-scoped administrative boundaries, DNS access levels, and per-mailbox protocol & DLP document classification overrides.',
      'Real-time Message Trace, Quarantine Release/Purge, DLP outbound scanning, WORM 7-year compliance journaling, Legal Hold, and automated 80%/90%/100% mailbox quota alerting.',
    ],
  },
  {
    category: 'Functional',
    domain: 'Product Landing Deck, Interactive SaaS Pricing, Domain White-Labeling & Multi-Model AI Engine API Gateway',
    requirements: [
      'Animated Sales & Marketing Deck Product Landing Page displayed as the default initial experience for unauthenticated visitors, featuring an embedded mailbox Login / First-Time Password Setup / Recovery console and a Super Admin toggle to switch off the landing page for existing customers.',
      'Interactive SaaS Pricing & Flexible Capacity Calculator allowing buyers to model SaaS plan tiers (Growth, Enterprise Business, Enterprise Sovereign), seat counts (10–25,000 users), per-mailbox storage quotas (25 GB, 50 GB, 100 GB, 250 GB, or 500 GB with real-time total TB storage pool calculation), and Monthly vs. Annual (15% discount) billing cycles.',
      'SaaS Admin editable Landing Page Footer & Company Profile allowing Super Admin to customize the corporate footer logo (file upload, URL, or vector preset), legal company name, tagline, headquarters address, regional offices, sales/support contacts, compliance attestations, and copyright notice.',
      'Domain-Based Customer Mailbox White-Labeling resolving each mailbox’s @domain to apply the customer-suggested logo and brand name across the login screen and authenticated webmail header, complete with customer self-service suggestion modals and Super Admin Domain White-Label Studio governance.',
      'Multi-Model AI Engine API Gateway allowing operators and users to add, test, and route AI Thread Summarization and Quick Category folder triage across Google Gemini (@google/genai), Anthropic Claude (/v1/messages), OpenAI ChatGPT (/v1/chat/completions), Meta Llama LLMs (Groq, Together AI, OpenRouter, or self-hosted Ollama / vLLM), and custom OpenAI-compatible endpoints with automatic Gemini failover.',
      'Windows Native Desktop Application (AlphaNova Express — Outlook Express Edition) & Android Native Mobile Application (Material 3 / Jetpack Compose) for end-user email access, featuring classic 3-pane Outlook Express desktop mail workflow, interactive Android smartphone native client, live IMAPS 993 / SMTP 587 / JMAP sync, inline AI thread summarization, and 1-click downloadable Windows .REG / Autoconfig XML / Win64 Packager and Android Kotlin Compose project / MDM provisioning bundles.',
    ],
  },
  {
    category: 'Non-Functional',
    domain: 'Security, Isolation & Data Sovereignty',
    requirements: [
      'Mandatory PostgreSQL Row-Level Security (RLS) on every tenant-scoped table plus per-tenant KMS envelope encryption for S3 MIME objects.',
      'TLS 1.3 mandatory on client APIs and opportunistic/MTA-STS enforced on MTA hops; Argon2id hashing where local passwords exist.',
      'Sub-2-second global session & IMAP socket revocation via Redis pub/sub when an account is suspended.',
    ],
  },
  {
    category: 'Non-Functional',
    domain: 'Scalability, High Availability & Observability',
    requirements: [
      'Horizontal stateless scaling for Postfix ingress, Dovecot proxies, and Go API pods to support 1M+ mailboxes per regional cluster.',
      'Active-Active multi-region deployment targeting 99.99% SMTP availability, RPO < 30s, and RTO < 15 minutes.',
      'Full OpenTelemetry tracing, Prometheus SLO burn-rate alerts, and structured JSON logging across every service.',
    ],
  },
];

export const ROADMAP_PHASES: RoadmapPhase[] = [
  {
    phase: 'MVP — Core Mail & Multi-Tenant Foundation',
    timeline: 'Months 1 – 4',
    focus: 'Production-safe SMTP/IMAP core, tenant isolation, and modern webmail.',
    deliverables: [
      'Postfix + Dovecot + Rspamd hardened Kubernetes edge with anti-open-relay verification',
      'Go Control Plane (Tenants, Custom Domains, DNS SPF/DKIM/DMARC verifier, Mailboxes, Quotas)',
      'PostgreSQL 16 RLS schema + S3 encrypted MIME object storage split',
      'React Webmail (Inbox, Folders, Compose, Threading, Attachments, Undo Send, OIDC + MFA)',
    ],
    exitGate: 'Zero open-relay findings, 99.95% soak availability, 100% cross-tenant RLS test pass.',
  },
  {
    phase: 'V1 — Commercial Collaboration & Admin Suite',
    timeline: 'Months 5 – 8',
    focus: 'Feature parity for SMB & mid-market teams switching from M365/Workspace.',
    deliverables: [
      'CalDAV shared calendars, resource room booking, CardDAV GAL, and Tasks',
      'Shared mailboxes, distribution groups, Sieve rules, scheduled send, and OpenSearch indexing',
      'Enterprise Admin Console: Message Trace, Quarantine release/purge, Billing metering, Audit Logs',
      'Automated IMAP/CalDAV migration CLI for Google Workspace and Microsoft 365',
    ],
    exitGate: '10k concurrent mailbox load test (< 220ms search p95), SOC 2 Type I readiness.',
  },
  {
    phase: 'V2 — Enterprise Identity, DLP & Compliance',
    timeline: 'Months 9 – 14',
    focus: 'Regulated enterprise governance (Finance, Healthcare, Legal, Sovereign EU).',
    deliverables: [
      'SAML 2.0 SSO, SCIM 2.0 (Entra ID / Okta), and instant Redis IMAP session revocation',
      'Immutable S3 Object Lock WORM journaling, Legal Hold, Retention Policies, eDiscovery export',
      'Outbound DLP inspection, MicroVM attachment sandboxing, and MTA-STS strict automation',
      'Active-Active multi-region Kubernetes failover and Terraform Sovereign VPC deployment pack',
    ],
    exitGate: 'SOC 2 Type II + ISO 27001 certification, verified < 15 min regional DR failover.',
  },
];

export const TECH_DECISIONS: ArchitectureDecision[] = [
  {
    topic: 'Control Plane & API Backend',
    selection: 'Go (Golang 1.24+)',
    alternative: 'Java / Spring Boot',
    rationale:
      'Low memory footprint (<40 MB per pod), native goroutine concurrency for high-throughput Postfix policy milters and IMAP IDLE notification fanout, single static binaries for rapid K8s autoscaling, and first-class gRPC/OpenTelemetry ecosystems.',
  },
  {
    topic: 'Asynchronous Message Broker',
    selection: 'Apache Kafka (KRaft Mode)',
    alternative: 'RabbitMQ',
    rationale:
      'Durable partitioned log enables replayable event streams across independent consumers (OpenSearch indexing, DLP scanning, WORM compliance journaling, billing metering, and real-time WebSocket push) without coupling synchronous SMTP delivery latency.',
  },
  {
    topic: 'Mail Transport & Mailbox Protocols',
    selection: 'Postfix (MTA) + Dovecot (IMAP/LMTP) + Rspamd',
    alternative: 'Custom SMTP/IMAP Daemons',
    rationale:
      'Adheres strictly to engineering discipline: battle-tested RFC 5321/5322/9051 compliance, hardened TLS/MTA-STS/DKIM milter pipelines, and zero open-relay risk while our Go control plane owns multi-tenancy, RBAC, provisioning, and policy orchestration.',
  },
  {
    topic: 'Storage Split Architecture',
    selection: 'PostgreSQL 16 (RLS) + S3-Compatible Object Storage',
    alternative: 'Monolithic Database BLOBs / Maildir NFS',
    rationale:
      'PostgreSQL stores tenant-isolated metadata, folder trees, threading keys, and flags with Row-Level Security; raw immutable RFC 5322 MIME payloads and content-addressed attachments stream to KMS-encrypted S3 buckets with lifecycle archival tiers.',
  },
];

export const ARCHITECTURE_DIAGRAMS: ArchitectureDiagramSpec[] = [
  {
    id: 'diag-microservices',
    title: '01. Microservices & Control Plane vs. Data Plane Architecture',
    subtitle: 'Decoupled Go Control Plane orchestrating hardened Postfix/Dovecot/Rspamd Mail Data Plane over Apache Kafka',
    mermaid: `graph TB
  subgraph Clients["Client Layer (TLS 1.3)"]
    Web["Webmail & Admin SPA (React + TS)"]
    MUA["Outlook / Apple Mail / Mobile (IMAPS 993 + Submit 587)"]
    ExtMTA["External Internet MTAs (SMTP 25)"]
    IdP["Enterprise IdP (Entra ID / Okta / Keycloak)"]
  end

  subgraph Edge["Edge & API Gateway"]
    LB["Anycast L4/L7 Load Balancer + WAF"]
    GW["API Gateway (OIDC AuthZ + Rate Limit)"]
  end

  subgraph DataPlane["Mail Data Plane (Protocol Engines)"]
    PostfixIn["Postfix Inbound MX + Anti-Relay"]
    Rspamd["Rspamd + ClamAV + Sandbox Milter"]
    PostfixOut["Postfix Outbound Relay + DKIM Signer"]
    Dovecot["Dovecot Proxy & IMAP/LMTP Cluster"]
    DAV["Sabre/Radical CalDAV & CardDAV Service"]
  end

  subgraph ControlPlane["Go Control Plane Microservices"]
    TenantSvc["Tenant & Domain DNS Service"]
    MailAPI["Mailbox & Thread REST/WS API"]
    PolicySvc["DLP, Routing & Legal Hold Engine"]
    AuditSvc["Audit, Message Trace & Billing Service"]
    SyncSvc["SCIM 2.0 & Migration Worker"]
  end

  subgraph Backbone["Event & Cache Backbone"]
    Kafka[["Apache Kafka (KRaft Event Bus)"]]
    Redis[("Redis Cluster (Sessions / Rate Limits / PubSub)")]
  end

  subgraph Storage["Multi-Tenant Persistence Tier"]
    PG[("PostgreSQL 16 HA (Patroni + RLS)")]
    S3[("S3 Object Storage (Encrypted MIME + WORM)")]
    OS[("OpenSearch Cluster (Tenant-Routed Search)")]
  end

  Web --> LB --> GW
  IdP -.->|"OIDC / SCIM 2.0"| GW
  MUA --> LB
  LB -->|"993 / 587"| Dovecot
  LB -->|"587 Submit"| PostfixOut
  ExtMTA -->|"Port 25"| LB --> PostfixIn

  PostfixIn <--> Rspamd
  PostfixIn -->|"LMTP"| Dovecot
  PostfixIn -->|"Events"| Kafka
  PostfixOut -->|"Events"| Kafka

  GW --> TenantSvc
  GW --> MailAPI
  GW --> PolicySvc
  GW --> AuditSvc
  GW --> DAV
  GW --> SyncSvc

  MailAPI <--> Dovecot
  MailAPI --> PG
  MailAPI --> S3
  MailAPI --> OS
  MailAPI <--> Redis

  TenantSvc --> PG
  PolicySvc --> PG
  PolicySvc <--> Kafka
  AuditSvc <--> Kafka
  AuditSvc --> PG
  Dovecot --> S3
  Dovecot --> PG
  Kafka -->|"Async Index"| OS
  Kafka -->|"WORM Journal"| S3`,
    explanation: [
      'Control Plane vs. Data Plane Separation: Postfix, Rspamd, and Dovecot execute RFC-compliant wire protocols at the Data Plane while stateless Go services own tenant provisioning, DNS verification, DLP rules, RBAC, and webmail APIs.',
      'Zero Synchronous Coupling: Kafka decouples non-blocking consumers (OpenSearch full-text indexing, 7-year WORM compliance journaling, billing telemetry, and real-time WebSocket inbox push) from the critical SMTP/LMTP delivery path.',
      'Unified Session Revocation: Redis caches OAuth2 introspection tokens and publishes instant revocation events so Dovecot terminates active IMAP IDLE connections within 2 seconds of an admin suspension or SCIM deprovision.',
    ],
  },
  {
    id: 'diag-multitenant',
    title: '02. Multi-Tenant Data Flow & Isolation Boundaries',
    subtitle: 'Defense-in-depth tenant isolation across API JWT claims, PostgreSQL RLS, per-tenant KMS keys, and OpenSearch routing',
    mermaid: `flowchart LR
  Req["Authenticated Request / SMTP Envelope"] --> Auth["Identity & Tenant Resolver"]
  Auth -->|"Validates OIDC JWT or Recipient Domain"| Ctx["Immutable Tenant Context (tenant_id + region + kms_arn)"]

  Ctx --> API["Go Service Handler"]
  API -->|"SET LOCAL app.current_tenant_id"| PGRLS["PostgreSQL 16 RLS Enforcer"]
  PGRLS --> Part["Partitioned Metadata Tables (domains, mailboxes, messages)"]

  API -->|"Envelope Encrypt DEK"| KMS["Cloud KMS / Vault (Per-Tenant CMK)"]
  KMS --> S3Bucket["S3 Bucket: s3://alphanova-region/tenant_id/yyyy/mm/sha256.eml"]
  KMS --> WORM["S3 Object Lock WORM Vault (Legal Hold & Journaling)"]

  API -->|"routing=tenant_id + filter"| OSAlias["OpenSearch Tenant Index Alias"]
  API -->|"Prefix Key: t:tenant_id:*"| RedisNS["Redis Logical Namespace"]

  PGRLS -.->|"Cross-Tenant Access Blocked at DB Engine"| Deny["Zero-Row Leak Guarantee"]`,
    explanation: [
      'Database Engine Enforcement: Every Go database transaction opens with SET LOCAL app.current_tenant_id = $1; PostgreSQL Row-Level Security (RLS) automatically predicates every SELECT/INSERT/UPDATE/DELETE so an application bug cannot leak cross-tenant rows.',
      'Cryptographic Object Isolation: Raw RFC 5322 MIME files and deduplicated attachments are encrypted using per-tenant Data Encryption Keys wrapped by tenant-specific KMS Customer Managed Keys (BYOK supported on Sovereign tier).',
      'Search & Cache Partitioning: OpenSearch queries enforce mandatory tenant_id routing and filtered aliases; Redis keys are strictly namespaced by tenant prefix to prevent cache key collision or noisy-neighbor eviction.',
    ],
  },
  {
    id: 'diag-mailflow',
    title: '03. Inbound & Outbound Email Protocol Pipelines',
    subtitle: 'End-to-end sequence covering anti-open-relay, SPF/DKIM/DMARC, attachment sandboxing, S3 MIME storage, and MTA-STS egress',
    mermaid: `sequenceDiagram
  autonumber
  participant Ext as External MTA
  participant PIn as Postfix Inbound (25)
  participant Milter as Rspamd + Go Policy Milter
  participant S3 as S3 Encrypted Store
  participant LMTP as Dovecot LMTP / PG
  participant Kafka as Kafka Event Bus
  participant User as Webmail / IMAP Client
  participant POut as Postfix Outbound (587/25)

  Note over Ext,Kafka: INBOUND PIPELINE (Zero Open-Relay + Threat Inspection)
  Ext->>PIn: EHLO + STARTTLS (TLS 1.3) + RCPT TO
  PIn->>Milter: Verify recipient domain belongs to active tenant
  alt Unowned domain / unauthenticated relay
    Milter-->>PIn: 554 5.7.1 Relay access denied
    PIn-->>Ext: Reject (Anti-Open-Relay)
  else Valid tenant recipient
    Ext->>PIn: DATA (Raw RFC 5322 MIME)
    PIn->>Milter: Check SPF, DKIM, DMARC + ClamAV + Attachment Sandbox
    alt High-risk phishing / DMARC reject
      Milter->>S3: Store MIME in /quarantine prefix
      Milter->>Kafka: Publish mail.quarantined (Admin Trace)
      PIn-->>Ext: 250 Queued / 550 Rejected per policy
    else Clean or soft-flagged
      Milter->>S3: Stream encrypted raw MIME + deduplicated attachments
      PIn->>LMTP: Deliver metadata + S3 key via LMTP (Sieve rules applied)
      LMTP->>Kafka: Emit mail.delivered (Search Index + WORM Journal + Push)
      Kafka-->>User: WebSocket / IMAP IDLE instant inbox update
      PIn-->>Ext: 250 2.0.0 OK
    end
  end

  Note over User,Ext: OUTBOUND PIPELINE (Authenticated Submit + DLP + DKIM + MTA-STS)
  User->>POut: Submit via Webmail API or Port 587 (XOAUTH2)
  POut->>Milter: Evaluate Tenant Rate Limits + Outbound DLP + Legal Hold
  Milter->>S3: Fork canonical copy to WORM Vault (if journaling enabled)
  Milter->>POut: Sign headers with Tenant 2048-bit DKIM Key (KMS)
  POut->>Ext: Resolve MX + Enforce MTA-STS TLS 1.3 + Deliver
  POut->>Kafka: Emit mail.egress.status (Message Trace + Bounce Handler)`,
    explanation: [
      'Non-Negotiable Anti-Open-Relay: Postfix smtpd_relay_restrictions validates every RCPT TO against the Go Policy Milter (backed by Redis/PostgreSQL). Unauthenticated external senders attempting to relay to non-tenant domains receive an immediate 554 5.7.1 rejection.',
      'S3-Backed MIME Streaming: Raw message bytes never bloat PostgreSQL; MIME objects stream once to S3 with SHA-256 checksums, while Dovecot/PostgreSQL index only headers, folder UIDs, and object keys.',
      'Resilient Outbound Delivery: Outbound relays enforce tenant-specific DKIM signing, outbound DLP scanning, MTA-STS certificate validation, exponential-backoff deferred queues, and automated VERP bounce classification.',
    ],
  },
  {
    id: 'diag-infra',
    title: '04. Cloud-Neutral Multi-Region Infrastructure & HA/DR Topology',
    subtitle: 'Active-Active Kubernetes regions with dedicated IP reputation pools, Patroni PostgreSQL HA, and cross-region S3 replication',
    mermaid: `graph TB
  DNS["Global Anycast DNS (Geo-Routed MX, SPF, DKIM, DMARC, MTA-STS)"]

  subgraph RegionA["Region A: us-east-1 (Active Primary)"]
    direction TB
    EdgeA["Dedicated Egress IP Pool + L4 NLB (25/465/587/993/443)"]
    subgraph K8sA["Kubernetes Cluster (Multi-AZ: AZ1 / AZ2 / AZ3)"]
      MailPodsA["Postfix + Rspamd + Dovecot Stateful/Proxy Pods"]
      GoPodsA["Go Control Plane + Webmail Pods (HPA)"]
      KafkaA["Kafka KRaft 3-Broker Quorum"]
      OSA["OpenSearch 3-Node Cluster"]
      RedisA["Redis Sentinel HA"]
    end
    PGA[("PostgreSQL 16 Patroni Primary + Sync Standby")]
    S3A[("S3 Regional Bucket + KMS + Object Lock")]
  end

  subgraph RegionB["Region B: eu-central-1 (Active Sovereign / DR)"]
    direction TB
    EdgeB["Dedicated EU Egress IP Pool + L4 NLB"]
    subgraph K8sB["Kubernetes Cluster (Multi-AZ: AZ1 / AZ2 / AZ3)"]
      MailPodsB["Postfix + Rspamd + Dovecot Stateful/Proxy Pods"]
      GoPodsB["Go Control Plane + Webmail Pods (HPA)"]
      KafkaB["Kafka KRaft 3-Broker Quorum"]
      OSB["OpenSearch 3-Node Cluster"]
      RedisB["Redis Sentinel HA"]
    end
    PGB[("PostgreSQL 16 Streaming Read/Failover Replica")]
    S3B[("S3 EU Sovereign Bucket + KMS + Object Lock")]
  end

  subgraph Obs["Centralized Observability & CI/CD"]
    Prom["Prometheus + Grafana SLO Dashboards + Alertmanager"]
    OTel["OpenTelemetry Collector + Jaeger + Loki Logs"]
    TF["Terraform IaC + GitHub Actions (Canary / Blue-Green)"]
  end

  DNS --> EdgeA
  DNS --> EdgeB
  EdgeA --> MailPodsA
  EdgeA --> GoPodsA
  EdgeB --> MailPodsB
  EdgeB --> GoPodsB

  MailPodsA --> PGA
  GoPodsA --> PGA
  MailPodsA --> S3A
  MailPodsB --> PGB
  GoPodsB --> PGB
  MailPodsB --> S3B

  PGA ==>|"Async/Sync WAL Streaming (RPO under 30s)"| PGB
  S3A ==>|"Cross-Region Replication (Non-Pinned Tenants)"| S3B
  KafkaA -.->|"MirrorMaker 2 Audit & Trace Sync"| KafkaB

  K8sA -.->|"Metrics / Traces / Logs"| OTel
  K8sB -.->|"Metrics / Traces / Logs"| OTel
  OTel --> Prom
  TF -.->|"Declarative Provisioning"| K8sA
  TF -.->|"Declarative Provisioning"| K8sB`,
    explanation: [
      'Cloud-Neutral Portability: Every layer runs on standard Kubernetes, Terraform, Helm, Patroni PostgreSQL, Kafka KRaft, OpenSearch, and S3-compatible object storage (AWS S3, GCS, Azure Blob S3 gateway, or on-prem MinIO/Ceph).',
      'IP Reputation Isolation: Outbound SMTP egress routes through dedicated, warmed static IP pools segmented by tenant reputation tier with automated FBL (Feedback Loop) monitoring and rDNS/PTR alignment.',
      'Data Sovereignty & DR: EU-pinned tenants (e.g., Kestrel BioLabs) store PostgreSQL partitions and S3 buckets strictly inside eu-central-1, while global Active-Active tenants stream WAL and S3 objects cross-region for RPO < 30s and RTO < 15 minutes.',
    ],
  },
  {
    id: 'diag-auth',
    title: '05. Authentication, Passkey MFA, Domain White-Labeling, SaaS Entitlement & 1-Click Switchover Flow',
    subtitle: 'Product Landing Page governance, @domain customer white-label resolution, zero legacy Basic Auth, and Super Admin 1-Click Mailbox Switchover',
    mermaid: `sequenceDiagram
  autonumber
  participant Client as Browser / Landing Deck & Mail Client
  participant IdP as AlphaNova OIDC / Enterprise IdP
  participant GW as API Gateway / Dovecot Auth
  participant Redis as Redis Session Store
  participant PG as PostgreSQL RBAC, White-Label, SaaS Engine & Audit

  Client->>GW: Load Entry Route (Check show_product_landing & company_footer_json)
  GW->>PG: Resolve @domain White-Label Brand Name & Logo (white_label_json)
  GW-->>Client: Render Domain-Branded Login Console + Editable Company Footer
  Client->>IdP: Authorization Code + PKCE Login Request
  IdP->>Client: WebAuthn FIDO2 Passkey / TOTP MFA Challenge
  Client->>IdP: Signed Cryptographic Assertion
  IdP-->>Client: Short-lived JWT Access Token (15m) + Rotating Refresh Token
  Client->>GW: Request with Bearer JWT (Webmail) or XOAUTH2 (IMAP/SMTP)
  GW->>Redis: Check token revocation list & tenant SaaS license validity
  alt Token active & tenant license valid
    GW->>PG: Verify RBAC scope + 26-Module Domain Feature Entitlements + White-Label Header
    GW-->>Client: Grant Scoped Access (RLS tenant_id + domain features + customer brand logo)
  else Super Admin 1-Click Mailbox Switchover
    Client->>GW: POST /api/auth/switch-mailbox (Super Admin Bearer JWT)
    GW->>PG: Verify Super Admin role & record SUPERADMIN_MAILBOX_SWITCHOVER audit log
    GW-->>Client: Issue Impersonated Mailbox Session Token + 1-Click Return Context
  else User suspended via Admin or SCIM
    Redis-->>GW: REVOKED
    GW-->>Client: 401 Unauthorized / IMAP BYE (Socket terminated under 2s)
  end`,
    explanation: [
      'Product Landing Page & Domain White-Label Resolution: Unauthenticated visitors start on the animated Product Landing Page (unless switched off for existing customers by Super Admin), where entering an email address dynamically resolves the customer’s @domain brand name and custom logo from white_label_json.',
      'Domain-Scoped SaaS Entitlement & 1-Click Switchover: Every session resolves the user’s domain against the 26-module SaaS Engine matrix and renders the customer’s white-labeled mailbox header, while Super Admins can execute audited 1-click switchovers into any user mailbox and return in a single click.',
      'Elimination of Static Passwords & Instant Revocation: Short-lived 15-minute access tokens paired with OAuth2 XOAUTH2/OAUTHBEARER and Redis-backed instant revocation ensure compromised devices lose both webmail and IMAP access immediately.',
    ],
  },
];

export const MOSCOW_MATRIX: MoscowItem[] = [
  {
    priority: 'Must Have',
    module: 'Core Mail Transport & Protocols',
    capabilities:
      'Inbound/outbound Postfix SMTP with mandatory TLS, authenticated port 587 submission, Dovecot IMAP4rev2, SPF/DKIM/DMARC/MTA-STS verification, anti-open-relay enforcement, bounce handling.',
    milestone: 'MVP (Months 1–4)',
  },
  {
    priority: 'Must Have',
    module: 'Multi-Tenant Control Plane, Adaptive Webmail & Avatars',
    capabilities:
      'Tenant isolation (PostgreSQL RLS), custom domain DNS verification, mailbox provisioning with gender-aware SVG avatars, adaptive slide-left hover action buttons, role-gated floating sidemenu rail (Super Admin & Tenant Admin), OIDC + FIDO2 MFA.',
    milestone: 'MVP (Months 1–4)',
  },
  {
    priority: 'Should Have',
    module: 'SaaS Engine 26-Module Entitlements, Landing Deck, Pricing Simulator & Domain White-Labeling',
    capabilities:
      'Animated Sales & Marketing Deck Product Landing Page (default entry screen with Super Admin toggle to bypass for existing customers), interactive SaaS Pricing Calculator (seat count, 25–500 GB mailbox size, Monthly/Annual billing), SaaS Admin editable Company Details & Logo Footer, domain-based customer mailbox white-labeling (custom logo & brand name per @domain), 26-module domain entitlement matrix, and Super Admin 1-click mailbox switchover.',
    milestone: 'V1 Commercial (Months 5–8)',
  },
  {
    priority: 'Could Have',
    module: 'Windows Native (Outlook Express), Android Native App, Multi-Model AI Gateway & Enterprise Compliance',
    capabilities:
      'AlphaNova Express for Windows (classic Outlook Express 3-pane native desktop client + .REG / Autoconfig XML / Win64 packager), AlphaNova Mail for Android (Kotlin + Jetpack Compose Material 3 native app + MDM JSON / deep-link provisioning), Multi-Model AI Engine API Gateway (Gemini, Claude, ChatGPT, Llama LLM & Custom OpenAI-compatible REST endpoints), SCIM 2.0 provisioning, SAML 2.0 SSO, 7-year WORM journaling, DLP document classification enforcement, legal hold, and eDiscovery export.',
    milestone: 'V2 Enterprise (Months 9–14)',
  },
  {
    priority: 'Won’t Have (V1)',
    module: 'Native Proprietary MAPI/RPC Server',
    capabilities:
      'Full reverse-engineered Exchange MAPI-over-HTTP binary protocol (Outlook supported via standards-based IMAP/SMTP + CalDAV/CardDAV sync plugins first; ActiveSync/EAS evaluated for V3).',
    milestone: 'Deferred (Explicit Scope Boundary)',
  },
];

export const COMPETITOR_MATRIX: CompetitorRow[] = [
  {
    dimension: 'Deployment Sovereignty',
    alphanova: 'Cloud-neutral SaaS, Dedicated VPC, or Sovereign On-Prem K8s',
    exchange: 'Microsoft Azure Cloud only (Exchange SE legacy on-prem)',
    workspace: 'Google Cloud multi-tenant SaaS only',
  },
  {
    dimension: 'Protocol Openness',
    alphanova: 'First-class SMTP, IMAP4rev2, JMAP-ready, CalDAV, CardDAV',
    exchange: 'Proprietary MAPI/EWS/Graph; deprecating standard IMAP flows',
    workspace: 'Gmail API primary; restrictive IMAP app-password friction',
  },
  {
    dimension: 'Tenant Isolation & Encryption',
    alphanova: 'PostgreSQL RLS + Per-Tenant KMS Keys + S3 Object Lock WORM',
    exchange: 'Shared Exchange forest; Customer Key requires E5 add-on',
    workspace: 'Shared multi-tenant store; CSE requires Enterprise Plus',
  },
  {
    dimension: 'Target List Price (Enterprise)',
    alphanova: '$8 / user / month (includes compliance journaling & DLP)',
    exchange: '$12.50–$22 / user / month (E3/E5 for DLP & legal hold)',
    workspace: '$14–$22 / user / month (Enterprise Standard/Plus)',
  },
];

export const PRICING_TIERS: PricingTier[] = [
  {
    name: 'Growth Business',
    audience: 'For early-stage & mid-market teams (15% off on Annual billing)',
    priceMonthly: '$5 / user / mo (Base 25–50 GB)',
    mailboxQuota: 'Flexible 25 GB – 500 GB / mailbox · 10 custom domains · @domain white-labeling',
    compliance: 'SPF/DKIM/DMARC, MTA-STS, 30-day audit log',
    sla: '99.9% uptime SLO',
  },
  {
    name: 'Enterprise Business',
    audience: 'For scaling multi-department operations (15% off on Annual billing)',
    priceMonthly: '$8 / user / mo (Base 100 GB)',
    mailboxQuota: 'Flexible 25 GB – 500 GB / mailbox · Unlimited domains & full @domain white-label branding',
    compliance: 'SAML/OIDC SSO, SCIM 2.0, DLP, 1-year audit & message trace',
    sla: '99.95% uptime SLO',
  },
  {
    name: 'Enterprise Sovereign',
    audience: 'For regulated finance, healthcare & defense (15% off on Annual billing)',
    priceMonthly: '$12 / user / mo (Base 250–500 GB)',
    mailboxQuota: 'Up to 500 GB+ / mailbox & unlimited archive · Regional data residency pinning & white-label studio',
    compliance: '7-year WORM journaling, Legal Hold, eDiscovery, BYOK KMS',
    sla: '99.99% multi-region HA SLO',
  },
];

export const SLO_TARGETS = [
  { metric: 'SMTP Ingress Availability', target: '99.99%', window: 'Rolling 30 days' },
  { metric: 'IMAP & Webmail API Availability', target: '99.95%', window: 'Rolling 30 days' },
  { metric: 'Inbound-to-Inbox Delivery Latency (p95)', target: '< 1.8 s', window: 'Under 25MB MIME' },
  { metric: 'Full-Text OpenSearch Query Latency (p95)', target: '< 220 ms', window: 'Up to 10M msgs/tenant' },
  { metric: 'Recovery Point Objective (RPO)', target: '< 30 s', window: 'Sync PG WAL + S3 CRR' },
  { metric: 'Recovery Time Objective (RTO)', target: '< 15 min', window: 'Active-Active regional failover' },
];

export const POSTGRES_MIGRATION_SQL = `-- Migration: 0001_initial_multitenant_email_schema.sql
-- Engine: PostgreSQL 16+ | Strict Tenant Isolation via Row-Level Security (RLS)
-- Storage Principle: Metadata & Relational Graph in PostgreSQL; Raw MIME & Blobs in S3.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "citext";

-- 1. Tenants, SaaS Commercial Licenses, Landing Page Governance & Editable Company Footer
CREATE TABLE tenants (
    id                          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug                        CITEXT NOT NULL UNIQUE,
    name                        TEXT NOT NULL,
    plan_tier                   TEXT NOT NULL CHECK (plan_tier IN ('growth', 'business', 'sovereign')),
    billing_cycle               TEXT NOT NULL DEFAULT 'annual' CHECK (billing_cycle IN ('monthly', 'annual')),
    data_region                 TEXT NOT NULL,
    kms_key_arn                 TEXT NOT NULL,
    seats_licensed              INT NOT NULL DEFAULT 250,
    default_mailbox_quota_gb    INT NOT NULL DEFAULT 100 CHECK (default_mailbox_quota_gb IN (25, 50, 100, 250, 500)),
    enforce_seat_cap            BOOLEAN NOT NULL DEFAULT true,
    show_product_landing        BOOLEAN NOT NULL DEFAULT true, -- Super Admin toggle to show/bypass Product Landing Page for existing customers
    license_valid_from          DATE NOT NULL DEFAULT CURRENT_DATE,
    license_valid_until         DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '1 year'),
    saas_entitlements           JSONB NOT NULL DEFAULT '{}'::jsonb, -- 26-module tenant baseline entitlements
    landing_company_footer_json JSONB NOT NULL DEFAULT '{}'::jsonb, -- SaaS Admin editable landing page company profile, logo, offices & compliance footer
    theme_config_json           JSONB NOT NULL DEFAULT '{}'::jsonb, -- Tenant light/dark accent & mode policy
    status                      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'trial', 'grace_period', 'suspended', 'offboarding')),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Custom Domains, DNS Cryptographic Verification, Per-Domain 26-Module SaaS Entitlements & Domain White-Labeling
CREATE TABLE domains (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    fqdn                    CITEXT NOT NULL UNIQUE,
    is_primary              BOOLEAN NOT NULL DEFAULT false,
    dkim_selector           TEXT NOT NULL,
    dkim_public_key         TEXT NOT NULL,
    dkim_kms_secret_ref     TEXT NOT NULL,
    spf_verified            BOOLEAN NOT NULL DEFAULT false,
    dkim_verified           BOOLEAN NOT NULL DEFAULT false,
    dmarc_verified          BOOLEAN NOT NULL DEFAULT false,
    mta_sts_mode            TEXT NOT NULL DEFAULT 'testing' CHECK (mta_sts_mode IN ('none', 'testing', 'enforce')),
    feature_entitlements    JSONB NOT NULL DEFAULT '{}'::jsonb, -- Domain-wise 26-module SaaS entitlement overrides
    white_label_json        JSONB NOT NULL DEFAULT '{}'::jsonb, -- Customer-suggested @domain white-label brand name, logo URI/SVG, tagline & accent color
    verified_at             TIMESTAMPTZ,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_domains_tenant ON domains(tenant_id);

-- 3. Users, Gender-Aware Avatars, Delegated RBAC, Mailboxes & Shared Mailboxes
CREATE TABLE users (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    primary_email       CITEXT NOT NULL UNIQUE,
    display_name        TEXT NOT NULL,
    gender              TEXT NOT NULL DEFAULT 'Prefer not to say' CHECK (gender IN ('Female', 'Male', 'Non-Binary', 'Prefer not to say')),
    avatar_uri          TEXT, -- Gender-aware deterministic SVG data URI
    password_hash       TEXT, -- Argon2id (nullable if SSO-only)
    mfa_enforced        BOOLEAN NOT NULL DEFAULT true,
    role                TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('super_admin', 'tenant_admin', 'auditor', 'member')),
    rbac_scope_json     JSONB NOT NULL DEFAULT '{}'::jsonb, -- Allowed domains, DNS access level & module permissions
    dlp_policy_json     JSONB NOT NULL DEFAULT '{}'::jsonb, -- Per-mailbox protocol, attachment MB & classification limits
    status              TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'legal_hold')),
    scim_external_id    TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE mailboxes (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    owner_user_id       UUID REFERENCES users(id),
    address             CITEXT NOT NULL UNIQUE,
    mailbox_type        TEXT NOT NULL DEFAULT 'user' CHECK (mailbox_type IN ('user', 'shared', 'resource')),
    quota_bytes         BIGINT NOT NULL DEFAULT 53687091200, -- 50 GiB
    used_bytes          BIGINT NOT NULL DEFAULT 0,
    legal_hold_active   BOOLEAN NOT NULL DEFAULT false,
    retention_days      INT NOT NULL DEFAULT 2555, -- 7 years
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_mailboxes_tenant ON mailboxes(tenant_id);

-- 4. Folders & Partitioned Messages (Metadata Only; Raw MIME in S3)
CREATE TABLE folders (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    mailbox_id          UUID NOT NULL REFERENCES mailboxes(id) ON DELETE CASCADE,
    name                TEXT NOT NULL,
    special_use         TEXT CHECK (special_use IN ('inbox', 'sent', 'drafts', 'archive', 'spam', 'trash', NULL)),
    uid_validity        BIGINT NOT NULL,
    uid_next            BIGINT NOT NULL DEFAULT 1,
    UNIQUE (mailbox_id, name)
);

CREATE TABLE messages (
    id                  UUID NOT NULL DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL,
    mailbox_id          UUID NOT NULL,
    folder_id           UUID NOT NULL,
    thread_id           UUID NOT NULL,
    rfc_message_id      TEXT NOT NULL,
    imap_uid            BIGINT NOT NULL,
    subject             TEXT NOT NULL DEFAULT '',
    sender_address      CITEXT NOT NULL,
    snippet             TEXT NOT NULL DEFAULT '',
    s3_mime_object_key  TEXT NOT NULL, -- Immutable encrypted RFC 5322 blob
    mime_sha256         CHAR(64) NOT NULL,
    size_bytes          INT NOT NULL,
    is_seen             BOOLEAN NOT NULL DEFAULT false,
    is_flagged          BOOLEAN NOT NULL DEFAULT false,
    auth_results_json   JSONB NOT NULL DEFAULT '{}'::jsonb,
    received_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (tenant_id, received_at, id)
) PARTITION BY RANGE (received_at);

-- 5. Attachments (Content-Addressed Deduplication in Object Storage)
CREATE TABLE attachments (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    message_id          UUID NOT NULL,
    filename            TEXT NOT NULL,
    mime_type           TEXT NOT NULL,
    size_bytes          INT NOT NULL,
    s3_object_key       TEXT NOT NULL,
    sha256              CHAR(64) NOT NULL,
    av_scan_status      TEXT NOT NULL DEFAULT 'pending' CHECK (av_scan_status IN ('pending', 'clean', 'quarantined')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. Immutable Audit Log & Idempotency Guard
CREATE TABLE audit_logs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(id),
    actor_user_id       UUID REFERENCES users(id),
    action              TEXT NOT NULL,
    resource_ref        TEXT NOT NULL,
    source_ip           INET NOT NULL,
    metadata_json       JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE idempotency_keys (
    tenant_id           UUID NOT NULL,
    key_hash            CHAR(64) NOT NULL,
    response_code       INT NOT NULL,
    response_body       JSONB,
    expires_at          TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (tenant_id, key_hash)
);

-- 7. Enforce Hard Multi-Tenant Isolation via Row-Level Security
ALTER TABLE domains   ENABLE ROW LEVEL SECURITY;
ALTER TABLE users     ENABLE ROW LEVEL SECURITY;
ALTER TABLE mailboxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE folders   ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages  ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_messages ON messages
    USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
`;

export function buildFullMarkdownExport(): string {
  const diagramSections = ARCHITECTURE_DIAGRAMS.map(
    (d) => `### ${d.title}\n${d.subtitle}\n\n\`\`\`mermaid\n${d.mermaid}\n\`\`\`\n\n${d.explanation.map((e) => `- ${e}`).join('\n')}`
  ).join('\n\n');

  const moscowRows = MOSCOW_MATRIX.map(
    (m) => `| ${m.priority} | ${m.module} | ${m.capabilities} | ${m.milestone} |`
  ).join('\n');

  const journeySections = USER_JOURNEYS.map(
    (j) => `#### ${j.title} (${j.actor})\n- **Trigger**: ${j.trigger}\n${j.steps.map((s, idx) => `  ${idx + 1}. ${s}`).join('\n')}\n- **Success Outcome**: ${j.successOutcome}`
  ).join('\n\n');

  const requirementSections = REQUIREMENTS_MATRIX.map(
    (r) => `#### [${r.category}] ${r.domain}\n${r.requirements.map((req) => `- ${req}`).join('\n')}`
  ).join('\n\n');

  const pricingRows = PRICING_TIERS.map(
    (p) => `| ${p.name} | ${p.priceMonthly} | ${p.mailboxQuota} | ${p.compliance} | ${p.sla} |`
  ).join('\n');

  return `# AlphaNova Mail — Master PRD, System Architecture, PostgreSQL Schema & Production Deployment Manual

## Phase 1: Product Discovery & Requirements (PRD)

### Vision & Positioning
AlphaNova Mail is a cloud-neutral, multi-tenant enterprise email and collaboration platform delivering Microsoft Exchange-grade governance, compliance journaling, domain-based customer mailbox white-labeling, and an interactive SaaS sales-and-marketing landing deck without hyperscaler lock-in.

### Target Segments
${TARGET_SEGMENTS.map((s) => `- **${s.segment}** (${s.seatRange}): ${s.primaryPain} — *Model*: ${s.deploymentModel}`).join('\n')}

### Core User Journeys
${journeySections}

### Functional & Non-Functional Requirements Matrix
${requirementSections}

### Commercial SaaS Pricing & Flexible Capacity Tiers
| Tier | Base Monthly / Annual Rate | Flexible Mailbox Quota & White-Labeling | Security & Compliance | Target SLA |
| --- | --- | --- | --- | --- |
${pricingRows}

### MoSCoW Feature Roadmap
| Priority | Module | Core Capabilities | Milestone |
| --- | --- | --- | --- |
${moscowRows}

---

## Phase 2: Complete System Architecture & Mermaid Diagrams

### Technology Decision Records
${TECH_DECISIONS.map((a) => `- **${a.topic} — ${a.selection}** (over ${a.alternative}): ${a.rationale}`).join('\n')}

${diagramSections}

---

## Phase 3: Executable PostgreSQL 16 Multi-Tenant Schema & RLS

\`\`\`sql
${POSTGRES_MIGRATION_SQL.trim()}
\`\`\`

---

${buildDeploymentManualMarkdown()}

---

## Phase 5: GitHub Repository README.md, Installation Guide & Native Apps Manual

${GITHUB_README_MARKDOWN}
`;
}
