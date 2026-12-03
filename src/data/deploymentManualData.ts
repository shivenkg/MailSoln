export type ManualCodeLanguage =
  | 'bash'
  | 'sql'
  | 'nginx'
  | 'yaml'
  | 'env'
  | 'ini'
  | 'json'
  | 'typescript';

export interface DeploymentStep {
  stepCode: string;
  title: string;
  description: string;
  codeLabel: string;
  language: ManualCodeLanguage;
  code: string;
}

export interface DeploymentStage {
  id: string;
  stepNumber: string;
  layer:
    | 'Infrastructure'
    | 'Database & Storage'
    | 'Mail Engines'
    | 'Backend & Identity'
    | 'Frontend & Edge'
    | 'Go-Live & Ops';
  title: string;
  subtitle: string;
  estimatedTime: string;
  prerequisites: string[];
  steps: DeploymentStep[];
  verification: {
    command: string;
    expectedOutput: string;
  };
  productionNotes: string[];
}

export interface ServerSizingRow {
  tier: string;
  role: string;
  minSpec: string;
  haProductionSpec: string;
  ports: string;
}

export type FromScratchPrerequisitePhase =
  | '01. Accounts & Domain'
  | '02. Cloud & Network'
  | '03. Repo & Workstation'
  | '04. Identity & Secrets'
  | '05. Migration & Governance';

export interface FromScratchPrerequisite {
  id: string;
  phase: FromScratchPrerequisitePhase;
  title: string;
  owner: string;
  requiredFor: string;
  details: string;
  prepCommand: string;
}

export const FROM_SCRATCH_PREREQUISITES: FromScratchPrerequisite[] = [
  {
    id: 'FS-01',
    phase: '01. Accounts & Domain',
    title: 'Registered Business Domain & Authoritative DNS Access',
    owner: 'DNS Admin',
    requiredFor: 'Stages 02, 04, 08, 10',
    details:
      'Active primary domain (e.g., acme-corp.com) with registrar transfer lock, DNSSEC support, and write access to publish A, AAAA, MX, TXT, SPF, DKIM, DMARC, MTA-STS, and TLS-RPT records.',
    prepCommand: 'dig +short NS acme-corp.com && whois acme-corp.com | grep -iE "Registrar|Status"',
  },
  {
    id: 'FS-02',
    phase: '01. Accounts & Domain',
    title: 'Cloud / Bare-Metal Account with Outbound Port 25 Approved',
    owner: 'Cloud / SRE',
    requiredFor: 'Stages 01, 04, 10',
    details:
      'Verified cloud or dedicated server account (AWS, GCP, Azure, Hetzner, DigitalOcean, or bare-metal) with an approved support ticket unblocking outbound TCP port 25 for SMTP relay.',
    prepCommand: 'nc -vz -w 5 gmail-smtp-in.l.google.com 25',
  },
  {
    id: 'FS-03',
    phase: '01. Accounts & Domain',
    title: 'Dedicated Static IPv4 & IPv6 with Reverse DNS (PTR) Control',
    owner: 'Cloud / Network',
    requiredFor: 'Stages 01, 02, 04',
    details:
      'Clean static public IPv4 (and /64 IPv6) absent from Spamhaus ZEN, Barracuda, and SpamCop blocklists, plus provider portal/API permission to set PTR to mx1.<domain>.',
    prepCommand: 'dig +short -x 198.51.100.40 && curl -s https://ifconfig.me',
  },
  {
    id: 'FS-04',
    phase: '02. Cloud & Network',
    title: 'Clean Ubuntu 24.04 LTS Server(s) & Private VPC Subnet',
    owner: 'Cloud / SRE',
    requiredFor: 'Stages 01, 03, 05, 07',
    details:
      'Fresh Ubuntu 24.04 LTS 64-bit node(s) sized at >= 8 vCPU / 32 GB RAM / 500 GB NVMe (pilot) or isolated multi-tier HA nodes inside a private VPC CIDR (e.g., 10.20.0.0/16).',
    prepCommand: 'lsb_release -ds && nproc && free -h && df -h /',
  },
  {
    id: 'FS-05',
    phase: '02. Cloud & Network',
    title: 'S3-Compatible Object Storage & Cross-Region DR Bucket Account',
    owner: 'Cloud / Storage',
    requiredFor: 'Stages 03, 05, 09',
    details:
      'AWS S3, GCS, or self-hosted MinIO credentials with IAM rights to create SSE-KMS encrypted buckets, S3 Object Lock (7-year Compliance WORM), and a secondary-region pgBackRest DR bucket.',
    prepCommand: 'aws sts get-caller-identity && aws s3 ls',
  },
  {
    id: 'FS-06',
    phase: '02. Cloud & Network',
    title: 'Admin Workstation ED25519 SSH Keypair & Bastion Access',
    owner: 'SRE / DevOps',
    requiredFor: 'Stages 01, 07',
    details:
      'Hardware-backed or passphrase-protected ED25519 SSH keypair installed on the target Ubuntu server so password SSH and root login can be disabled immediately in Stage 01.',
    prepCommand: 'ssh-keygen -t ed25519 -C "deploy@acme-corp.com" -f ~/.ssh/alphanova_prod_ed25519',
  },
  {
    id: 'FS-07',
    phase: '03. Repo & Workstation',
    title: 'AlphaNova Source Repository & Pinned Release Tag Access',
    owner: 'DevOps / Release',
    requiredFor: 'Stages 03, 05, 07',
    details:
      'Read-only SSH deploy key or CI artifact registry access to pull the pinned AlphaNova Mail release tag, package-lock.json, server.ts, and migrations/0001_initial_multitenant_email_schema.sql.',
    prepCommand: 'git ls-remote --tags git@github.com:acme-corp/alphanova-mail.git | tail -n 5',
  },
  {
    id: 'FS-08',
    phase: '03. Repo & Workstation',
    title: 'Operator Workstation Diagnostic CLI Toolchain',
    owner: 'SRE / DevOps',
    requiredFor: 'Stages 02, 08, 10',
    details:
      'Local admin machine equipped with ssh, dig (dnsutils), openssl, curl, jq, swaks, and cloud CLI (aws/gcloud) to verify DNS propagation, TLS 1.3 handshakes, and live SMTP auth.',
    prepCommand: 'for cmd in ssh dig openssl curl jq aws; do command -v "$cmd" || echo "MISSING: $cmd"; done',
  },
  {
    id: 'FS-09',
    phase: '04. Identity & Secrets',
    title: 'Enterprise OIDC / SSO IdP App Registration (Optional for Local Pilot)',
    owner: 'Security / IAM',
    requiredFor: 'Stage 06',
    details:
      'Application registered in Microsoft Entra ID, Okta, Google Workspace, or Keycloak with PKCE enabled, HTTPS callback https://mail.<domain>/api/auth/oidc/callback, and FIDO2/Passkey MFA policy.',
    prepCommand: 'curl -sf "https://login.microsoftonline.com/<TENANT_GUID>/v2.0/.well-known/openid-configuration" | jq .issuer',
  },
  {
    id: 'FS-10',
    phase: '04. Identity & Secrets',
    title: 'Secrets Manager & Multi-Model AI Engine API Credentials',
    owner: 'Security / IAM',
    requiredFor: 'Stages 03, 05, 06, 09, 11',
    details:
      'Vault / AWS Secrets Manager entries prepared for SESSION_SIGNING_KEY (256-bit hex), PostgreSQL migrator/app secrets, Redis ACL secrets, OpenSearch admin password, ALPHANOVA_SUPERADMIN_PASSWORD, and Multi-Model AI Engine keys (GEMINI_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY, LLAMA_API_KEY, CUSTOM_LLM_API_KEY).',
    prepCommand: 'openssl rand -hex 32 # Run separately for SESSION_SIGNING_KEY and each service secret',
  },
  {
    id: 'FS-11',
    phase: '04. Identity & Secrets',
    title: 'Dedicated Security, DMARC & TLS-RPT Reporting Addresses',
    owner: 'Security / Mail Admin',
    requiredFor: 'Stages 02, 09',
    details:
      'Designated addresses for Let’s Encrypt expiry alerts (security@<domain>), DMARC XML reports (dmarc-agg@<domain>), SMTP TLS-RPT reports (tls-rpt@<domain>), and Alertmanager paging webhooks.',
    prepCommand: 'printf "security@acme-corp.com\\ndmarc-agg@acme-corp.com\\ntls-rpt@acme-corp.com\\n"',
  },
  {
    id: 'FS-12',
    phase: '05. Migration & Governance',
    title: 'Tenant, Domain 26-Module SaaS Entitlements, Domain White-Labeling, Company Footer, Mailbox, Gender & Quota Inventory (CSV)',
    owner: 'IT Ops / Admin',
    requiredFor: 'Stages 03, 04, 10',
    details:
      'Approved spreadsheet/CSV listing all initial users, gender (Female, Male, Non-Binary, Prefer not to say for bespoke SVG avatars), roles (super_admin, tenant_admin, member), domain-wise 26-module SaaS entitlements, per-domain customer white-label brand names & logos (white_label_json), SaaS Admin landing page company footer details & existing-customer landing page toggle (show_product_landing), shared mailboxes, aliases, legal-hold flags, and flexible per-seat GB quotas (25–500 GB) before initial provisioning.',
    prepCommand: 'head -n 5 ./provisioning-inventory.csv # Columns: email,display_name,gender,role,quota_gb,domain_brand_name,legal_hold',
  },
  {
    id: 'FS-13',
    phase: '05. Migration & Governance',
    title: 'Legacy Mail Provider IMAP Migration Credentials (If Migrating)',
    owner: 'IT Ops / Migration',
    requiredFor: 'Stage 10',
    details:
      'OAuth/app-password or admin migration credentials for Microsoft 365, Google Workspace, or legacy IMAP server, plus confirmation legacy mailboxes stay read-only for 7 days post-cutover.',
    prepCommand: 'openssl s_client -connect imap.gmail.com:993 -brief </dev/null',
  },
  {
    id: 'FS-14',
    phase: '05. Migration & Governance',
    title: 'Scheduled Cutover Window, 300s DNS TTL & Rollback Roster',
    owner: 'Release Manager',
    requiredFor: 'Stage 10',
    details:
      'Approved low-traffic cutover window (e.g., Friday 22:00 UTC) with legacy MX TTL lowered to 300s at least 48 hours beforehand and named contacts for DNS, SRE, and Helpdesk.',
    prepCommand: 'dig +noall +answer MX acme-corp.com # Verify TTL column is <= 300 before cutover',
  },
];

export type DeploymentRequirementCategory =
  | 'Compute & OS'
  | 'Network & DNS'
  | 'Software & Services'
  | 'Security & Compliance'
  | 'Secrets & Config'
  | 'Backup & Observability';

export interface DeploymentRequirement {
  id: string;
  category: DeploymentRequirementCategory;
  item: string;
  specification: string;
  priority: 'Mandatory' | 'Recommended';
  verificationHint: string;
}

export const DEPLOYMENT_REQUIREMENTS: DeploymentRequirement[] = [
  {
    id: 'REQ-INF-01',
    category: 'Compute & OS',
    item: 'Operating System & Clock Sync',
    specification:
      'Ubuntu 24.04 LTS (64-bit, Linux kernel >= 6.8) with systemd, unattended security updates, and Chrony/NTP time synchronization.',
    priority: 'Mandatory',
    verificationHint: 'lsb_release -a && timedatectl status',
  },
  {
    id: 'REQ-INF-02',
    category: 'Compute & OS',
    item: 'Compute, Memory & NVMe Capacity',
    specification:
      'Minimum consolidated pilot: 8 vCPU · 32 GB RAM · 500 GB NVMe. Full multi-tier HA production (5k+ seats): 60+ vCPU · 200+ GB RAM across isolated tiers.',
    priority: 'Mandatory',
    verificationHint: 'nproc && free -h && lsblk -o NAME,SIZE,ROTA',
  },
  {
    id: 'REQ-INF-03',
    category: 'Compute & OS',
    item: 'Clean Static IPv4/IPv6 & Port 25 Access',
    specification:
      'Dedicated static public IPv4 & IPv6 with clean reputation (zero Spamhaus ZEN / Barracuda / SORBS listings) and unblocked outbound TCP port 25.',
    priority: 'Mandatory',
    verificationHint: 'nc -vz -w 5 gmail-smtp-in.l.google.com 25',
  },
  {
    id: 'REQ-NET-01',
    category: 'Network & DNS',
    item: 'Authoritative DNS & Reverse DNS (PTR)',
    specification:
      'Zone write access for primary domain (A, AAAA, MX, TXT) plus cloud provider PTR configuration matching mx1.<domain> (Forward-Confirmed rDNS).',
    priority: 'Mandatory',
    verificationHint: 'dig +short -x <PUBLIC_IP> && dig +short A mx1.<domain>',
  },
  {
    id: 'REQ-NET-02',
    category: 'Network & DNS',
    item: 'SPF, DKIM, DMARC, MTA-STS & TLS-RPT',
    specification:
      'Published SPF (v=spf1 mx -all), 2048-bit RSA DKIM TXT record, DMARC (p=quarantine -> p=reject), MTA-STS policy host, and TLS-RPT reporting address.',
    priority: 'Mandatory',
    verificationHint: 'dig +short TXT _dmarc.<domain> _mta-sts.<domain>',
  },
  {
    id: 'REQ-NET-03',
    category: 'Network & DNS',
    item: 'Firewall & Private VPC Segmentation',
    specification:
      'Public ingress restricted to TCP 80, 443, 25, 465, 587, 993. Database (5432), Redis (6379), OpenSearch (9200), Kafka (9092), and API (3000) isolated to private VPC CIDR.',
    priority: 'Mandatory',
    verificationHint: 'sudo ufw status numbered',
  },
  {
    id: 'REQ-SW-01',
    category: 'Software & Services',
    item: 'Application Runtime, Docker & Reverse Proxy',
    specification:
      'Node.js 22 LTS (npm/tsx), Docker Engine 26+ with Compose v2 plugin, and Nginx 1.24+ compiled with HTTP/2 & TLS 1.3 cipher support.',
    priority: 'Mandatory',
    verificationHint: 'node -v && docker compose version && nginx -v',
  },
  {
    id: 'REQ-SW-02',
    category: 'Software & Services',
    item: 'Open-Standard Mail Transport & Store Engines',
    specification:
      'Postfix 3.8+ (SMTP/SMTPS/Submission), Dovecot 2.3+ (IMAP4rev2/LMTP/Sieve), Rspamd 3.8+ (DKIM signing & anti-spam), and ClamAV antivirus daemon.',
    priority: 'Mandatory',
    verificationHint: 'postconf mail_version && dovecot --version && rspamadm --version',
  },
  {
    id: 'REQ-SW-03',
    category: 'Software & Services',
    item: 'PostgreSQL 16 (RLS), PgBouncer & Redis 7',
    specification:
      'PostgreSQL 16+ with SCRAM-SHA-256 auth and Row-Level Security enabled, PgBouncer transaction pooler, and Redis 7+ with ACL authentication.',
    priority: 'Mandatory',
    verificationHint: 'psql --version && redis-server --version',
  },
  {
    id: 'REQ-SW-04',
    category: 'Software & Services',
    item: 'OpenSearch, Event Bus & S3 WORM Storage',
    specification:
      'OpenSearch 2.x cluster for full-text mail indexing, Kafka/Redpanda broker for async ingestion, and S3/MinIO buckets with SSE-KMS + Object Lock.',
    priority: 'Mandatory',
    verificationHint: 'curl -sk https://127.0.0.1:9200/_cluster/health',
  },
  {
    id: 'REQ-SEC-01',
    category: 'Security & Compliance',
    item: 'TLS 1.3 SAN Certificates & Auto-Renewal',
    specification:
      'Trusted CA / Let’s Encrypt SAN certificate covering mail., mx1., and mta-sts. hostnames with automated renewal hook reloading Nginx, Postfix, and Dovecot.',
    priority: 'Mandatory',
    verificationHint: 'sudo certbot certificates && openssl s_client -connect mx1.<domain>:443',
  },
  {
    id: 'REQ-SEC-02',
    category: 'Security & Compliance',
    item: 'Enterprise SSO IdP & MFA Policy',
    specification:
      'OIDC/SAML 2.0 Identity Provider (Microsoft Entra ID, Okta, or Keycloak) with PKCE enforced plus FIDO2/Passkey or TOTP MFA enrollment for admin roles.',
    priority: 'Recommended',
    verificationHint: 'curl -sf "$OIDC_ISSUER_URL/.well-known/openid-configuration" | jq .issuer',
  },
  {
    id: 'REQ-SEC-03',
    category: 'Security & Compliance',
    item: 'Immutable Compliance Journaling Vault',
    specification:
      'Dedicated S3 Object Lock bucket in Compliance Mode (7-year WORM retention) and verified journaling target mailbox for regulated legal-hold tenants.',
    priority: 'Recommended',
    verificationHint: 'aws s3api get-object-lock-configuration --bucket alphanova-compliance-worm',
  },
  {
    id: 'REQ-ENV-01',
    category: 'Secrets & Config',
    item: 'Production Environment & Multi-Model AI Secrets',
    specification:
      'Configure SESSION_SIGNING_KEY (>= 256-bit hex), ALPHANOVA_SUPERADMIN_PASSWORD, ALPHANOVA_MAILBOX_PASSWORD, and AI Engine API keys (GEMINI_API_KEY, ANTHROPIC_API_KEY, OPENAI_API_KEY, LLAMA_API_KEY, CUSTOM_LLM_API_KEY) in secrets manager.',
    priority: 'Mandatory',
    verificationHint: 'stat -c "%a %U:%G %n" /etc/alphanova/alphanova.env',
  },
  {
    id: 'REQ-ENV-02',
    category: 'Secrets & Config',
    item: 'Least-Privilege Database Roles',
    specification:
      'Distinct alphanova_migrator (schema owner) and alphanova_app (NOSUPERUSER, NOBYPASSRLS) roles with separate rotated secrets.',
    priority: 'Mandatory',
    verificationHint:
      "psql -c \"SELECT rolname, rolbypassrls FROM pg_roles WHERE rolname LIKE 'alphanova_%';\"",
  },
  {
    id: 'REQ-ENV-03',
    category: 'Secrets & Config',
    item: 'Private Key Filesystem & KMS Hardening',
    specification:
      '2048-bit DKIM private keys and TLS private keys restricted to owner-read (chmod 0600) or HSM/KMS-backed storage with zero secrets committed to Git.',
    priority: 'Mandatory',
    verificationHint: 'stat -c "%a %U:%G %n" /var/lib/rspamd/dkim/*.key',
  },
  {
    id: 'REQ-OPS-01',
    category: 'Backup & Observability',
    item: 'Metrics, Logging & Alerting Stack',
    specification:
      'Prometheus + Grafana + Alertmanager monitoring Postfix queue depth, Dovecot IMAP latency, PostgreSQL replication lag, disk usage, and TLS expiry (< 14 days).',
    priority: 'Recommended',
    verificationHint: 'curl -sf http://127.0.0.1:9090/-/healthy',
  },
  {
    id: 'REQ-OPS-02',
    category: 'Backup & Observability',
    item: 'PITR Backups & 5-Minute Cutover Rollback',
    specification:
      'Continuous PostgreSQL WAL archiving to encrypted S3 (RPO <= 1 min), automated restore drills, and 300s DNS TTL during MX cutover for rapid rollback.',
    priority: 'Mandatory',
    verificationHint: 'sudo -u postgres pgbackrest --stanza=alphanova check',
  },
];

export const PRODUCTION_SERVER_SIZING: ServerSizingRow[] = [
  {
    tier: 'Edge & Web Tier',
    role: 'Nginx Reverse Proxy + Vite SPA Static Assets + TLS 1.3',
    minSpec: '2 vCPU · 4 GB RAM · 40 GB NVMe',
    haProductionSpec: '2× (4 vCPU · 8 GB RAM) behind Anycast/NLB',
    ports: '80 (redirect), 443 (HTTPS)',
  },
  {
    tier: 'Mail Transport (MTA)',
    role: 'Postfix SMTP Ingress/Submission + Rspamd + ClamAV',
    minSpec: '4 vCPU · 8 GB RAM · 100 GB NVMe',
    haProductionSpec: '2× (8 vCPU · 16 GB RAM · Dedicated Clean IPs)',
    ports: '25 (SMTP), 465 (SMTPS), 587 (Submission)',
  },
  {
    tier: 'Mail Store & Protocols',
    role: 'Dovecot IMAP4rev2 / LMTP + CalDAV / CardDAV',
    minSpec: '4 vCPU · 8 GB RAM · 250 GB NVMe Cache',
    haProductionSpec: '3× (8 vCPU · 32 GB RAM · S3 Object Backend)',
    ports: '993 (IMAPS), 24 (Private LMTP)',
  },
  {
    tier: 'Control Plane & API',
    role: 'Node.js / Go API Server, OIDC Auth, Quota & Export Workers',
    minSpec: '2 vCPU · 4 GB RAM',
    haProductionSpec: '3× (4 vCPU · 8 GB RAM · Auto-scaling Pods)',
    ports: '3000 (Private VLAN only)',
  },
  {
    tier: 'Primary Database & Cache',
    role: 'PostgreSQL 16 (RLS) + PgBouncer + Redis 7',
    minSpec: '4 vCPU · 16 GB RAM · 200 GB SSD',
    haProductionSpec: 'Primary + Sync Standby (8 vCPU · 32 GB RAM · WAL S3)',
    ports: '5432, 6432, 6379 (Private VLAN only)',
  },
  {
    tier: 'Search, Queue & Blob',
    role: 'OpenSearch 2.x + Kafka/Redpanda + S3/MinIO (WORM Lock)',
    minSpec: '4 vCPU · 16 GB RAM · 500 GB Object Store',
    haProductionSpec: '3-Node OpenSearch + 3-Node Kafka + S3 Object Lock',
    ports: '9200, 9092, 9000 (Private VLAN only)',
  },
];

export const DEPLOYMENT_STAGES: DeploymentStage[] = [
  {
    id: 'stage-01',
    stepNumber: '01',
    layer: 'Infrastructure',
    title: 'Server Provisioning, OS Hardening & Network Firewall',
    subtitle:
      'Prepare clean Ubuntu 24.04 LTS nodes, sync system clocks, enforce SSH key-only access, tune kernel socket limits, and lock down public vs private VPC ports.',
    estimatedTime: '25 min',
    prerequisites: [
      'Ubuntu 24.04 LTS server(s) with static IPv4 & IPv6 addresses (clean IP reputation, zero Spamhaus/Barracuda blocklist entries)',
      'Root or sudo SSH access and private VPC/VLAN subnet (e.g., 10.20.0.0/16) for internal database, Redis, Kafka, and OpenSearch traffic',
    ],
    steps: [
      {
        stepCode: '1.1',
        title: 'Set FQDN, Synchronize NTP Clock (Chrony) & Patch Base OS',
        description:
          'Assign the host FQDN matching your planned reverse DNS (PTR) record, synchronize UTC time via Chrony (required for DKIM timestamps, JWT expiry, and TLS checks), and apply base OS security updates.',
        codeLabel: 'Hostname, Chrony UTC Sync & Baseline Packages',
        language: 'bash',
        code: `# Set FQDN matching future rDNS/PTR record
sudo hostnamectl set-hostname mx1.acme-corp.com
echo "127.0.1.1 mx1.acme-corp.com mx1" | sudo tee -a /etc/hosts

# Enforce UTC timezone and Chrony NTP clock synchronization
sudo timedatectl set-timezone UTC
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y chrony curl git ufw fail2ban jq ca-certificates gnupg lsb-release unattended-upgrades
sudo systemctl enable --now chrony
chronyc tracking`,
      },
      {
        stepCode: '1.2',
        title: 'Create Non-Root Deploy User, Harden SSH & Enable Automatic Security Patches',
        description:
          'Disable root password SSH logins, enforce public-key authentication only, and activate unattended security upgrades so critical CVE patches install automatically.',
        codeLabel: 'Deploy User, /etc/ssh/sshd_config.d/99-alphanova.conf & Unattended Upgrades',
        language: 'bash',
        code: `# Create sudo-capable deploy account and copy authorized SSH keys
sudo adduser --disabled-password --gecos "AlphaNova Deploy" deploy
sudo usermod -aG sudo deploy
sudo install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
sudo cp /root/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys
sudo chown deploy:deploy /home/deploy/.ssh/authorized_keys
sudo chmod 600 /home/deploy/.ssh/authorized_keys

# Harden SSH daemon: key-only auth, no root login, strict auth attempts
sudo tee /etc/ssh/sshd_config.d/99-alphanova.conf <<'EOF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
MaxAuthTries 3
LoginGraceTime 20
AllowUsers deploy
EOF
sudo sshd -t && sudo systemctl reload ssh

# Enable unattended security updates (reboot manually during maintenance windows)
sudo tee /etc/apt/apt.conf.d/20auto-upgrades <<'EOF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
APT::Periodic::AutocleanInterval "7";
EOF`,
      },
      {
        stepCode: '1.3',
        title: 'Tune Linux Kernel Socket Limits & Enable Fail2Ban Mail/SSH Jails',
        description:
          'Raise open file descriptors and TCP backlog ceilings for thousands of concurrent IMAP IDLE sessions, and configure Fail2Ban to ban brute-force SSH, Postfix, and Dovecot probes.',
        codeLabel: '/etc/sysctl.d/99-alphanova-mail.conf & /etc/fail2ban/jail.d/alphanova.local',
        language: 'bash',
        code: `# Tune Linux socket & file descriptor limits for concurrent IMAP IDLE & SMTP
sudo tee /etc/sysctl.d/99-alphanova-mail.conf <<'EOF'
fs.file-max = 2097152
net.core.somaxconn = 65535
net.ipv4.tcp_max_syn_backlog = 16384
net.ipv4.tcp_tw_reuse = 1
net.core.rmem_max = 16777216
net.core.wmem_max = 16777216
EOF
sudo sysctl --system

# Configure Fail2Ban jails for SSH, Postfix SASL, and Dovecot IMAP
sudo tee /etc/fail2ban/jail.d/alphanova.local <<'EOF'
[DEFAULT]
bantime  = 1h
findtime = 10m
maxretry = 5
banaction = ufw

[sshd]
enabled = true

[postfix-sasl]
enabled = true

[dovecot]
enabled = true
EOF
sudo systemctl enable --now fail2ban`,
      },
      {
        stepCode: '1.4',
        title: 'Enforce Strict UFW Firewall (Public Web/Mail vs Private VPC Services)',
        description:
          'Expose only mandatory public web and encrypted mail ports (80, 443, 25, 465, 587, 993) while restricting PostgreSQL, PgBouncer, Redis, OpenSearch, Kafka, and Node API ports strictly to private VPC CIDR.',
        codeLabel: 'UFW Firewall Ruleset',
        language: 'bash',
        code: `sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp comment 'SSH Admin'
sudo ufw allow 80/tcp comment 'HTTP ACME & HTTPS Redirect'
sudo ufw allow 443/tcp comment 'HTTPS Webmail, CalDAV, CardDAV'
sudo ufw allow 25/tcp comment 'SMTP Inbound MX'
sudo ufw allow 465/tcp comment 'SMTPS Implicit TLS Submission'
sudo ufw allow 587/tcp comment 'SMTP STARTTLS Submission'
sudo ufw allow 993/tcp comment 'IMAPS Encrypted Mail Access'

# Restrict internal data-plane & API ports to private VPC subnet only
sudo ufw allow from 10.20.0.0/16 to any port 5432,6432,6379,9200,9092,3000 proto tcp comment 'Private VPC Data & API'
sudo ufw --force enable`,
      },
      {
        stepCode: '1.5',
        title: 'Install Node.js 22 LTS, Docker Engine 26+ & Compose v2 Plugin',
        description:
          'Install the Node.js 22 LTS runtime for building and serving the AlphaNova Webmail/API tier, plus Docker Engine and Compose v2 for OpenSearch, Redpanda, and observability sidecars.',
        codeLabel: 'Install Node.js 22 LTS & Docker Engine',
        language: 'bash',
        code: `# Install Node.js 22 LTS for AlphaNova Webmail & API runtime
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs build-essential

# Install Docker Engine + Compose v2 plugin
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker deploy
sudo systemctl enable --now docker

# Verify installed runtimes
node -v && npm -v && docker compose version`,
      },
    ],
    verification: {
      command:
        'hostname -f && timedatectl show -p NTPSynchronized --value && node -v && sudo ufw status numbered',
      expectedOutput:
        'mx1.acme-corp.com | yes | v22.x.x | UFW Status: active with only 22, 80, 443, 25, 465, 587, 993 exposed publicly.',
    },
    productionNotes: [
      'Confirm outbound TCP port 25 is unblocked with your cloud provider (`nc -vz -w 5 gmail-smtp-in.l.google.com 25`) before provisioning MX hosts.',
      'Use separate static IP pools for transactional vs corporate mail to protect primary domain sender reputation.',
    ],
  },
  {
    id: 'stage-02',
    stepNumber: '02',
    layer: 'Infrastructure',
    title: 'DNS Records, Reverse DNS (PTR) & Automated TLS 1.3 Certificates',
    subtitle:
      'Establish cryptographic domain identity (SPF, DKIM, DMARC, MTA-STS, TLS-RPT), verify Forward-Confirmed Reverse DNS, and issue auto-renewing SAN TLS certificates.',
    estimatedTime: '25 min',
    prerequisites: [
      'Authoritative DNS zone write access for your primary domain (e.g., acme-corp.com)',
      'Cloud provider console access to configure PTR (Reverse DNS) on your public mail server IPv4/IPv6',
    ],
    steps: [
      {
        stepCode: '2.1',
        title: 'Publish Authoritative Host, MX, SPF, DKIM, DMARC, MTA-STS & TLS-RPT Records',
        description:
          'Add forward A/AAAA and MX records along with strict email authentication policies (SPF `-all`, 2048-bit RSA DKIM, DMARC `p=reject`, RFC 8461 MTA-STS, and RFC 8460 TLS-RPT).',
        codeLabel: 'Authoritative DNS Zone Records (BIND / Cloud DNS Format)',
        language: 'ini',
        code: `; Host & Mail Exchanger Records (keep TTL 300s during initial cutover)
mail.acme-corp.com.               300 IN A     198.51.100.40
mx1.acme-corp.com.                300 IN A     198.51.100.40
mta-sts.acme-corp.com.            300 IN A     198.51.100.40
mail.acme-corp.com.               300 IN AAAA  2001:db8:40::40
mx1.acme-corp.com.                300 IN AAAA  2001:db8:40::40
acme-corp.com.                    300 IN MX 10 mx1.acme-corp.com.

; SPF — Authorize only designated MX hosts
acme-corp.com.                    300 IN TXT   "v=spf1 mx -all"

; DKIM — 2048-bit RSA public key generated in Stage 4.4 via rspamadm dkim_keygen
m2026q4._domainkey.acme-corp.com. 300 IN TXT   "v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A..."

; DMARC — Start with p=quarantine in week 1, enforce p=reject after verifying alignment
_dmarc.acme-corp.com.             300 IN TXT   "v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s; rua=mailto:dmarc-agg@acme-corp.com; pct=100"

; MTA-STS & TLS Reporting (RFC 8461 / RFC 8460)
_mta-sts.acme-corp.com.           300 IN TXT   "v=STSv1; id=2026112901"
_smtp._tls.acme-corp.com.         300 IN TXT   "v=TLSRPTv1; rua=mailto:tls-rpt@acme-corp.com"`,
      },
      {
        stepCode: '2.2',
        title: 'Configure & Verify Forward-Confirmed Reverse DNS (PTR)',
        description:
          'Set the PTR record for your egress IP in your cloud/ISP portal to `mx1.acme-corp.com`, then validate that forward A and reverse PTR lookups match identically and your IP is absent from DNSBL blocklists.',
        codeLabel: 'Verify Forward-Confirmed rDNS (FCrDNS) & Clean IP Reputation',
        language: 'bash',
        code: `PUBLIC_IP="198.51.100.40"
EXPECTED_HOST="mx1.acme-corp.com."

# 1. Confirm PTR resolves to mx1.acme-corp.com.
PTR_HOST=$(dig +short -x "$PUBLIC_IP")
FWD_IP=$(dig +short A "$PTR_HOST")
echo "PTR: $PTR_HOST -> Forward A: $FWD_IP"
test "$PTR_HOST" = "$EXPECTED_HOST" && test "$FWD_IP" = "$PUBLIC_IP" && echo "FCrDNS: PASS"

# 2. Check IP against major DNSBLs (empty output = clean IP)
REV_IP=$(echo "$PUBLIC_IP" | awk -F. '{print $4"."$3"."$2"."$1}')
for bl in zen.spamhaus.org b.barracudacentral.org bl.spamcop.net; do
  RES=$(dig +short "$REV_IP.$bl")
  echo "$bl => \${RES:-CLEAN}"
done`,
      },
      {
        stepCode: '2.3',
        title: 'Issue Multi-Domain SAN TLS Certificates via Certbot',
        description:
          'Obtain a single Subject Alternative Name (SAN) TLS certificate covering Webmail (`mail.`), SMTP/IMAP (`mx1.`), and MTA-STS (`mta-sts.`) using ECDSA P-384 keys.',
        codeLabel: 'Certbot ECDSA SAN Certificate Issuance',
        language: 'bash',
        code: `sudo apt-get install -y certbot python3-certbot-nginx

# Issue ECDSA SAN certificate covering Webmail, SMTP/IMAP, and MTA-STS policy host
sudo certbot certonly --standalone \\
  --key-type ecdsa --elliptic-curve secp384r1 \\
  -d mail.acme-corp.com \\
  -d mx1.acme-corp.com \\
  -d mta-sts.acme-corp.com \\
  --agree-tos -m security@acme-corp.com --non-interactive

# Inspect certificate SANs and expiry
sudo certbot certificates`,
      },
      {
        stepCode: '2.4',
        title: 'Install Zero-Downtime Auto-Renewal Deploy Hook & Dry-Run Test',
        description:
          'Create a Certbot deploy hook that gracefully reloads Nginx, Postfix, and Dovecot whenever certificates renew, then run `--dry-run` to confirm automated renewal works cleanly.',
        codeLabel: '/etc/letsencrypt/renewal-hooks/deploy/reload-alphanova.sh',
        language: 'bash',
        code: `sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-alphanova.sh <<'EOF'
#!/bin/sh
set -eu
for svc in nginx postfix dovecot; do
  if systemctl is-active --quiet "$svc"; then
    systemctl reload "$svc"
  fi
done
EOF
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-alphanova.sh

# Verify systemd certbot timer and dry-run renewal
sudo systemctl list-timers certbot.timer --no-pager
sudo certbot renew --dry-run`,
      },
    ],
    verification: {
      command:
        'dig +short MX acme-corp.com && dig +short -x 198.51.100.40 && dig +short TXT _dmarc.acme-corp.com',
      expectedOutput: '10 mx1.acme-corp.com. | mx1.acme-corp.com. | "v=DMARC1; p=reject; ..."',
    },
    productionNotes: [
      'Always verify Forward-Confirmed Reverse DNS (A record == PTR record); Gmail and Microsoft 365 reject or spam-folder mail from IPs lacking matching PTR.',
      'Rotate DKIM selectors every 6–12 months by publishing the new TXT selector 48 hours before switching Rspamd signing.',
    ],
  },
  {
    id: 'stage-03',
    stepNumber: '03',
    layer: 'Database & Storage',
    title: 'PostgreSQL 16 (Multi-Tenant RLS), PgBouncer, Redis 7 & S3 WORM Store',
    subtitle:
      'Deploy the relational metadata database with hard Row-Level Security, transaction pooling, ACL-hardened Redis 7 cache, and encrypted S3/WORM object storage.',
    estimatedTime: '35 min',
    prerequisites: [
      'Phase 3 PostgreSQL migration script exported from Tab 03 (`migrations/0001_initial_multitenant_email_schema.sql`)',
      'AWS S3 / GCS / MinIO credentials with KMS encryption and Object Lock permissions',
    ],
    steps: [
      {
        stepCode: '3.1',
        title: 'Install PostgreSQL 16, Enforce SCRAM-SHA-256 + TLS & Create Least-Privilege Roles',
        description:
          'Install PostgreSQL 16, require TLS and `scram-sha-256` authentication, and separate schema migration ownership (`alphanova_migrator`) from the runtime app role (`alphanova_app` with `NOBYPASSRLS`).',
        codeLabel: 'PostgreSQL 16 Installation, TLS Hardening & Role Provisioning',
        language: 'bash',
        code: `sudo apt-get install -y postgresql-16 postgresql-client-16 pgbouncer redis-server

# Enforce SCRAM-SHA-256 password hashing and TLS connections
sudo tee /etc/postgresql/16/main/conf.d/99-alphanova.conf <<'EOF'
listen_addresses = '127.0.0.1,10.20.0.10'
password_encryption = 'scram-sha-256'
ssl = on
ssl_min_protocol_version = 'TLSv1.3'
shared_buffers = '4GB'
effective_cache_size = '12GB'
work_mem = '32MB'
wal_level = 'replica'
EOF
sudo systemctl restart postgresql

# Create least-privilege database roles (NOBYPASSRLS guarantees RLS is always enforced)
sudo -u postgres psql <<'SQL'
CREATE ROLE alphanova_migrator LOGIN PASSWORD 'REPLACE_STRONG_MIGRATOR_SECRET';
CREATE ROLE alphanova_app      LOGIN PASSWORD 'REPLACE_STRONG_APP_SECRET' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE DATABASE alphanova_prod OWNER alphanova_migrator ENCODING 'UTF8';
\\c alphanova_prod
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO alphanova_app;
ALTER DEFAULT PRIVILEGES FOR ROLE alphanova_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO alphanova_app;
SQL`,
      },
      {
        stepCode: '3.2',
        title: 'Apply Multi-Tenant Schema Migration & Verify Row-Level Security (RLS) Isolation',
        description:
          'Run `0001_initial_multitenant_email_schema.sql` as `alphanova_migrator`, then execute an automated cross-tenant isolation probe as `alphanova_app` to prove zero data leaks.',
        codeLabel: 'Apply Schema & Automated RLS Cross-Tenant Isolation Proof',
        language: 'sql',
        code: `-- 1. Run from shell:
-- PGPASSWORD='REPLACE_STRONG_MIGRATOR_SECRET' psql -h 127.0.0.1 -U alphanova_migrator -d alphanova_prod -f migrations/0001_initial_multitenant_email_schema.sql

-- 2. Connect as alphanova_app (NOBYPASSRLS) and verify tenant isolation:
BEGIN;
-- Without tenant context, RLS must return 0 rows
SELECT count(*) AS leak_check_without_tenant FROM messages;

-- Bind Tenant A context for the current transaction only (SET LOCAL)
SET LOCAL app.current_tenant_id = '00000000-0000-0000-0000-000000000001';
SELECT count(*) AS tenant_a_visible_rows FROM messages;

-- Confirm role cannot bypass RLS
SELECT rolname, rolsuper, rolbypassrls
FROM pg_roles
WHERE rolname IN ('alphanova_migrator', 'alphanova_app');
COMMIT;`,
      },
      {
        stepCode: '3.3',
        title: 'Configure PgBouncer Transaction Pooling for High-Concurrency Workloads',
        description:
          'Place PgBouncer in front of PostgreSQL on port 6432 in `transaction` pooling mode so thousands of concurrent API & Dovecot queries multiplex safely while preserving `SET LOCAL` RLS transactions.',
        codeLabel: '/etc/pgbouncer/pgbouncer.ini & userlist.txt',
        language: 'ini',
        code: `; /etc/pgbouncer/pgbouncer.ini
[databases]
alphanova_prod = host=127.0.0.1 port=5432 dbname=alphanova_prod

[pgbouncer]
listen_addr = 127.0.0.1
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
max_client_conn = 2000
default_pool_size = 50
reserve_pool_size = 15
server_reset_query = DISCARD ALL
ignore_startup_parameters = extra_float_digits

; Generate /etc/pgbouncer/userlist.txt from pg_shadow and restart:
; sudo -u postgres psql -Atq -c "SELECT '\"' || rolname || '\" \"' || rolpassword || '\"' FROM pg_authid WHERE rolname='alphanova_app';" | sudo tee /etc/pgbouncer/userlist.txt
; sudo chmod 640 /etc/pgbouncer/userlist.txt && sudo chown postgres:postgres /etc/pgbouncer/userlist.txt
; sudo systemctl enable --now pgbouncer`,
      },
      {
        stepCode: '3.4',
        title: 'Harden Redis 7 with ACL Users, Loopback Binding & Memory Limits',
        description:
          'Disable the default passwordless Redis user, create dedicated least-privilege ACL accounts for the AlphaNova API and Rspamd, and enable AOF persistence for instant session revocation lists.',
        codeLabel: '/etc/redis/redis.conf Hardening & ACL Configuration',
        language: 'bash',
        code: `sudo tee /etc/redis/conf.d/99-alphanova.conf <<'EOF'
bind 127.0.0.1 ::1
protected-mode yes
maxmemory 2gb
maxmemory-policy allkeys-lru
appendonly yes
appendfsync everysec
aclfile /etc/redis/users.acl
EOF

# Include drop-in config if not already referenced
grep -q '99-alphanova.conf' /etc/redis/redis.conf || echo 'include /etc/redis/conf.d/99-alphanova.conf' | sudo tee -a /etc/redis/redis.conf

# Define least-privilege Redis 7 ACL users
sudo tee /etc/redis/users.acl <<'EOF'
user default off
user alphanova_api on >REPLACE_REDIS_API_SECRET ~alphanova:* ~revoked:* +@read +@write +@pubsub +@keyspace +ping
user rspamd_user   on >REPLACE_REDIS_RSPAMD_SECRET ~* +@all -@dangerous
EOF
sudo chown redis:redis /etc/redis/users.acl && sudo chmod 640 /etc/redis/users.acl
sudo systemctl enable --now redis-server
redis-cli --user alphanova_api --pass 'REPLACE_REDIS_API_SECRET' PING`,
      },
      {
        stepCode: '3.5',
        title: 'Provision Encrypted S3 MIME Blob Store & 7-Year WORM Compliance Vault',
        description:
          'Create two isolated S3 buckets: one KMS-encrypted bucket for raw RFC 5322 email MIME blobs/attachments and one S3 Object Lock Compliance Mode bucket for 7-year immutable legal-hold journaling.',
        codeLabel: 'AWS CLI S3 SSE-KMS & Object Lock WORM Provisioning',
        language: 'bash',
        code: `# 1. Primary encrypted MIME & deduplicated attachment bucket (zero public access)
aws s3api create-bucket --bucket alphanova-mime-blobs --region us-east-1
aws s3api put-public-access-block --bucket alphanova-mime-blobs \\
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-versioning --bucket alphanova-mime-blobs --versioning-configuration Status=Enabled
aws s3api put-bucket-encryption --bucket alphanova-mime-blobs \\
  --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"aws:kms"}}]}'

# 2. Immutable 7-year WORM Compliance Journaling Vault (Object Lock)
aws s3api create-bucket --bucket alphanova-compliance-worm --region us-east-1 --object-lock-enabled-for-bucket
aws s3api put-public-access-block --bucket alphanova-compliance-worm \\
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-object-lock-configuration --bucket alphanova-compliance-worm \\
  --object-lock-configuration '{"ObjectLockEnabled":"Enabled","Rule":{"DefaultRetention":{"Mode":"COMPLIANCE","Years":7}}}'`,
      },
    ],
    verification: {
      command:
        'psql "$DATABASE_URL" -c "BEGIN; SET LOCAL app.current_tenant_id = \'00000000-0000-0000-0000-000000000001\'; SELECT count(*) FROM messages; COMMIT;" && redis-cli --user alphanova_api --pass "$REDIS_API_SECRET" PING',
      expectedOutput:
        'Returns only rows matching tenant_id = 00000000-0000-0000-0000-000000000001 (0 rows without context) and Redis replies PONG.',
    },
    productionNotes: [
      'Never connect the web/API server using a PostgreSQL superuser or table owner — PostgreSQL skips RLS checks for table owners unless `FORCE ROW LEVEL SECURITY` is enabled.',
      'Always use `SET LOCAL app.current_tenant_id` inside an explicit transaction block when running behind PgBouncer `pool_mode = transaction` so tenant context never leaks across pooled connections.',
    ],
  },
  {
    id: 'stage-04',
    stepNumber: '04',
    layer: 'Mail Engines',
    title: 'Postfix MTA, Dovecot IMAP4rev2/LMTP, Rspamd & ClamAV',
    subtitle:
      'Configure RFC-compliant SMTP transport, PostgreSQL virtual routing, encrypted IMAP storage with OAuth2/quotas, 2048-bit DKIM signing, and antivirus/phishing milter inspection.',
    estimatedTime: '45 min',
    prerequisites: [
      'Valid SAN TLS certificates in `/etc/letsencrypt/live/mail.acme-corp.com/`',
      'PostgreSQL 16 and Redis 7 running from Stage 03 with `domains` and `mailboxes` tables created',
    ],
    steps: [
      {
        stepCode: '4.1',
        title: 'Install Mail Stack & Configure Postfix Core Security (`/etc/postfix/main.cf`)',
        description:
          'Install Postfix, Dovecot, Rspamd, and ClamAV, then configure Postfix with mandatory TLS 1.2/1.3, DANE egress verification, strict anti-open-relay controls, and Rspamd milter `tempfail` protection.',
        codeLabel: 'Install Packages & Write /etc/postfix/main.cf',
        language: 'bash',
        code: `sudo apt-get install -y postfix postfix-pgsql dovecot-core dovecot-imapd dovecot-lmtpd dovecot-pgsql dovecot-sieve rspamd clamav-daemon clamav-freshclam

sudo tee /etc/postfix/main.cf <<'EOF'
myhostname = mx1.acme-corp.com
mydestination = localhost
inet_interfaces = all
inet_protocols = all
message_size_limit = 36700160
mailbox_size_limit = 0

# Mandatory modern TLS (RFC 8996)
smtpd_tls_cert_file = /etc/letsencrypt/live/mail.acme-corp.com/fullchain.pem
smtpd_tls_key_file  = /etc/letsencrypt/live/mail.acme-corp.com/privkey.pem
smtpd_tls_security_level = may
smtp_tls_security_level  = dane
smtp_dns_support_level   = dnssec
smtpd_tls_protocols = >=TLSv1.2
smtp_tls_protocols  = >=TLSv1.2
smtpd_tls_mandatory_ciphers = high

# Multi-tenant PostgreSQL virtual routing -> Dovecot LMTP
virtual_mailbox_domains = pgsql:/etc/postfix/pgsql-virtual-domains.cf
virtual_mailbox_maps    = pgsql:/etc/postfix/pgsql-virtual-mailboxes.cf
virtual_transport       = lmtp:unix:private/dovecot-lmtp

# Anti-open-relay & authenticated submission via Dovecot SASL/OAuth2
smtpd_sasl_type = dovecot
smtpd_sasl_path = private/auth
smtpd_relay_restrictions = permit_mynetworks, permit_sasl_authenticated, reject_unauth_destination
smtpd_recipient_restrictions = reject_non_fqdn_recipient, reject_unknown_recipient_domain

# Rspamd Milter (SPF/DKIM/DMARC verification, DKIM signing, AV/Phishing)
smtpd_milters = inet:127.0.0.1:11332
non_smtpd_milters = inet:127.0.0.1:11332
milter_default_action = tempfail
EOF`,
      },
      {
        stepCode: '4.2',
        title: 'Configure Postfix PostgreSQL Routing Maps & Encrypted Submission (`master.cf`)',
        description:
          'Wire Postfix to query active tenant domains and mailboxes from PostgreSQL, and enforce mandatory TLS encryption on ports 587 (STARTTLS) and 465 (SMTPS) so credentials never cross cleartext sockets.',
        codeLabel: '/etc/postfix/pgsql-virtual-*.cf & /etc/postfix/master.cf (Submission Excerpt)',
        language: 'ini',
        code: `; /etc/postfix/pgsql-virtual-domains.cf (chmod 640 root:postfix)
hosts = 127.0.0.1:6432
user = alphanova_app
password = REPLACE_STRONG_APP_SECRET
dbname = alphanova_prod
query = SELECT 1 FROM domains WHERE fqdn = '%s' AND verified_at IS NOT NULL

; /etc/postfix/pgsql-virtual-mailboxes.cf (chmod 640 root:postfix)
hosts = 127.0.0.1:6432
user = alphanova_app
password = REPLACE_STRONG_APP_SECRET
dbname = alphanova_prod
query = SELECT 1 FROM mailboxes WHERE address = '%s'

; Append encrypted submission services to /etc/postfix/master.cf
submission inet n       -       y       -       -       smtpd
  -o syslog_name=postfix/submission
  -o smtpd_tls_security_level=encrypt
  -o smtpd_sasl_auth_enable=yes
  -o smtpd_sasl_type=dovecot
  -o smtpd_sasl_path=private/auth
  -o smtpd_client_restrictions=permit_sasl_authenticated,reject

submissions inet n      -       y       -       -       smtpd
  -o syslog_name=postfix/submissions
  -o smtpd_tls_wrappermode=yes
  -o smtpd_sasl_auth_enable=yes
  -o smtpd_sasl_type=dovecot
  -o smtpd_sasl_path=private/auth
  -o smtpd_client_restrictions=permit_sasl_authenticated,reject`,
      },
      {
        stepCode: '4.3',
        title: 'Configure Dovecot IMAP4rev2, Private LMTP Socket, OAuth2 Auth & Storage Quotas',
        description:
          'Configure Dovecot to accept OAuth2 (`XOAUTH2`/`OAUTHBEARER`), expose the private LMTP and SASL sockets to Postfix, enforce per-mailbox quotas, and run server-side Sieve filtering.',
        codeLabel: '/etc/dovecot/conf.d/99-alphanova.conf',
        language: 'ini',
        code: `protocols = imap lmtp sieve
ssl = required
ssl_min_protocol = TLSv1.2
ssl_cert = </etc/letsencrypt/live/mail.acme-corp.com/fullchain.pem
ssl_key  = </etc/letsencrypt/live/mail.acme-corp.com/privkey.pem

# OAuth2 / OIDC bearer token authentication (no static IMAP passwords)
auth_mechanisms = oauthbearer xoauth2 plain
passdb {
  driver = oauth2
  mechanisms = oauthbearer xoauth2
  args = /etc/dovecot/dovecot-oauth2.conf.ext
}

# Private LMTP & SASL auth sockets shared with chrooted Postfix
service lmtp {
  unix_listener /var/spool/postfix/private/dovecot-lmtp {
    mode = 0600
    user = postfix
    group = postfix
  }
}
service auth {
  unix_listener /var/spool/postfix/private/auth {
    mode = 0660
    user = postfix
    group = postfix
  }
}

# Mail storage layout, Sieve server-side rules & quota enforcement
mail_location = maildir:/var/vmail/%d/%n/Maildir
mail_plugins = $mail_plugins quota
protocol lmtp {
  mail_plugins = $mail_plugins sieve quota
}
plugin {
  quota = count:User quota
  quota_vsizes = yes
  quota_grace = 5%%
  quota_status_overquota = "552 5.2.2 Mailbox storage quota exceeded"
}`,
      },
      {
        stepCode: '4.4',
        title: 'Generate 2048-Bit Rspamd DKIM Keypair & Multi-Domain Signing Policy',
        description:
          'Generate an isolated 2048-bit RSA DKIM private key with strict `0600` permissions, map per-domain selectors in Rspamd `dkim_signing.conf`, and output the TXT record for Stage 02 DNS.',
        codeLabel: 'DKIM Keygen & /etc/rspamd/local.d/dkim_signing.conf',
        language: 'bash',
        code: `sudo mkdir -p /var/lib/rspamd/dkim
sudo rspamadm dkim_keygen -b 2048 -s m2026q4 -d acme-corp.com \\
  -k /var/lib/rspamd/dkim/acme-corp.com.m2026q4.key > /tmp/dkim-dns-record.txt
sudo chown -R _rspamd:_rspamd /var/lib/rspamd/dkim
sudo chmod 600 /var/lib/rspamd/dkim/*.key

sudo tee /etc/rspamd/local.d/dkim_signing.conf <<'EOF'
allow_username_mismatch = true;
sign_authenticated = true;
use_domain = "header";
path = "/var/lib/rspamd/dkim/$domain.$selector.key";
selector = "m2026q4";
EOF

# Print DNS TXT record to publish in authoritative DNS
cat /tmp/dkim-dns-record.txt`,
      },
      {
        stepCode: '4.5',
        title: 'Wire ClamAV Antivirus & Redis Bayesian/Rate-Limiting into Rspamd',
        description:
          'Update ClamAV virus signatures, attach the local ClamAV socket to Rspamd antivirus scanning, bind Rspamd to the ACL-authenticated Redis 7 store, and restart all mail daemons.',
        codeLabel: 'ClamAV + Rspamd Redis & Antivirus Configuration',
        language: 'bash',
        code: `# Update ClamAV signature database and start daemon
sudo systemctl stop clamav-freshclam || true
sudo freshclam
sudo systemctl enable --now clamav-freshclam clamav-daemon

# Connect Rspamd to Redis 7 (ACL auth) for Bayes, greylisting & rate-limits
sudo tee /etc/rspamd/local.d/redis.conf <<'EOF'
servers = "127.0.0.1:6379";
username = "rspamd_user";
password = "REPLACE_REDIS_RSPAMD_SECRET";
EOF

# Enable ClamAV attachment scanning in Rspamd
sudo tee /etc/rspamd/local.d/antivirus.conf <<'EOF'
clamav {
  action = "reject";
  scan_mime_parts = true;
  type = "clamav";
  servers = "/var/run/clamav/clamd.ctl";
  symbol = "CLAM_VIRUS";
}
EOF

sudo rspamadm configtest && sudo postfix check
sudo systemctl enable --now postfix dovecot rspamd
sudo systemctl restart postfix dovecot rspamd`,
      },
    ],
    verification: {
      command:
        'sudo postfix check && sudo doveadm service status && rspamc stat | head -n 12 && sudo clamdscan --version',
      expectedOutput:
        'Zero Postfix config warnings; Dovecot imap-login/lmtp active; Rspamd responding with healthy uptime; ClamAV daemon signature DB loaded.',
    },
    productionNotes: [
      'Set `milter_default_action = tempfail` (4xx) rather than `accept` so transient Rspamd restarts never allow unscanned mail to bypass anti-spam/AV policies.',
      'Ensure `/etc/postfix/pgsql-virtual-*.cf` files are `chmod 640` and owned by `root:postfix` so database credentials are unreadable by unprivileged local users.',
    ],
  },
  {
    id: 'stage-05',
    stepNumber: '05',
    layer: 'Database & Storage',
    title: 'OpenSearch Full-Text Index & Async Event Workers (Kafka)',
    subtitle:
      'Enable sub-220ms fuzzy search across subjects/bodies plus asynchronous Kafka workers for WORM journaling, quota threshold alerting, and auto-archive sweeps.',
    estimatedTime: '30 min',
    prerequisites: [
      'Docker Compose v2 running on the private VPC subnet (Stage 01)',
      'PostgreSQL 16 and S3 buckets accessible from worker nodes (Stage 03)',
    ],
    steps: [
      {
        stepCode: '5.1',
        title: 'Deploy OpenSearch 2.x & Redpanda (Kafka-Compatible) via Docker Compose',
        description:
          'Provision a loopback/VPC-bound OpenSearch 2.18 node (4 GB JVM heap) alongside a Redpanda Kafka-compatible event broker with persistent data volumes.',
        codeLabel: '/opt/alphanova/infra/docker-compose.data.yml',
        language: 'yaml',
        code: `services:
  opensearch:
    image: opensearchproject/opensearch:2.18.0
    restart: unless-stopped
    environment:
      - discovery.type=single-node
      - OPENSEARCH_INITIAL_ADMIN_PASSWORD=\${OPENSEARCH_ADMIN_PASSWORD}
      - "OPENSEARCH_JAVA_OPTS=-Xms4g -Xmx4g"
      - bootstrap.memory_lock=true
    ulimits:
      memlock: { soft: -1, hard: -1 }
      nofile:  { soft: 65536, hard: 65536 }
    volumes:
      - opensearch_data:/usr/share/opensearch/data
    ports:
      - "127.0.0.1:9200:9200"

  redpanda:
    image: docker.redpanda.com/redpandadata/redpanda:v24.2.8
    restart: unless-stopped
    command:
      - redpanda start --overprovisioned --smp 2 --memory 2G
      - --kafka-addr internal://0.0.0.0:9092
      - --advertise-kafka-addr internal://127.0.0.1:9092
    volumes:
      - redpanda_data:/var/lib/redpanda/data
    ports:
      - "127.0.0.1:9092:9092"

volumes:
  opensearch_data:
  redpanda_data:`,
      },
      {
        stepCode: '5.2',
        title: 'Register AlphaNova Multi-Tenant Fuzzy Mail Search Index Template',
        description:
          'Create the `alphanova_messages` index template with keyword-indexed `tenant_id`/`mailbox_id` filters and edge-ngram + standard text analyzers for instant fuzzy search.',
        codeLabel: 'OpenSearch Index Template Registration',
        language: 'bash',
        code: `docker compose -f /opt/alphanova/infra/docker-compose.data.yml up -d

curl -sk -u "admin:\${OPENSEARCH_ADMIN_PASSWORD}" \\
  -X PUT "https://127.0.0.1:9200/_index_template/alphanova_messages" \\
  -H 'Content-Type: application/json' -d '{
  "index_patterns": ["alphanova-msg-*"],
  "template": {
    "settings": {
      "number_of_shards": 4,
      "number_of_replicas": 1,
      "analysis": {
        "analyzer": {
          "mail_fuzzy": { "type": "standard", "stopwords": "_english_" }
        }
      }
    },
    "mappings": {
      "properties": {
        "tenant_id":      { "type": "keyword" },
        "mailbox_id":     { "type": "keyword" },
        "folder":         { "type": "keyword" },
        "sender_email":   { "type": "keyword" },
        "has_attachment": { "type": "boolean" },
        "subject":        { "type": "text", "analyzer": "mail_fuzzy" },
        "body_text":      { "type": "text", "analyzer": "mail_fuzzy" },
        "sent_at":        { "type": "date" }
      }
    }
  }
}'`,
      },
      {
        stepCode: '5.3',
        title: 'Create Production Kafka Topics with Retention & Partition Policies',
        description:
          'Provision partitioned event topics for inbound/outbound mail ingestion, message recall finalization, quota threshold notifications, and asynchronous mailbox PST/MBOX export jobs.',
        codeLabel: 'Redpanda / Kafka Topic Provisioning',
        language: 'bash',
        code: `for topic in \\
  mail.inbound.received \\
  mail.outbound.sent \\
  mail.recall.finalized \\
  mail.quota.threshold \\
  mail.export.requested; do
  docker compose -f /opt/alphanova/infra/docker-compose.data.yml exec -T redpanda \\
    rpk topic create "$topic" \\
      --partitions 6 \\
      --replicas 1 \\
      -c retention.ms=604800000 \\
      -c cleanup.policy=delete
done

docker compose -f /opt/alphanova/infra/docker-compose.data.yml exec -T redpanda rpk topic list`,
      },
      {
        stepCode: '5.4',
        title: 'Deploy Async Event Worker (OpenSearch Indexing, WORM Journaling & Quota Alerts)',
        description:
          'Run a dedicated consumer worker that reads `mail.inbound.received` and `mail.outbound.sent` events, indexes messages with mandatory `routing=tenant_id`, archives WORM compliance copies, and dispatches 80%/90%/95% quota alerts.',
        codeLabel: '/opt/alphanova/app/workers/mailEventWorker.ts',
        language: 'typescript',
        code: `import { Kafka } from 'kafkajs';
import { Client as OpenSearchClient } from '@opensearch-project/opensearch';
import { S3Client, CopyObjectCommand } from '@aws-sdk/client-s3';

const kafka = new Kafka({ clientId: 'alphanova-worker', brokers: ['127.0.0.1:9092'] });
const os = new OpenSearchClient({
  node: process.env.OPENSEARCH_URL!,
  auth: { username: process.env.OPENSEARCH_USERNAME!, password: process.env.OPENSEARCH_PASSWORD! },
});
const s3 = new S3Client({ region: process.env.S3_REGION! });

async function startWorker() {
  const consumer = kafka.consumer({ groupId: 'alphanova-mail-indexers' });
  await consumer.connect();
  await consumer.subscribe({ topics: ['mail.inbound.received', 'mail.outbound.sent'] });

  await consumer.run({
    eachMessage: async ({ message }) => {
      if (!message.value) return;
      const evt = JSON.parse(message.value.toString());

      // 1. Index metadata/text into OpenSearch with hard tenant_id shard routing
      await os.index({
        index: \`alphanova-msg-\${evt.sentAt.slice(0, 7)}\`,
        id: evt.messageId,
        routing: evt.tenantId,
        body: {
          tenant_id: evt.tenantId,
          mailbox_id: evt.mailboxId,
          folder: evt.folder,
          sender_email: evt.senderEmail,
          has_attachment: evt.hasAttachment,
          subject: evt.subject,
          body_text: evt.bodyText,
          sent_at: evt.sentAt,
        },
      });

      // 2. Replicate canonical MIME object into 7-year WORM Compliance Vault if legal hold active
      if (evt.legalHoldActive && evt.s3MimeKey) {
        await s3.send(new CopyObjectCommand({
          Bucket: process.env.S3_WORM_JOURNAL_BUCKET!,
          CopySource: \`\${process.env.S3_MIME_BUCKET}/\${evt.s3MimeKey}\`,
          Key: \`worm/\${evt.tenantId}/\${evt.messageId}.eml\`,
        }));
      }
    },
  });
}

startWorker().catch((err) => { console.error(err); process.exit(1); });`,
      },
    ],
    verification: {
      command:
        'curl -sk -u "admin:${OPENSEARCH_ADMIN_PASSWORD}" https://127.0.0.1:9200/_cluster/health | jq .status && docker compose -f /opt/alphanova/infra/docker-compose.data.yml exec -T redpanda rpk topic list',
      expectedOutput:
        '"green" (or "yellow" on single-node staging) and all 5 mail.* Kafka topics listed with 6 partitions each.',
    },
    productionNotes: [
      'Always route OpenSearch queries with `?routing=<tenant_id>` and a server-injected `term: { tenant_id }` filter — never accept tenant IDs from browser query strings.',
      'Offload attachment OCR (PDF/DOCX text extraction) to async Kafka consumers so synchronous SMTP/LMTP delivery stays under 250ms.',
    ],
  },
  {
    id: 'stage-06',
    stepNumber: '06',
    layer: 'Backend & Identity',
    title: 'Environment Secrets, OIDC / Passkey SSO & RBAC Revocation',
    subtitle:
      'Generate cryptographic signing keys, configure production environment secrets, enable OIDC + FIDO2 Passkey verification, and wire sub-2-second Redis session revocation.',
    estimatedTime: '25 min',
    prerequisites: [
      'Enterprise IdP app registration (Microsoft Entra ID, Okta, Google Workspace, or Keycloak) with HTTPS callback URL',
      'Database, Redis, S3, and OpenSearch credentials ready from Stages 03 & 05',
    ],
    steps: [
      {
        stepCode: '6.1',
        title: 'Generate Cryptographic Secrets & Author `/etc/alphanova/alphanova.env`',
        description:
          'Generate 256-bit cryptographic secrets via `openssl rand -hex 32` and store all runtime credentials, OIDC settings, Super Admin bootstrap password, and optional `GEMINI_API_KEY` in a root-owned environment file.',
        codeLabel: '/etc/alphanova/alphanova.env (Generate Keys & Save Outside Git)',
        language: 'env',
        code: `# Generate strong signing keys first:
# openssl rand -hex 32

NODE_ENV=production
PORT=3000
HOST=127.0.0.1
APP_PUBLIC_URL=https://mail.acme-corp.com

# PostgreSQL (connect via PgBouncer on 6432 using NOBYPASSRLS role)
DATABASE_URL=postgresql://alphanova_app:REPLACE_STRONG_APP_SECRET@127.0.0.1:6432/alphanova_prod?sslmode=require

# Redis 7 ACL Session, Rate-Limit & Instant Revocation Store
REDIS_URL=redis://alphanova_api:REPLACE_REDIS_API_SECRET@127.0.0.1:6379/0

# S3 Encrypted MIME & 7-Year WORM Compliance Buckets
S3_REGION=us-east-1
S3_MIME_BUCKET=alphanova-mime-blobs
S3_WORM_JOURNAL_BUCKET=alphanova-compliance-worm

# OpenSearch Full-Text Search
OPENSEARCH_URL=https://127.0.0.1:9200
OPENSEARCH_USERNAME=admin
OPENSEARCH_PASSWORD=REPLACE_OPENSEARCH_SECRET

# Enterprise OIDC / SSO (PKCE + FIDO2 Passkeys)
OIDC_ISSUER_URL=https://login.microsoftonline.com/<TENANT_GUID>/v2.0
OIDC_CLIENT_ID=alphanova-enterprise-webmail
OIDC_CLIENT_SECRET=REPLACE_OIDC_SECRET
WEBAUTHN_RP_ID=mail.acme-corp.com
SESSION_SIGNING_KEY=REPLACE_64_CHAR_HEX_SECRET

# Bootstrap Break-Glass Super Admin & Default Provisioning Overrides
ALPHANOVA_SUPERADMIN_PASSWORD=REPLACE_HIGH_ENTROPY_SUPERADMIN_SECRET
ALPHANOVA_MAILBOX_PASSWORD=REPLACE_INITIAL_PROVISIONING_SECRET

# Multi-Model AI Engine API Gateway (/api/ai/engines, /api/ai/summarize-thread, /api/quick-category)
GEMINI_API_KEY=REPLACE_WITH_GOOGLE_GEMINI_API_KEY
ANTHROPIC_API_KEY=REPLACE_WITH_ANTHROPIC_CLAUDE_API_KEY
OPENAI_API_KEY=REPLACE_WITH_OPENAI_CHATGPT_API_KEY
LLAMA_API_KEY=REPLACE_WITH_GROQ_TOGETHER_OR_OPENROUTER_LLAMA_KEY
CUSTOM_LLM_API_KEY=REPLACE_WITH_CUSTOM_OPENAI_COMPATIBLE_KEY`,
      },
      {
        stepCode: '6.2',
        title: 'Provision System Service Account & Lock Down Secret File Permissions',
        description:
          'Create the unprivileged `alphanova` system user with `/usr/sbin/nologin` shell and lock `/etc/alphanova/alphanova.env` to `0640 root:alphanova` so no other local account can inspect secrets.',
        codeLabel: 'Service Account & 0640 Secret File Hardening',
        language: 'bash',
        code: `sudo useradd --system --home /opt/alphanova --shell /usr/sbin/nologin alphanova || true
sudo mkdir -p /etc/alphanova /opt/alphanova/app /opt/alphanova/app/tmp
sudo chown root:alphanova /etc/alphanova/alphanova.env
sudo chmod 640 /etc/alphanova/alphanova.env
sudo chown -R alphanova:alphanova /opt/alphanova

# Verify zero world/other readability
stat -c "%a %U:%G %n" /etc/alphanova/alphanova.env`,
      },
      {
        stepCode: '6.3',
        title: 'Configure OIDC + PKCE Session & FIDO2 Passkey Verification Middleware',
        description:
          'Validate signed JWTs against your enterprise IdP JWKS endpoint, enforce `HttpOnly; Secure; SameSite=Lax` cookies, and require WebAuthn/FIDO2 MFA assertions for `super_admin` and `tenant_admin` routes.',
        codeLabel: 'Express OIDC JWKS & Admin MFA Guard Middleware',
        language: 'typescript',
        code: `import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { Request, Response, NextFunction } from 'express';
import { createClient } from 'redis';

const jwks = createRemoteJWKSet(
  new URL(\`\${process.env.OIDC_ISSUER_URL}/discovery/v2.0/keys\`)
);
const redis = createClient({ url: process.env.REDIS_URL });
await redis.connect();

export async function requireAuthenticatedSession(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.alphanova_session || req.headers.authorization?.replace(/^Bearer\\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Authentication required' });

  try {
    const { payload } = await jwtVerify(token, jwks, {
      issuer: process.env.OIDC_ISSUER_URL,
      audience: process.env.OIDC_CLIENT_ID,
    });

    // Reject revoked sessions or suspended users within < 2 seconds
    const isRevoked = await redis.get(\`revoked:jti:\${payload.jti}\`);
    const userSuspended = await redis.get(\`revoked:user:\${payload.sub}\`);
    if (isRevoked || userSuspended) {
      return res.status(401).json({ error: 'Session revoked by security policy' });
    }

    // Enforce phishing-resistant MFA (amr includes 'hwk' or 'mfa') for admin roles
    const role = String(payload.role ?? 'member');
    const amr = Array.isArray(payload.amr) ? payload.amr : [];
    if ((role === 'super_admin' || role === 'tenant_admin') && !amr.some((m) => ['hwk', 'mfa', 'fido'].includes(String(m)))) {
      return res.status(403).json({ error: 'FIDO2/Passkey MFA required for admin access' });
    }

    res.locals.auth = { userId: payload.sub, tenantId: payload.tenant_id, role, jti: payload.jti };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired access token' });
  }
}`,
      },
      {
        stepCode: '6.4',
        title: 'Wire SCIM 2.0 Suspension & Instant Redis + Dovecot IMAP Revocation',
        description:
          'When an HR system (SCIM 2.0) or Tenant Admin suspends a user or wipes a mobile device, write the user key to Redis and kick active Dovecot IMAP sockets immediately via `doveadm kick`.',
        codeLabel: 'Instant User Suspension & IMAP Socket Termination Script',
        language: 'bash',
        code: `# Revoke user webmail JWTs in Redis (TTL >= max access token lifetime)
USER_ID="u-claire-vance"
USER_EMAIL="claire.vance@acme-corp.com"

redis-cli --user alphanova_api --pass "$REDIS_API_SECRET" \\
  SETEX "revoked:user:$USER_ID" 86400 "suspended_by_scim"

# Terminate all active IMAP IDLE / submission sockets for this mailbox within < 1s
sudo doveadm kick "$USER_EMAIL"

# Verify zero active IMAP connections remain
sudo doveadm who "$USER_EMAIL"`,
      },
    ],
    verification: {
      command:
        'stat -c "%a %U:%G %n" /etc/alphanova/alphanova.env && curl -sf "$OIDC_ISSUER_URL/.well-known/openid-configuration" | jq .issuer',
      expectedOutput:
        '640 root:alphanova /etc/alphanova/alphanova.env | Valid OIDC discovery JSON returning your IdP issuer URL.',
    },
    productionNotes: [
      'In Kubernetes or AWS/GCP production clusters, inject secrets via External Secrets Operator, AWS Secrets Manager, or GCP Secret Manager rather than static disk files.',
      'Validate every incoming OIDC callback `state`, `nonce`, and PKCE `code_verifier`, and set `HttpOnly; Secure; SameSite=Lax` on all auth cookies.',
    ],
  },
  {
    id: 'stage-07',
    stepNumber: '07',
    layer: 'Frontend & Edge',
    title: 'Frontend SPA Build, Backend API Server & Systemd Deployment',
    subtitle:
      'Checkout the pinned release tag, run deterministic dependency installation and TypeScript lint checks, compile the Vite SPA bundle, and launch the hardened systemd backend.',
    estimatedTime: '20 min',
    prerequisites: [
      'Node.js 22 LTS installed (Stage 01) and `/etc/alphanova/alphanova.env` provisioned (Stage 06)',
      'Read-only Git deploy key or CI artifact bundle available for `/opt/alphanova/app`',
    ],
    steps: [
      {
        stepCode: '7.1',
        title: 'Clone Pinned Release Tag, Run Deterministic `npm ci` & Verify TypeScript Lint',
        description:
          'Fetch a signed Git release tag (never deploy floating `main` directly to production), install exact lockfile versions via `npm ci`, and gate the build on zero TypeScript errors.',
        codeLabel: 'Release Checkout, Deterministic Install & Lint Gate',
        language: 'bash',
        code: `sudo -u deploy git clone --branch v2.4.0 --depth 1 git@github.com:acme-corp/alphanova-mail.git /opt/alphanova/app
cd /opt/alphanova/app

# Clean reproducible dependency install strictly matching package-lock.json
npm ci

# Fail fast if any TypeScript or import error exists
npm run lint`,
      },
      {
        stepCode: '7.2',
        title: 'Compile Production Vite Webmail Bundle & Verify Hashed Assets',
        description:
          'Build the optimized production React + Tailwind SPA into `/opt/alphanova/app/dist`, confirm content-hashed asset bundles exist, and assign runtime ownership to the `alphanova` user.',
        codeLabel: 'Production Vite Build & Ownership Handoff',
        language: 'bash',
        code: `cd /opt/alphanova/app

# Compile production SPA bundle into dist/
NODE_ENV=production npm run build

# Verify index.html and hashed JS/CSS chunks exist
ls -lh dist/index.html dist/assets/

# Hand compiled application files over to unprivileged runtime user
sudo chown -R alphanova:alphanova /opt/alphanova/app`,
      },
      {
        stepCode: '7.3',
        title: 'Create Hardened Systemd Service Unit (`/etc/systemd/system/alphanova-api.service`)',
        description:
          'Run `server.ts` under `systemd` with kernel sandboxing (`ProtectSystem=strict`, `NoNewPrivileges=true`, `PrivateTmp=true`), high file descriptor limits, and automatic crash recovery.',
        codeLabel: '/etc/systemd/system/alphanova-api.service',
        language: 'ini',
        code: `[Unit]
Description=AlphaNova Mail API & Webmail Server
After=network-online.target postgresql.service pgbouncer.service redis-server.service
Wants=network-online.target postgresql.service redis-server.service

[Service]
Type=simple
User=alphanova
Group=alphanova
WorkingDirectory=/opt/alphanova/app
EnvironmentFile=/etc/alphanova/alphanova.env
ExecStart=/usr/bin/npx tsx server.ts
Restart=always
RestartSec=3
TimeoutStopSec=20

# Kernel sandboxing & resource limits
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/opt/alphanova/app/tmp
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target`,
      },
      {
        stepCode: '7.4',
        title: 'Enable Service, Tail Startup Logs & Verify Loopback Listener (`127.0.0.1:3000`)',
        description:
          'Reload systemd, enable and start `alphanova-api.service`, inspect `journalctl` for clean boot, and confirm port 3000 binds strictly to loopback `127.0.0.1`.',
        codeLabel: 'Start Service & Confirm Loopback-Only Binding',
        language: 'bash',
        code: `sudo systemctl daemon-reload
sudo systemctl enable --now alphanova-api.service
sudo systemctl status alphanova-api.service --no-pager

# Confirm API is bound strictly to 127.0.0.1:3000 (not 0.0.0.0)
ss -tlnp | grep ':3000'
journalctl -u alphanova-api.service -n 30 --no-pager`,
      },
    ],
    verification: {
      command:
        'ls -lh /opt/alphanova/app/dist/index.html && curl -sS -o /dev/null -w "%{http_code}\\n" http://127.0.0.1:3000/',
      expectedOutput: 'dist/index.html present (~2–5 KB) and HTTP 200 returned from 127.0.0.1:3000.',
    },
    productionNotes: [
      'For zero-downtime deployments, run 2+ stateless API replicas behind an Nginx `upstream` block or Kubernetes Deployment with `maxUnavailable: 0` and HTTP readiness probes.',
      'Always keep `package-lock.json` committed so CI/CD builds produce byte-identical dependency trees.',
    ],
  },
  {
    id: 'stage-08',
    stepNumber: '08',
    layer: 'Frontend & Edge',
    title: 'Nginx Reverse Proxy, TLS 1.3 Termination & MTA-STS Policy Host',
    subtitle:
      'Serve hashed React SPA assets at wire speed, proxy `/api/*` with rate limiting and attachment caps, enforce strict security headers, and host RFC 8461 MTA-STS.',
    estimatedTime: '20 min',
    prerequisites: [
      'Compiled frontend bundle in `/opt/alphanova/app/dist` (Stage 07)',
      '`alphanova-api.service` running on `127.0.0.1:3000` and SAN TLS cert issued (Stage 02)',
    ],
    steps: [
      {
        stepCode: '8.1',
        title: 'Install Nginx & Configure TLS 1.3 Virtual Hosts, SPA Caching, API Proxy & MTA-STS',
        description:
          'Install Nginx, force HTTP → HTTPS 301 redirects, serve `/assets/` with immutable 1-year caching, rate-limit `/api/`, cap request payloads to 35 MB (matching Postfix), and serve `/.well-known/mta-sts.txt`.',
        codeLabel: '/etc/nginx/sites-available/alphanova.conf',
        language: 'nginx',
        code: `limit_req_zone $binary_remote_addr zone=alphanova_api:10m rate=30r/s;

upstream alphanova_api_upstream {
    server 127.0.0.1:3000 max_fails=3 fail_timeout=15s;
    keepalive 32;
}

server {
    listen 80;
    listen [::]:80;
    server_name mail.acme-corp.com mta-sts.acme-corp.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name mail.acme-corp.com;

    ssl_certificate     /etc/letsencrypt/live/mail.acme-corp.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mail.acme-corp.com/privkey.pem;
    include /etc/nginx/snippets/alphanova-security.conf;

    client_max_body_size 35m;
    root /opt/alphanova/app/dist;
    index index.html;

    # Immutable cache for Vite content-hashed JS/CSS assets
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files $uri =404;
    }

    # Backend API proxy with rate limiting & HTTP/1.1 keepalive
    location /api/ {
        limit_req zone=alphanova_api burst=60 nodelay;
        proxy_pass http://alphanova_api_upstream;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    # SPA client-side routing fallback (never cache index.html)
    location / {
        add_header Cache-Control "no-cache";
        try_files $uri $uri/ /index.html;
    }
}

# RFC 8461 MTA-STS Policy Host
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name mta-sts.acme-corp.com;
    ssl_certificate     /etc/letsencrypt/live/mail.acme-corp.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mail.acme-corp.com/privkey.pem;
    include /etc/nginx/snippets/alphanova-security.conf;

    location = /.well-known/mta-sts.txt {
        default_type text/plain;
        return 200 "version: STSv1\\nmode: enforce\\nmx: mx1.acme-corp.com\\nmax_age: 604800\\n";
    }
}`,
      },
      {
        stepCode: '8.2',
        title: 'Create Hardened TLS 1.3, OCSP Stapling & Security Headers Snippet',
        description:
          'Centralize modern TLS 1.2/1.3 ciphers, OCSP stapling, HSTS preload, `X-Frame-Options: DENY`, `X-Content-Type-Options`, and strict `Content-Security-Policy` headers in a reusable Nginx snippet.',
        codeLabel: '/etc/nginx/snippets/alphanova-security.conf',
        language: 'nginx',
        code: `ssl_protocols TLSv1.2 TLSv1.3;
ssl_prefer_server_ciphers off;
ssl_session_timeout 1d;
ssl_session_cache shared:SSL:20m;
ssl_session_tickets off;
ssl_stapling on;
ssl_stapling_verify on;
resolver 1.1.1.1 9.9.9.9 valid=300s;
resolver_timeout 5s;

# Enterprise HTTP Security Headers
add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://mail.acme-corp.com; frame-ancestors 'none';" always;`,
      },
      {
        stepCode: '8.3',
        title: 'Validate Nginx Configuration, Enable Site & Reload Zero-Downtime',
        description:
          'Install Nginx if absent, disable the default Ubuntu welcome site, symlink `alphanova.conf`, verify syntax with `nginx -t`, and reload gracefully.',
        codeLabel: 'Enable Production Nginx Site & Reload',
        language: 'bash',
        code: `sudo apt-get install -y nginx
sudo ln -sf /etc/nginx/sites-available/alphanova.conf /etc/nginx/sites-enabled/alphanova.conf
sudo rm -f /etc/nginx/sites-enabled/default

# Validate syntax before touching live worker processes
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx`,
      },
      {
        stepCode: '8.4',
        title: 'Verify TLS 1.3 Handshake, HSTS/CSP Headers, API Proxy & MTA-STS Policy',
        description:
          'Probe the live HTTPS endpoints to verify HTTP/2 + TLS 1.3 negotiation, HSTS and CSP headers, HTTP→HTTPS 301 redirection, and a valid `STSv1` MTA-STS policy.',
        codeLabel: 'Live Edge TLS & Header Validation Commands',
        language: 'bash',
        code: `# 1. Verify HTTP -> HTTPS 301 redirect
curl -sI http://mail.acme-corp.com | grep -iE "^HTTP/|^location:"

# 2. Verify HTTPS/2 + HSTS + CSP headers
curl -sI https://mail.acme-corp.com | grep -iE "^HTTP/|strict-transport-security|content-security-policy"

# 3. Verify TLS 1.3 cipher negotiation
openssl s_client -connect mail.acme-corp.com:443 -servername mail.acme-corp.com </dev/null 2>/dev/null | grep -E "Protocol|Cipher"

# 4. Verify RFC 8461 MTA-STS policy payload
curl -fsS https://mta-sts.acme-corp.com/.well-known/mta-sts.txt`,
      },
    ],
    verification: {
      command:
        'curl -sI https://mail.acme-corp.com | grep -iE "HTTP/|strict-transport-security" && curl -s https://mta-sts.acme-corp.com/.well-known/mta-sts.txt',
      expectedOutput:
        'HTTP/2 200 + HSTS preload header + valid STSv1 enforce policy listing mx1.acme-corp.com.',
    },
    productionNotes: [
      'Ensure `client_max_body_size` (35 MB) matches Postfix `message_size_limit` (`36700160` bytes) to accommodate 25 MB attachments after Base64 MIME encoding overhead.',
      'Validate your public TLS grade on SSL Labs (target A+) and verify MTA-STS/DANE alignment on Hardenize before MX cutover.',
    ],
  },
  {
    id: 'stage-09',
    stepNumber: '09',
    layer: 'Go-Live & Ops',
    title: 'Observability, Automated PITR Backups & Disaster Recovery Drills',
    subtitle:
      'Instrument SMTP/IMAP/PostgreSQL/API SLO metrics, route critical alerts to PagerDuty/Slack, enable continuous S3 WAL archiving, and execute a live PITR restore drill.',
    estimatedTime: '35 min',
    prerequisites: [
      'All core services (Postfix, Dovecot, Rspamd, PostgreSQL, OpenSearch, AlphaNova API, Nginx) running',
      'Dedicated off-site S3 backup bucket in a secondary region (e.g., `us-west-2`)',
    ],
    steps: [
      {
        stepCode: '9.1',
        title: 'Deploy Prometheus, Exporters (Node, Postgres, Postfix) & Alertmanager Stack',
        description:
          'Launch Prometheus with exporters for host OS, PostgreSQL 16, Postfix mail queues, and Blackbox SSL/SMTP probes bound strictly to loopback/private VPC.',
        codeLabel: '/opt/alphanova/infra/docker-compose.obs.yml',
        language: 'yaml',
        code: `services:
  prometheus:
    image: prom/prometheus:v2.55.1
    restart: unless-stopped
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml:ro
      - ./alerts-alphanova.yml:/etc/prometheus/alerts-alphanova.yml:ro
      - prom_data:/prometheus
    ports:
      - "127.0.0.1:9090:9090"

  alertmanager:
    image: prom/alertmanager:v0.27.0
    restart: unless-stopped
    volumes:
      - ./alertmanager.yml:/etc/alertmanager/alertmanager.yml:ro
    ports:
      - "127.0.0.1:9093:9093"

  node_exporter:
    image: prom/node-exporter:v1.8.2
    restart: unless-stopped
    network_mode: host
    pid: host

  postgres_exporter:
    image: prometheuscommunity/postgres-exporter:v0.16.0
    restart: unless-stopped
    environment:
      DATA_SOURCE_NAME: "postgresql://alphanova_metrics:REPLACE_SECRET@127.0.0.1:5432/alphanova_prod?sslmode=require"
    ports:
      - "127.0.0.1:9187:9187"

  blackbox_exporter:
    image: prom/blackbox-exporter:v0.25.0
    restart: unless-stopped
    ports:
      - "127.0.0.1:9115:9115"

volumes:
  prom_data:`,
      },
      {
        stepCode: '9.2',
        title: 'Configure Production SLO Alert Rules & Alertmanager Routing',
        description:
          'Define actionable alerts for Postfix deferred queue spikes, API 5xx error rates, disk exhaustion (> 80%), WAL archiving failures, and TLS certificates expiring within 14 days.',
        codeLabel: '/opt/alphanova/infra/alerts-alphanova.yml',
        language: 'yaml',
        code: `groups:
  - name: alphanova_mail_slo
    rules:
      - alert: PostfixDeferredQueueHigh
        expr: postfix_queue_size{queue="deferred"} > 500
        for: 5m
        labels: { severity: critical }
        annotations:
          summary: "Postfix deferred queue exceeded 500 messages"

      - alert: ApiHighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) / rate(http_requests_total[5m]) > 0.01
        for: 3m
        labels: { severity: critical }
        annotations:
          summary: "AlphaNova API 5xx rate > 1% for 3 minutes"

      - alert: RootVolumeDiskHigh
        expr: (1 - (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})) > 0.80
        for: 10m
        labels: { severity: warning }
        annotations:
          summary: "Root disk usage above 80% on mail node"

      - alert: TlsCertificateExpiringSoon
        expr: probe_ssl_earliest_cert_expiry - time() < 86400 * 14
        for: 1h
        labels: { severity: warning }
        annotations:
          summary: "TLS certificate expires in under 14 days"`,
      },
      {
        stepCode: '9.3',
        title: 'Configure `pgBackRest` Continuous WAL Archiving to Off-Site Encrypted S3',
        description:
          'Install `pgBackRest`, configure AES-256-CBC encrypted S3 repository storage in a secondary region with 14-day full backup retention, and wire PostgreSQL `archive_command` for < 30s RPO.',
        codeLabel: '/etc/pgbackrest/pgbackrest.conf & PostgreSQL Archive Hook',
        language: 'ini',
        code: `; /etc/pgbackrest/pgbackrest.conf (chmod 640 postgres:postgres)
[global]
repo1-type=s3
repo1-path=/pgbackrest/alphanova-prod
repo1-s3-bucket=alphanova-dr-backups-us-west-2
repo1-s3-region=us-west-2
repo1-s3-endpoint=s3.us-west-2.amazonaws.com
repo1-s3-key=REPLACE_IAM_ACCESS_KEY
repo1-s3-key-secret=REPLACE_IAM_SECRET_KEY
repo1-cipher-type=aes-256-cbc
repo1-cipher-pass=REPLACE_LONG_PASSPHRASE
repo1-retention-full=14
process-max=4
start-fast=y

[alphanova]
pg1-path=/var/lib/postgresql/16/main

; Add to /etc/postgresql/16/main/conf.d/99-alphanova.conf & reload PostgreSQL:
; archive_mode = on
; archive_command = 'pgbackrest --stanza=alphanova archive-push %p'
; max_wal_senders = 6`,
      },
      {
        stepCode: '9.4',
        title: 'Run Initial Encrypted Base Backup & Execute Live Staging PITR Restore Drill',
        description:
          'Create the pgBackRest stanza, execute the initial encrypted full backup, schedule nightly incremental backups via cron/systemd timer, and prove recoverability by restoring into a staging directory.',
        codeLabel: 'pgBackRest Backup, Schedule & Staging PITR Restore Drill',
        language: 'bash',
        code: `sudo apt-get install -y pgbackrest

# 1. Initialize stanza, verify WAL archive continuity & run full encrypted backup
sudo -u postgres pgbackrest --stanza=alphanova stanza-create
sudo -u postgres pgbackrest --stanza=alphanova check
sudo -u postgres pgbackrest --stanza=alphanova --type=full backup
sudo -u postgres pgbackrest --stanza=alphanova info

# 2. Schedule nightly differential backups (02:15 UTC) & weekly full backups (Sunday 03:00 UTC)
sudo tee /etc/cron.d/alphanova-pgbackrest <<'EOF'
15 2 * * 1-6 postgres pgbackrest --stanza=alphanova --type=diff backup
0  3 * * 0   postgres pgbackrest --stanza=alphanova --type=full backup
EOF

# 3. Execute live Point-in-Time Recovery (PITR) drill into isolated staging path
sudo -u postgres pgbackrest --stanza=alphanova \\
  --pg1-path=/var/lib/postgresql/16/restore-drill \\
  --type=time --target="2026-11-29 03:55:00+00" \\
  --delta restore`,
      },
    ],
    verification: {
      command:
        'sudo -u postgres pgbackrest --stanza=alphanova check && curl -sf http://127.0.0.1:9090/-/healthy && postqueue -p',
      expectedOutput:
        'pgBackRest WAL archive check passed; Prometheus reports "Prometheus Server is Healthy."; Postfix queue empty or draining < 2s.',
    },
    productionNotes: [
      'Never declare backups production-ready until you have started a restored staging PostgreSQL instance and verified RLS tenant queries return expected rows.',
      'Retain immutable audit logs (`MESSAGE_RECALLED`, `DEVICE_WIPED`, `DKIM_KEY_ROTATED`) in both PostgreSQL and off-site WORM storage.',
    ],
  },
  {
    id: 'stage-10',
    stepNumber: '10',
    layer: 'Go-Live & Ops',
    title: 'Zero-Downtime Migration, End-to-End Smoke Tests & Production Cutover',
    subtitle:
      'Migrate legacy mailboxes with zero message loss, validate live TLS 1.3 deliverability and webmail workflows, cut over MX records, and maintain an instant 5-minute rollback path.',
    estimatedTime: '45 min + cutover window',
    prerequisites: [
      'All Stages 01–09 verified green on production infrastructure',
      'Authoritative MX DNS TTL lowered to 300 seconds at least 48 hours prior to cutover',
    ],
    steps: [
      {
        stepCode: '10.1',
        title: 'Lower Legacy MX TTL (300s) & Run Pre-Cutover Bulk `imapsync` Migration',
        description:
          'Verify your current MX TTL is 300 seconds, then run an idempotent pre-cutover `imapsync` bulk pass 24–72 hours early to transfer historical mailboxes while preserving folder hierarchy, UIDs, read flags, and timestamps.',
        codeLabel: 'Pre-Cutover TTL Check & Bulk Mailbox Migration (imapsync)',
        language: 'bash',
        code: `# Confirm current MX TTL is <= 300s before scheduling cutover
dig +noall +answer MX acme-corp.com

# Pre-cutover full bulk sync (safe & idempotent; run 24-72h before MX switch)
sudo apt-get install -y imapsync
imapsync \\
  --host1 imap.gmail.com --port1 993 --ssl1 --user1 claire.vance@acme-corp.com --passfile1 /etc/alphanova/src.pass \\
  --host2 mx1.acme-corp.com --port2 993 --ssl2 --user2 claire.vance@acme-corp.com --passfile2 /etc/alphanova/dst.pass \\
  --automap --syncinternaldates --nofoldersizes --usecache --skipemptyfolders`,
      },
      {
        stepCode: '10.2',
        title: 'Execute Live SMTP TLS 1.3, Auth & SPF/DKIM/DMARC Deliverability Smoke Test',
        description:
          'Submit a live authenticated message over port 587 STARTTLS using `swaks`, verify TLS 1.3 negotiation and 2048-bit DKIM signing, and confirm external verifier reports `SPF=PASS`, `DKIM=PASS`, and `DMARC=PASS`.',
        codeLabel: 'Live Authenticated SMTP Submission & Anti-Relay Probe (swaks)',
        language: 'bash',
        code: `sudo apt-get install -y swaks

# 1. Verify authenticated port 587 TLS submission & DKIM/SPF/DMARC alignment
swaks \\
  --to check-auth@verifier.port25.com \\
  --from claire.vance@acme-corp.com \\
  --server mx1.acme-corp.com:587 \\
  --tls --auth-user claire.vance@acme-corp.com --auth-password "$TEST_APP_TOKEN" \\
  --header "Subject: AlphaNova Live Production Cutover Smoke Test"

# 2. Verify unauthenticated external open-relay is strictly REJECTED (expect 554 5.7.1)
swaks --to external-test@gmail.com --from spoof@evil.example --server mx1.acme-corp.com:25 --quit-after RCPT || true`,
      },
      {
        stepCode: '10.3',
        title: 'Run End-to-End IMAP, Webmail API, Recall Audit & Export Acceptance Tests',
        description:
          'Validate encrypted IMAPS login on port 993, webmail HTTPS responsiveness, authenticated `/api/auth/me` session flow, and PDF/MBOX export + audit log endpoints prior to shifting DNS.',
        codeLabel: 'IMAPS TLS & Webmail API Smoke Suite',
        language: 'bash',
        code: `# 1. Confirm IMAPS (993) negotiates TLS 1.3 with valid SAN certificate
openssl s_client -connect mx1.acme-corp.com:993 -servername mx1.acme-corp.com </dev/null 2>/dev/null | grep -E "Verify return code|Protocol|Cipher"

# 2. Verify Webmail SPA & API health over public HTTPS edge
curl -fsS -o /dev/null -w "Webmail HTTPS: %{http_code} (%{time_total}s)\\n" https://mail.acme-corp.com/
curl -fsS -o /dev/null -w "Auth Endpoint: %{http_code}\\n" https://mail.acme-corp.com/api/auth/bootstrap

# 3. Verify mail logs show clean DKIM signature & TLS 1.3 delivery
sudo tail -n 40 /var/log/mail.log | grep -E "status=sent|dkim|TLSv1.3"`,
      },
      {
        stepCode: '10.4',
        title: 'Cut Over Authoritative MX Records & Run Final Incremental Delta Sync',
        description:
          'Switch authoritative MX DNS to `10 mx1.acme-corp.com.`, wait 60 minutes for residual legacy DNS caches to expire, then execute a fast incremental `imapsync` delta pass to capture any in-flight messages.',
        codeLabel: 'MX Propagation Check & Post-Cutover Delta Sync',
        language: 'bash',
        code: `# Verify public resolvers reflect new AlphaNova MX record
for ns in 1.1.1.1 8.8.8.8 9.9.9.9; do
  echo -n "Resolver $ns -> "
  dig +short @"$ns" MX acme-corp.com
done

# Run fast incremental delta pass 60 minutes after MX cutover (copies only new messages)
imapsync \\
  --host1 imap.gmail.com --port1 993 --ssl1 --user1 claire.vance@acme-corp.com --passfile1 /etc/alphanova/src.pass \\
  --host2 mx1.acme-corp.com --port2 993 --ssl2 --user2 claire.vance@acme-corp.com --passfile2 /etc/alphanova/dst.pass \\
  --automap --syncinternaldates --nofoldersizes --usecache --maxage 3`,
      },
      {
        stepCode: '10.5',
        title: 'Monitor Live Queues / DMARC Reports & Maintain 5-Minute Rollback Script',
        description:
          'Watch live Postfix delivery queues, Rspamd rejection ratios, and API latency continuously for 72 hours, and keep a pre-tested DNS rollback command ready while legacy mailboxes remain warm for 7 days.',
        codeLabel: 'Live Go-Live Watchdog & Emergency 5-Minute MX Rollback Template',
        language: 'bash',
        code: `# Live cutover monitoring dashboard (queues, TLS deliveries, bounces & Rspamd stats)
watch -n 10 'echo "=== POSTFIX QUEUE ==="; postqueue -p | tail -n 5; echo "=== RSPAMD ==="; rspamc stat | head -n 8; echo "=== RECENT ERRORS ==="; grep -E "reject|bounced|deferred" /var/log/mail.log | tail -n 5'

# Emergency 5-minute rollback (reverts MX via AWS Route53; TTL=300s restores legacy mail within 5 min)
cat <<'JSON' > /tmp/rollback-mx-route53.json
{
  "Changes": [{
    "Action": "UPSERT",
    "ResourceRecordSet": {
      "Name": "acme-corp.com.",
      "Type": "MX",
      "TTL": 300,
      "ResourceRecords": [{ "Value": "10 legacy-mx.provider.example." }]
    }
  }]
}
JSON
# Execute ONLY if critical upstream ISP/deliverability blocker occurs:
# aws route53 change-resource-record-sets --hosted-zone-id "$HOSTED_ZONE_ID" --change-batch file:///tmp/rollback-mx-route53.json`,
      },
    ],
    verification: {
      command:
        'dig +short @1.1.1.1 MX acme-corp.com && sudo tail -n 40 /var/log/mail.log | grep -E "status=sent|dkim|TLSv1.3"',
      expectedOutput:
        '10 mx1.acme-corp.com. | TLSv1.3 connection established, DKIM signed with m2026q4, status=sent (250 2.0.0 OK) with zero open-relay or bounce errors.',
    },
    productionNotes: [
      'Ramp bulk/marketing sending volume gradually over 14 days on brand-new IP addresses (IP warm-up) while corporate person-to-person email goes live immediately.',
      'Rollback Safety Net: Keep legacy MX warm in read-only mode for 7 days with 300s DNS TTL so reverting MX records restores legacy routing within 5 minutes if needed.',
    ],
  },
  {
    id: 'stage-11',
    stepNumber: '11',
    layer: 'Go-Live & Ops',
    title: 'Windows Native (Outlook Express Edition), Android Native App & Multi-Model AI Setup',
    subtitle:
      'Publish XML Autoconfig/Autodiscover endpoints, package the Windows Native Desktop installer (.MSI/.EXE) and Registry (.REG) profile, compile the Android Kotlin Jetpack Compose Material 3 APK, and verify Multi-Model AI Engine connectors.',
    estimatedTime: '25 min',
    prerequisites: [
      'IMAPS (993) and SMTP Submission (587) live with valid SAN TLS 1.3 certificates (Stages 04, 05, 08)',
      'At least one AI Engine secret configured in /etc/alphanova/alphanova.env or local Ollama running',
    ],
    steps: [
      {
        stepCode: '11.1',
        title: 'Host RFC Autoconfig XML for Windows Outlook Express & Desktop Clients',
        description:
          'Publish `/.well-known/autoconfig/mail/config-v1.1.xml` on Nginx so AlphaNova Express for Windows (Outlook Express Edition), Windows Mail, and Thunderbird auto-configure IMAPS 993 and Submission 587 from the user email address alone.',
        codeLabel: '/var/www/alphanova-autoconfig/config-v1.1.xml',
        language: 'yaml',
        code: `<?xml version="1.0" encoding="UTF-8"?>
<clientConfig version="1.1">
  <emailProvider id="acme-corp.com">
    <domain>acme-corp.com</domain>
    <displayName>AlphaNova Enterprise Mail</displayName>
    <displayShortName>AlphaNova</displayShortName>
    <incomingServer type="imap">
      <hostname>mx1.acme-corp.com</hostname>
      <port>993</port>
      <socketType>SSL</socketType>
      <authentication>OAuth2</authentication>
      <authentication>password-cleartext</authentication>
      <username>%EMAILADDRESS%</username>
    </incomingServer>
    <outgoingServer type="smtp">
      <hostname>smtp.acme-corp.com</hostname>
      <port>587</port>
      <socketType>STARTTLS</socketType>
      <authentication>OAuth2</authentication>
      <authentication>password-cleartext</authentication>
      <username>%EMAILADDRESS%</username>
    </outgoingServer>
  </emailProvider>
</clientConfig>`,
      },
      {
        stepCode: '11.2',
        title: 'Build Windows Native Desktop Client (AlphaNova Express — Outlook Express Edition)',
        description:
          'Execute the generated PowerShell builder (`Build-AlphaNovaExpress-Win64.ps1`) or import the `.reg` Internet Account Manager profile to deploy the classic 3-pane Outlook Express native Windows desktop client across corporate Windows 10/11 endpoints.',
        codeLabel: 'Windows Native Desktop Packaging & GPO Registry Deployment',
        language: 'bash',
        code: `# 1. On Windows Build Workstation (PowerShell 7+ & Node.js 22 LTS):
pwsh -ExecutionPolicy Bypass -File ./Build-AlphaNovaExpress-Win64.ps1
cd ./AlphaNovaExpress-Win64
npm install
npm run dist:msi

# 2. Silent Enterprise GPO / Intune MSI Deployment across Windows 10/11 fleet:
msiexec /i AlphaNovaExpress-6.5.0-x64.msi /qn TENANT_DOMAIN="acme-corp.com" IMAP_HOST="mx1.acme-corp.com"

# 3. Optional: Apply Classic Outlook Express / Windows Internet Account Manager Registry Profile:
reg import ./OutlookExpress-acme-corp.com.reg`,
      },
      {
        stepCode: '11.3',
        title: 'Compile Android Native Mobile App (Kotlin + Jetpack Compose Material 3) & MDM Profile',
        description:
          'Build the signed Android native APK/AAB using Gradle with the generated `MainActivity.kt` (IMAPS 993 IDLE Push + JMAP RFC 8621 + 1-Tap AI Thread Summary) and push the managed configuration JSON via Android Enterprise MDM.',
        codeLabel: 'Android Native Kotlin Build & Deep-Link Provisioning',
        language: 'bash',
        code: `# 1. Copy generated MainActivity-<domain>.kt into Android project tree:
cp ./MainActivity-acme-corp.com.kt android-app/app/src/main/java/com/alphanova/mail/android/MainActivity.kt

# 2. Compile signed release APK & Android App Bundle (AAB):
cd android-app
./gradlew assembleRelease bundleRelease

# 3. Test instant end-user account provisioning via Android Deep-Link URI:
adb shell am start -a android.intent.action.VIEW \\
  -d "alphanova://provision?email=claire.vance%40acme-corp.com&domain=acme-corp.com&imap=mx1.acme-corp.com:993&smtp=smtp.acme-corp.com:587"`,
      },
      {
        stepCode: '11.4',
        title: 'Verify Multi-Model AI Engine API Gateway (Gemini, Claude, ChatGPT, Llama & Custom LLM)',
        description:
          'Probe `/api/ai/engines` and `/api/ai/engines/test` to verify server-side connectivity for Google Gemini, Anthropic Claude, OpenAI ChatGPT, Meta Llama (Groq/Together/OpenRouter/Ollama), and automatic Gemini failover.',
        codeLabel: 'Multi-Model AI Engine Health & Live Summarization Smoke Test',
        language: 'bash',
        code: `# 1. Inspect registered AI engines and configured server secret slots
curl -fsS https://mail.acme-corp.com/api/ai/engines | jq '{activeSummarizeEngineId, activeQuickCategoryEngineId, autoFailoverToGemini, secretSlotsStatus}'

# 2. Run a live connectivity test against the active AI Engine connector
curl -fsS -X POST https://mail.acme-corp.com/api/ai/engines/test \\
  -H "Content-Type: application/json" \\
  -d '{"engineId":"eng-gemini-default"}' | jq .`,
      },
    ],
    verification: {
      command:
        'curl -fsS https://mail.acme-corp.com/api/ai/engines | jq -r .activeSummarizeEngineId && curl -fsS https://mail.acme-corp.com/.well-known/autoconfig/mail/config-v1.1.xml | head -n 5',
      expectedOutput:
        'Returns active AI Engine ID (e.g., eng-gemini-default) and valid XML clientConfig version="1.1" for Windows & Android native clients.',
    },
    productionNotes: [
      'End-users can launch both the Windows Native Outlook Express client and Android Native Material 3 mobile app directly from the top workspace bar ("Windows & Android Apps") or download their pre-configured `.reg`, `.xml`, `.ps1`, `.kt`, and MDM `.json` bundles in 1 click.',
      'Keep `autoFailoverToGemini` enabled in the Multi-Model AI Engine Studio so thread summarization and smart folder categorization remain highly available even if an external third-party LLM endpoint rate-limits.',
    ],
  },
];

export function buildDeploymentManualMarkdown(): string {
  const fromScratchTable = [
    '| ID | Phase | Prerequisite | Owner | Required For | Details | Day-0 Prep Command |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...FROM_SCRATCH_PREREQUISITES.map(
      (item) =>
        `| ${item.id} | ${item.phase} | ${item.title} | ${item.owner} | ${item.requiredFor} | ${item.details} | \`${item.prepCommand}\` |`
    ),
  ].join('\n');

  const requirementsTable = [
    '| ID | Category | Requirement | Specification | Priority | Verification |',
    '| --- | --- | --- | --- | --- | --- |',
    ...DEPLOYMENT_REQUIREMENTS.map(
      (req) =>
        `| ${req.id} | ${req.category} | ${req.item} | ${req.specification} | ${req.priority} | \`${req.verificationHint}\` |`
    ),
  ].join('\n');

  const sizingTable = [
    '| Tier | Role | Minimum Spec | HA Production Spec | Ports |',
    '| --- | --- | --- | --- | --- |',
    ...PRODUCTION_SERVER_SIZING.map(
      (r) => `| ${r.tier} | ${r.role} | ${r.minSpec} | ${r.haProductionSpec} | ${r.ports} |`
    ),
  ].join('\n');

  const stagesMd = DEPLOYMENT_STAGES.map((stage) => {
    const prereqs = stage.prerequisites.map((p) => `- ${p}`).join('\n');
    const stepsMd = stage.steps
      .map(
        (step) => `#### Step ${step.stepCode} — ${step.title}
${step.description}

**Example Code (${step.codeLabel})**
\`\`\`${step.language}
${step.code}
\`\`\``
      )
      .join('\n\n');
    const notes = stage.productionNotes.map((n) => `- ${n}`).join('\n');

    return `### Stage ${stage.stepNumber}: ${stage.title} (${stage.layer} · ~${stage.estimatedTime})
${stage.subtitle}

**Prerequisites**
${prereqs}

**Required Steps & Example Code**

${stepsMd}

**Verification Gate**
\`\`\`bash
${stage.verification.command}
\`\`\`
Expected: ${stage.verification.expectedOutput}

**Production Hardening Notes**
${notes}`;
  }).join('\n\n---\n\n');

  return `## Phase 4: End-to-End Server-to-Production Deployment Manual

### From-Scratch Deployment Prerequisites (Day-0 Setup Checklist)
${fromScratchTable}

### Pre-Deployment Technical Requirements Checklist
${requirementsTable}

### Production Infrastructure Sizing & Port Matrix
${sizingTable}

---

${stagesMd}
`;
}
