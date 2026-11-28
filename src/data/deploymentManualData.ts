export interface ManualCommandBlock {
  label: string;
  language: 'bash' | 'sql' | 'nginx' | 'yaml' | 'env' | 'ini';
  code: string;
}

export interface DeploymentStage {
  id: string;
  stepNumber: string;
  layer: 'Infrastructure' | 'Database & Storage' | 'Mail Engines' | 'Backend & Identity' | 'Frontend & Edge' | 'Go-Live & Ops';
  title: string;
  subtitle: string;
  estimatedTime: string;
  prerequisites: string[];
  actions: string[];
  commands: ManualCommandBlock[];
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
    subtitle: 'Prepare clean Ubuntu 24.04 LTS nodes, enforce SSH key-only access, tune kernel limits, and lock down ports.',
    estimatedTime: '20 min',
    prerequisites: [
      'Ubuntu 24.04 LTS server(s) with static IPv4 & IPv6 addresses (clean IP reputation, not on Spamhaus/Barracuda blocklists)',
      'Root or sudo SSH access and private VPC/VLAN subnet for internal database, Redis, and search traffic',
    ],
    actions: [
      'Set the fully qualified domain name (FQDN), e.g., mx1.acme-corp.com, matching your planned reverse DNS (PTR) record.',
      'Create a non-root deploy user, disable password SSH logins, and enable automatic security patches.',
      'Configure UFW (or cloud Security Groups) to expose only public web/mail ports (80, 443, 25, 465, 587, 993) while restricting PostgreSQL, Redis, Kafka, OpenSearch, and Node/Go API ports to private subnet CIDRs.',
      'Install Node.js 22 LTS, Docker Engine, and system build tools for deploying both mail services and the AlphaNova web/API stack.',
    ],
    commands: [
      {
        label: '1.1 Hostname, OS Updates, Kernel Tuning & Firewall',
        language: 'bash',
        code: `# Set FQDN matching future rDNS/PTR record
sudo hostnamectl set-hostname mx1.acme-corp.com

# Update packages & install baseline tooling
sudo apt-get update && sudo apt-get upgrade -y
sudo apt-get install -y curl git ufw fail2ban jq ca-certificates gnupg lsb-release

# Tune Linux socket & file descriptor limits for concurrent IMAP IDLE & SMTP
sudo tee /etc/sysctl.d/99-alphanova-mail.conf <<'EOF'
fs.file-max = 2097152
net.core.somaxconn = 65535
net.ipv4.tcp_max_syn_backlog = 16384
net.ipv4.tcp_tw_reuse = 1
EOF
sudo sysctl --system

# Strict Firewall Policy (public mail/web only; internal DB/API restricted to VPC)
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp comment 'SSH Admin'
sudo ufw allow 80/tcp comment 'HTTP ACME & HTTPS Redirect'
sudo ufw allow 443/tcp comment 'HTTPS Webmail, CalDAV, CardDAV'
sudo ufw allow 25/tcp comment 'SMTP Inbound MX'
sudo ufw allow 465/tcp comment 'SMTPS Implicit TLS Submission'
sudo ufw allow 587/tcp comment 'SMTP STARTTLS Submission'
sudo ufw allow 993/tcp comment 'IMAPS Encrypted Mail Access'
sudo ufw allow from 10.20.0.0/16 to any port 5432,6379,9200,9092,3000 proto tcp comment 'Private VPC Services'
sudo ufw --force enable`,
      },
      {
        label: '1.2 Install Node.js 22 LTS & Docker Runtime',
        language: 'bash',
        code: `# Install Node.js 22 LTS for AlphaNova Webmail & API runtime
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install Docker Engine + Compose plugin for containerized mail/search workers
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"`,
      },
    ],
    verification: {
      command: 'hostname -f && node -v && sudo ufw status numbered',
      expectedOutput: 'mx1.acme-corp.com | v22.x.x | UFW Status: active with only 22, 80, 443, 25, 465, 587, 993 exposed publicly.',
    },
    productionNotes: [
      'Confirm port 25 outbound is unblocked with your cloud provider before provisioning MX hosts.',
      'Use separate IP pools for transactional vs corporate mail to protect domain sender reputation.',
    ],
  },
  {
    id: 'stage-02',
    stepNumber: '02',
    layer: 'Infrastructure',
    title: 'DNS Records, Reverse DNS (PTR) & Automated TLS 1.3 Certificates',
    subtitle: 'Establish cryptographic domain identity (SPF, DKIM, DMARC, MTA-STS) and issue trusted TLS certificates.',
    estimatedTime: '25 min',
    prerequisites: [
      'Authoritative DNS zone access for your primary domain (e.g., acme-corp.com)',
      'Cloud provider console access to configure PTR (Reverse DNS) on your public mail server IP',
    ],
    actions: [
      'Publish A/AAAA records for mail.acme-corp.com (Webmail/API), mx1.acme-corp.com (SMTP/IMAP), and mta-sts.acme-corp.com.',
      'Set the PTR (rDNS) record on your egress IP to resolve back to mx1.acme-corp.com (Forward-Confirmed Reverse DNS).',
      'Generate a 2048-bit DKIM signing keypair (`m2026q4` selector) and publish SPF, DKIM, DMARC, MTA-STS, and TLS-RPT TXT records.',
      'Issue Let’s Encrypt TLS certificates via Certbot with an automatic post-renewal hook to reload Nginx, Postfix, and Dovecot without downtime.',
    ],
    commands: [
      {
        label: '2.1 Authoritative DNS Zone Records (BIND / Cloud DNS format)',
        language: 'ini',
        code: `; Host & Mail Exchanger Records
mail.acme-corp.com.             300 IN A     198.51.100.40
mx1.acme-corp.com.              300 IN A     198.51.100.40
mta-sts.acme-corp.com.          300 IN A     198.51.100.40
acme-corp.com.                  300 IN MX 10 mx1.acme-corp.com.

; SPF — Authorize only designated MX hosts
acme-corp.com.                  300 IN TXT   "v=spf1 mx -all"

; DKIM (2048-bit RSA public key generated via rspamadm dkim_keygen)
m2026q4._domainkey.acme-corp.com. 300 IN TXT "v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A..."

; DMARC — Start with p=quarantine during week 1, enforce p=reject after verifying alignment
_dmarc.acme-corp.com.           300 IN TXT   "v=DMARC1; p=reject; sp=reject; adkim=s; aspf=s; rua=mailto:dmarc-agg@acme-corp.com; pct=100"

; MTA-STS & TLS Reporting (RFC 8461 / RFC 8460)
_mta-sts.acme-corp.com.         300 IN TXT   "v=STSv1; id=2026112801"
_smtp._tls.acme-corp.com.       300 IN TXT   "v=TLSRPTv1; rua=mailto:tls-rpt@acme-corp.com"`,
      },
      {
        label: '2.2 Issue TLS Certificates & Configure Auto-Reload Hook',
        language: 'bash',
        code: `sudo apt-get install -y certbot python3-certbot-nginx

# Issue SAN certificate covering Webmail, SMTP/IMAP, and MTA-STS policy endpoint
sudo certbot certonly --standalone \\
  -d mail.acme-corp.com \\
  -d mx1.acme-corp.com \\
  -d mta-sts.acme-corp.com \\
  --agree-tos -m security@acme-corp.com --non-interactive

# Reload Nginx, Postfix, and Dovecot automatically on every certificate renewal
sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-alphanova.sh <<'EOF'
#!/bin/sh
systemctl reload nginx postfix dovecot
EOF
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-alphanova.sh`,
      },
    ],
    verification: {
      command: 'dig +short MX acme-corp.com && dig +short -x 198.51.100.40 && dig +short TXT _dmarc.acme-corp.com',
      expectedOutput: '10 mx1.acme-corp.com. | mx1.acme-corp.com. | "v=DMARC1; p=reject; ..."',
    },
    productionNotes: [
      'Always verify Forward-Confirmed Reverse DNS (A record == PTR record); Gmail and Microsoft 365 reject or spam-folder mail from IPs lacking matching PTR.',
      'Rotate DKIM selectors every 6–12 months by publishing the new TXT selector 48 hours before switching Rspamd.',
    ],
  },
  {
    id: 'stage-03',
    stepNumber: '03',
    layer: 'Database & Storage',
    title: 'PostgreSQL 16 (Multi-Tenant RLS), Redis 7 & S3 WORM Object Store',
    subtitle: 'Deploy the relational metadata database with hard Row-Level Security, session cache, and encrypted MIME blob storage.',
    estimatedTime: '30 min',
    prerequisites: [
      'Phase 3 PostgreSQL migration script (from Tab 03: PostgreSQL Schema & RLS)',
      'AWS S3 / GCS / MinIO endpoint with KMS encryption and Object Lock support',
    ],
    actions: [
      'Install PostgreSQL 16, enforce TLS + SCRAM-SHA-256 auth, and place PgBouncer in front for high-concurrency connection pooling.',
      'Create two distinct database roles: `alphanova_migrator` (owns tables, runs schema migrations) and `alphanova_app` (NOBYPASSRLS — strictly governed by Row-Level Security policies).',
      'Apply `0001_initial_multitenant_email_schema.sql` and run an automated RLS isolation verification query.',
      'Provision Redis 7 with ACL authentication for OAuth2 token revocation, rate limiting, and real-time read-receipt pub/sub.',
      'Create two S3 buckets: `alphanova-mime-blobs` (SSE-KMS encrypted email bodies/attachments) and `alphanova-compliance-worm` (S3 Object Lock Compliance Mode for 7-year journaling).',
    ],
    commands: [
      {
        label: '3.1 Provision PostgreSQL 16 Roles & Apply Multi-Tenant RLS Schema',
        language: 'bash',
        code: `sudo apt-get install -y postgresql-16 postgresql-client-16 pgbouncer redis-server

# Create least-privilege database roles (NOBYPASSRLS ensures RLS is always enforced)
sudo -u postgres psql <<'SQL'
CREATE ROLE alphanova_migrator LOGIN PASSWORD 'REPLACE_WITH_STRONG_MIGRATOR_SECRET';
CREATE ROLE alphanova_app      LOGIN PASSWORD 'REPLACE_WITH_STRONG_APP_SECRET' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
CREATE DATABASE alphanova_prod OWNER alphanova_migrator ENCODING 'UTF8';
\c alphanova_prod
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO alphanova_app;
ALTER DEFAULT PRIVILEGES FOR ROLE alphanova_migrator IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO alphanova_app;
SQL

# Execute the Phase 3 schema migration (export from Tab 03 -> migrations/0001_initial_multitenant_email_schema.sql)
PGPASSWORD='REPLACE_WITH_STRONG_MIGRATOR_SECRET' psql \\
  -h 127.0.0.1 -U alphanova_migrator -d alphanova_prod \\
  -f migrations/0001_initial_multitenant_email_schema.sql`,
      },
      {
        label: '3.2 Provision Encrypted S3 Buckets (MIME Store + 7-Year WORM Compliance Vault)',
        language: 'bash',
        code: `# Create primary MIME & attachment bucket with KMS encryption and public access blocked
aws s3api create-bucket --bucket alphanova-mime-blobs --region us-east-1
aws s3api put-public-access-block --bucket alphanova-mime-blobs \\
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-encryption --bucket alphanova-mime-blobs \\
  --server-side-encryption-configuration '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"aws:kms"}}]}'

# Create WORM Object-Lock bucket for immutable compliance journaling
aws s3api create-bucket --bucket alphanova-compliance-worm --region us-east-1 --object-lock-enabled-for-bucket
aws s3api put-object-lock-configuration --bucket alphanova-compliance-worm \\
  --object-lock-configuration '{"ObjectLockEnabled":"Enabled","Rule":{"DefaultRetention":{"Mode":"COMPLIANCE","Years":7}}}'`,
      },
    ],
    verification: {
      command: `psql "$DATABASE_URL" -c "SET LOCAL app.current_tenant_id = '00000000-0000-0000-0000-000000000001'; SELECT count(*) FROM messages;"`,
      expectedOutput: 'Returns only rows matching tenant_id = 00000000-0000-0000-0000-000000000001; queries without tenant context return 0 rows.',
    },
    productionNotes: [
      'Never connect the web/API server using a PostgreSQL superuser or table owner — PostgreSQL skips RLS checks for table owners unless FORCE ROW LEVEL SECURITY is enabled.',
      'Enable continuous WAL archiving (pgBackRest or Barman) to S3 for sub-30-second RPO point-in-time recovery.',
    ],
  },
  {
    id: 'stage-04',
    stepNumber: '04',
    layer: 'Mail Engines',
    title: 'Postfix MTA, Dovecot IMAP4rev2/LMTP & Rspamd Threat Engine',
    subtitle: 'Configure RFC-compliant SMTP transport, encrypted IMAP storage, DKIM signing, antivirus scanning, and anti-open-relay controls.',
    estimatedTime: '40 min',
    prerequisites: [
      'Valid TLS certificates in /etc/letsencrypt/live/mail.acme-corp.com/',
      'PostgreSQL 16 running with tenants, domains, and mailboxes tables populated',
    ],
    actions: [
      'Install Postfix (with PostgreSQL lookup maps), Dovecot (IMAP + LMTP + Sieve + OAuth2), Rspamd, and ClamAV.',
      'Configure Postfix `main.cf` to enforce TLS 1.3 (`smtpd_tls_mandatory_protocols`), restrict relaying (`smtpd_relay_restrictions = permit_sasl_authenticated, reject_unauth_destination`), and pipe every inbound/outbound message through Rspamd milter.',
      'Configure Dovecot to authenticate users via OIDC/OAuth2 (`XOAUTH2` / `OAUTHBEARER`) and deliver inbound mail from Postfix over private LMTP socket while enforcing per-mailbox storage quotas.',
      'Generate Rspamd DKIM signing keys and map per-tenant signing selectors + Redis Bayesian/rate-limit storage.',
    ],
    commands: [
      {
        label: '4.1 Install Mail Stack & Configure Postfix Core Security (/etc/postfix/main.cf)',
        language: 'bash',
        code: `sudo apt-get install -y postfix postfix-pgsql dovecot-core dovecot-imapd dovecot-lmtpd dovecot-pgsql dovecot-sieve rspamd clamav-daemon

# Hardened Postfix production settings
sudo tee /etc/postfix/main.cf <<'EOF'
myhostname = mx1.acme-corp.com
mydestination = localhost
inet_interfaces = all
inet_protocols = all

# Mandatory modern TLS (RFC 8996)
smtpd_tls_cert_file = /etc/letsencrypt/live/mail.acme-corp.com/fullchain.pem
smtpd_tls_key_file  = /etc/letsencrypt/live/mail.acme-corp.com/privkey.pem
smtpd_tls_security_level = may
smtp_tls_security_level  = dane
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

# Rspamd Milter (SPF/DKIM/DMARC verification, DKIM signing, AV/Phishing)
smtpd_milters = inet:127.0.0.1:11332
non_smtpd_milters = inet:127.0.0.1:11332
milter_default_action = tempfail
EOF

sudo postfix check && sudo systemctl restart postfix dovecot rspamd`,
      },
      {
        label: '4.2 Generate Rspamd DKIM Key & Configure Multi-Domain Signing',
        language: 'bash',
        code: `sudo mkdir -p /var/lib/rspamd/dkim
sudo rspamadm dkim_keygen -b 2048 -s m2026q4 -d acme-corp.com \\
  -k /var/lib/rspamd/dkim/acme-corp.com.m2026q4.key > /tmp/dkim-dns-record.txt
sudo chown -R _rspamd:_rspamd /var/lib/rspamd/dkim
sudo chmod 600 /var/lib/rspamd/dkim/*.key

# Output TXT record to paste into DNS Stage 02
cat /tmp/dkim-dns-record.txt`,
      },
    ],
    verification: {
      command: 'sudo postfix check && sudo doveadm service status && rspamc stat | head -n 12',
      expectedOutput: 'Zero Postfix config warnings; Dovecot imap-login/lmtp active; Rspamd scanning daemon responding with healthy uptime.',
    },
    productionNotes: [
      'Set `milter_default_action = tempfail` (4xx) rather than `accept` so transient Rspamd restarts never allow unscanned mail to bypass security policies.',
      'Expose port 587 (STARTTLS) and port 465 (SMTPS) with `smtpd_tls_security_level=encrypt` in `master.cf` so credentials and OAuth tokens are never transmitted in cleartext.',
    ],
  },
  {
    id: 'stage-05',
    stepNumber: '05',
    layer: 'Database & Storage',
    title: 'OpenSearch Full-Text Index & Async Event Workers (Kafka)',
    subtitle: 'Enable sub-220ms fuzzy search across subjects/bodies plus asynchronous journaling, quota alerting, and auto-archive sweeps.',
    estimatedTime: '25 min',
    prerequisites: [
      'Docker Compose or Kubernetes cluster running on private VPC subnet',
      'PostgreSQL 16 and S3 buckets accessible from worker nodes',
    ],
    actions: [
      'Deploy OpenSearch 2.x with TLS security enabled and create a per-tenant alias template using edge n-gram and fuzzy analyzers for subject, sender, and body text.',
      'Deploy Kafka (or Redpanda) topics: `mail.inbound.received`, `mail.outbound.sent`, `mail.recall.finalized`, `mail.quota.threshold`, and `mail.export.requested`.',
      'Start background worker services that consume Kafka events to update OpenSearch indexes, write WORM journal copies, trigger 80%/90%/95% quota alerts, and execute scheduled auto-archive rules.',
    ],
    commands: [
      {
        label: '5.1 Docker Compose Stack for OpenSearch & Redpanda (Kafka-Compatible)',
        language: 'yaml',
        code: `services:
  opensearch:
    image: opensearchproject/opensearch:2.18.0
    environment:
      - discovery.type=single-node
      - OPENSEARCH_INITIAL_ADMIN_PASSWORD=\${OPENSEARCH_ADMIN_PASSWORD}
      - "OPENSEARCH_JAVA_OPTS=-Xms4g -Xmx4g"
    volumes:
      - opensearch_data:/usr/share/opensearch/data
    ports:
      - "127.0.0.1:9200:9200"

  redpanda:
    image: docker.redpanda.com/redpandadata/redpanda:v24.2.8
    command:
      - redpanda start --overprovisioned --smp 2 --memory 2G
      - --kafka-addr internal://0.0.0.0:9092
      - --advertise-kafka-addr internal://127.0.0.1:9092
    ports:
      - "127.0.0.1:9092:9092"

volumes:
  opensearch_data:`,
      },
      {
        label: '5.2 Create AlphaNova Fuzzy Mail Search Index Template',
        language: 'bash',
        code: `curl -sk -u "admin:\${OPENSEARCH_ADMIN_PASSWORD}" -X PUT "https://127.0.0.1:9200/_index_template/alphanova_messages" \\
  -H 'Content-Type: application/json' -d '{
  "index_patterns": ["alphanova-msg-*"],
  "template": {
    "settings": {
      "number_of_shards": 4,
      "number_of_replicas": 1
    },
    "mappings": {
      "properties": {
        "tenant_id": { "type": "keyword" },
        "mailbox_id": { "type": "keyword" },
        "folder": { "type": "keyword" },
        "sender_email": { "type": "keyword" },
        "subject": { "type": "text" },
        "body_text": { "type": "text" },
        "sent_at": { "type": "date" }
      }
    }
  }
}'`,
      },
    ],
    verification: {
      command: 'curl -sk -u "admin:${OPENSEARCH_ADMIN_PASSWORD}" https://127.0.0.1:9200/_cluster/health | jq .status',
      expectedOutput: '"green" (or "yellow" on single-node staging) with alphanova_messages index template registered.',
    },
    productionNotes: [
      'Always route OpenSearch queries with `?routing=<tenant_id>` and a mandatory `term: { tenant_id }` filter injected by the backend API — never trust client-supplied tenant IDs.',
      'Offload attachment OCR (PDF/DOCX text extraction) to async Kafka workers so synchronous SMTP delivery stays under 250ms.',
    ],
  },
  {
    id: 'stage-06',
    stepNumber: '06',
    layer: 'Backend & Identity',
    title: 'Environment Secrets, OIDC / Passkey SSO & RBAC Configuration',
    subtitle: 'Configure production environment variables, OAuth2/OIDC enterprise identity providers, and instant Redis session revocation.',
    estimatedTime: '20 min',
    prerequisites: [
      'Enterprise IdP app registration (Microsoft Entra ID, Okta, Google Workspace, or Keycloak) with HTTPS redirect URI',
      'Database, Redis, S3, and OpenSearch credentials stored in a secrets manager or root-owned 0600 env file',
    ],
    actions: [
      'Create `/etc/alphanova/alphanova.env` owned by `root:alphanova` with permissions `0640` containing all runtime secrets (never commit `.env` to Git).',
      'Configure OIDC Discovery URL, Client ID, PKCE enforcement, and WebAuthn/FIDO2 RP ID (`mail.acme-corp.com`) for phishing-resistant admin sign-in.',
      'Enable optional server-side `GEMINI_API_KEY` if using AI-powered Quick Category folder classification via `/api/quick-category`.',
      'Bind SCIM 2.0 bearer token rotation and Redis token-revocation channel so suspended users or wiped mobile devices lose webmail & IMAP access within 2 seconds.',
    ],
    commands: [
      {
        label: '6.1 Production Environment File (/etc/alphanova/alphanova.env)',
        language: 'env',
        code: `NODE_ENV=production
PORT=3000
HOST=127.0.0.1
APP_PUBLIC_URL=https://mail.acme-corp.com

# PostgreSQL (connect via PgBouncer using NOBYPASSRLS role)
DATABASE_URL=postgresql://alphanova_app:REPLACE_SECRET@127.0.0.1:6432/alphanova_prod?sslmode=require

# Redis Session, Rate-Limit & Instant Revocation Store
REDIS_URL=redis://alphanova_api:REPLACE_SECRET@127.0.0.1:6379/0

# S3 Encrypted MIME & WORM Compliance Buckets
S3_REGION=us-east-1
S3_MIME_BUCKET=alphanova-mime-blobs
S3_WORM_JOURNAL_BUCKET=alphanova-compliance-worm

# OpenSearch Full-Text Search
OPENSEARCH_URL=https://127.0.0.1:9200
OPENSEARCH_USERNAME=alphanova_search
OPENSEARCH_PASSWORD=REPLACE_SECRET

# Enterprise OIDC / SSO (PKCE + FIDO2 Passkeys)
OIDC_ISSUER_URL=https://login.microsoftonline.com/<TENANT_GUID>/v2.0
OIDC_CLIENT_ID=alphanova-enterprise-webmail
OIDC_CLIENT_SECRET=REPLACE_SECRET
SESSION_SIGNING_KEY=REPLACE_64_BYTE_HEX_SECRET

# Optional: Server-side AI Quick Category endpoint (/api/quick-category)
GEMINI_API_KEY=REPLACE_IF_AI_CLASSIFICATION_ENABLED`,
      },
      {
        label: '6.2 Lock Down Secret File Permissions',
        language: 'bash',
        code: `sudo useradd --system --home /opt/alphanova --shell /usr/sbin/nologin alphanova || true
sudo mkdir -p /etc/alphanova /opt/alphanova
sudo chown root:alphanova /etc/alphanova/alphanova.env
sudo chmod 640 /etc/alphanova/alphanova.env`,
      },
    ],
    verification: {
      command: 'stat -c "%a %U:%G %n" /etc/alphanova/alphanova.env && curl -sf "$OIDC_ISSUER_URL/.well-known/openid-configuration" | jq .issuer',
      expectedOutput: '640 root:alphanova /etc/alphanova/alphanova.env | Valid OIDC discovery JSON returning your IdP issuer URL.',
    },
    productionNotes: [
      'In Kubernetes or AWS/GCP production environments, inject secrets via External Secrets Operator, AWS Secrets Manager, or GCP Secret Manager instead of static disk files.',
      'Validate every incoming OIDC callback state/nonce and enforce `HttpOnly; Secure; SameSite=Lax` cookies on all session tokens.',
    ],
  },
  {
    id: 'stage-07',
    stepNumber: '07',
    layer: 'Frontend & Edge',
    title: 'Build the Frontend Webmail Interface & Backend API Service',
    subtitle: 'Compile the TypeScript React + Vite production bundle, verify lint/type checks, and deploy the backend service under systemd.',
    estimatedTime: '15 min',
    prerequisites: [
      'Git repository cloned to /opt/alphanova/app',
      'Node.js 22 LTS installed and /etc/alphanova/alphanova.env configured',
    ],
    actions: [
      'Install exact lockfile dependencies with `npm ci` to guarantee deterministic builds.',
      'Run strict TypeScript checks (`npm run lint`) and compile the production Vite bundle (`npm run build`) producing hashed static assets in `dist/`.',
      'Create a hardened `systemd` unit (`alphanova-api.service`) running `npm run start` (`node server.ts` / `tsx server.ts`) as the unprivileged `alphanova` user with automatic restart on failure.',
      'Verify the backend API listens strictly on loopback `127.0.0.1:3000` (exposed externally only via Nginx TLS).',
    ],
    commands: [
      {
        label: '7.1 Deterministic Install, Type-Check & Production Bundle Build',
        language: 'bash',
        code: `cd /opt/alphanova/app

# Clean reproducible dependency install
npm ci

# Verify zero TypeScript errors before building
npm run lint

# Build production React SPA into /opt/alphanova/app/dist
npm run build

# Ensure runtime service user owns compiled output
sudo chown -R alphanova:alphanova /opt/alphanova/app`,
      },
      {
        label: '7.2 Hardened Systemd Service Unit (/etc/systemd/system/alphanova-api.service)',
        language: 'ini',
        code: `[Unit]
Description=AlphaNova Mail API & Webmail Server
After=network.target postgresql.service redis-server.service
Wants=postgresql.service redis-server.service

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
ReadWritePaths=/opt/alphanova/app/tmp
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target`,
      },
      {
        label: '7.3 Enable & Launch Production Backend Service',
        language: 'bash',
        code: `sudo systemctl daemon-reload
sudo systemctl enable --now alphanova-api.service
sudo systemctl status alphanova-api.service --no-pager`,
      },
    ],
    verification: {
      command: 'ls -lh /opt/alphanova/app/dist/index.html && curl -sS -o /dev/null -w "%{http_code}\\n" http://127.0.0.1:3000/',
      expectedOutput: 'dist/index.html present (~2-5 KB) and HTTP 200 returned from 127.0.0.1:3000.',
    },
    productionNotes: [
      'For zero-downtime deployments, run 2+ stateless API replicas behind Nginx upstream or Kubernetes Deployment with `maxUnavailable: 0` and readiness probes.',
      'Keep `package-lock.json` committed so CI/CD builds match tested dependency versions identically.',
    ],
  },
  {
    id: 'stage-08',
    stepNumber: '08',
    layer: 'Frontend & Edge',
    title: 'Nginx Reverse Proxy, TLS 1.3 Termination & MTA-STS Policy Host',
    subtitle: 'Serve hashed React SPA assets at wire speed, proxy /api/* securely, publish MTA-STS, and enforce enterprise security headers.',
    estimatedTime: '20 min',
    prerequisites: [
      'Compiled frontend bundle in /opt/alphanova/app/dist',
      'alphanova-api.service running on 127.0.0.1:3000 and Let’s Encrypt cert issued',
    ],
    actions: [
      'Install Nginx and configure HTTP (80) → HTTPS (443) permanent redirect while preserving ACME challenge paths.',
      'Serve `/opt/alphanova/app/dist` directly from Nginx with `Cache-Control: public, max-age=31536000, immutable` on `/assets/` and `no-cache` on `index.html`.',
      'Proxy `/api/` to `http://127.0.0.1:3000` with WebSocket upgrade support, strict request body caps (35 MB for attachments), and per-IP rate limiting.',
      'Host `https://mta-sts.acme-corp.com/.well-known/mta-sts.txt` so external mail servers enforce TLS 1.3 delivery to your MX.',
    ],
    commands: [
      {
        label: '8.1 Production Nginx Configuration (/etc/nginx/sites-available/alphanova.conf)',
        language: 'nginx',
        code: `limit_req_zone $binary_remote_addr zone=alphanova_api:10m rate=30r/s;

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
    ssl_protocols       TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;

    # Enterprise Security Headers
    add_header Strict-Transport-Security "max-age=63072000; includeSubDomains; preload" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    client_max_body_size 35m;

    root /opt/alphanova/app/dist;
    index index.html;

    # Immutable cache for Vite hashed assets
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        try_files $uri =404;
    }

    # Backend API proxy with rate limiting
    location /api/ {
        limit_req zone=alphanova_api burst=60 nodelay;
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    # SPA client-side routing fallback
    location / {
        add_header Cache-Control "no-cache";
        try_files $uri $uri/ /index.html;
    }
}

# RFC 8461 MTA-STS Policy Host
server {
    listen 443 ssl http2;
    server_name mta-sts.acme-corp.com;
    ssl_certificate     /etc/letsencrypt/live/mail.acme-corp.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mail.acme-corp.com/privkey.pem;

    location = /.well-known/mta-sts.txt {
        default_type text/plain;
        return 200 "version: STSv1\\nmode: enforce\\nmx: mx1.acme-corp.com\\nmax_age: 604800\\n";
    }
}`,
      },
      {
        label: '8.2 Validate & Enable Nginx Production Site',
        language: 'bash',
        code: `sudo ln -sf /etc/nginx/sites-available/alphanova.conf /etc/nginx/sites-enabled/alphanova.conf
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx`,
      },
    ],
    verification: {
      command: 'curl -sI https://mail.acme-corp.com | grep -iE "HTTP/|strict-transport-security" && curl -s https://mta-sts.acme-corp.com/.well-known/mta-sts.txt',
      expectedOutput: 'HTTP/2 200 + HSTS header + valid STSv1 enforce policy listing mx1.acme-corp.com.',
    },
    productionNotes: [
      'Ensure `client_max_body_size` matches Postfix `message_size_limit` (35 MB covers 25 MB attachments after Base64 MIME encoding overhead).',
      'Test your TLS grade on SSL Labs (target A+) and verify MTA-STS via Hardenize before cutover.',
    ],
  },
  {
    id: 'stage-09',
    stepNumber: '09',
    layer: 'Go-Live & Ops',
    title: 'Observability, Automated Backups & Disaster Recovery Drills',
    subtitle: 'Instrument SMTP/IMAP/API SLO telemetry, configure automated PostgreSQL PITR backups, and validate restore procedures.',
    estimatedTime: '30 min',
    prerequisites: [
      'All core services (Postfix, Dovecot, Rspamd, PostgreSQL, OpenSearch, AlphaNova API, Nginx) running',
      'Dedicated off-site S3 backup bucket in a secondary region',
    ],
    actions: [
      'Deploy Prometheus exporters (`node_exporter`, `postgres_exporter`, `postfix_exporter`, `dovecot_exporter`) and connect Grafana alert rules.',
      'Configure PagerDuty/Slack/Email alerts for: Postfix deferred queue > 500 messages, p95 delivery latency > 1.8s, disk usage > 80%, TLS cert expiry < 14 days, and failed WAL archive jobs.',
      'Configure automated `pgBackRest` continuous WAL archiving + nightly encrypted base backups to a secondary region.',
      'Execute a live restore test onto a staging PostgreSQL instance and confirm RPO < 30s and RTO < 15 min.',
    ],
    commands: [
      {
        label: '9.1 Automated PostgreSQL Backup & Restore Verification Script',
        language: 'bash',
        code: `# Install pgBackRest for continuous WAL archiving + S3 point-in-time recovery
sudo apt-get install -y pgbackrest

# Trigger full encrypted base backup to S3
sudo -u postgres pgbackrest --stanza=alphanova --type=full backup

# Verify backup integrity & WAL archive continuity
sudo -u postgres pgbackrest --stanza=alphanova info
sudo -u postgres pgbackrest --stanza=alphanova check`,
      },
      {
        label: '9.2 Key Production Alert Thresholds (Prometheus Alerting Rules)',
        language: 'yaml',
        code: `groups:
  - name: alphanova_mail_slo
    rules:
      - alert: PostfixDeferredQueueHigh
        expr: postfix_queue_size{queue="deferred"} > 500
        for: 5m
        labels: { severity: critical }
      - alert: ApiHighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) / rate(http_requests_total[5m]) > 0.01
        for: 3m
        labels: { severity: critical }
      - alert: TlsCertificateExpiringSoon
        expr: probe_ssl_earliest_cert_expiry - time() < 86400 * 14
        for: 1h
        labels: { severity: warning }`,
      },
    ],
    verification: {
      command: 'sudo -u postgres pgbackrest --stanza=alphanova check && postqueue -p',
      expectedOutput: 'pgBackRest WAL archive check passed; Postfix mail queue empty or draining within < 2s.',
    },
    productionNotes: [
      'Never declare backups production-ready until you have restored a full backup into an isolated staging node and verified RLS tenant queries succeed.',
      'Retain immutable audit logs (`MESSAGE_RECALLED`, `DEVICE_WIPED`, `DKIM_KEY_ROTATED`) in both PostgreSQL and off-site WORM storage.',
    ],
  },
  {
    id: 'stage-10',
    stepNumber: '10',
    layer: 'Go-Live & Ops',
    title: 'Migration, End-to-End Smoke Tests & Live Production Cutover',
    subtitle: 'Migrate legacy mailboxes with zero mail loss, run full security & UX acceptance tests, switch MX records, and monitor live traffic.',
    estimatedTime: '45 min + cutover window',
    prerequisites: [
      'All Stages 01–09 verified green on production infrastructure',
      'MX DNS TTL lowered to 300 seconds at least 48 hours prior to cutover',
    ],
    actions: [
      'Run initial bulk mailbox migration from Microsoft 365 / Google Workspace via `imapsync` (preserving UIDs, folder hierarchy, read flags, and timestamps) 24–72 hours before cutover.',
      'Execute end-to-end smoke tests across the live interface: send/receive external TLS 1.3 mail (verify SPF/DKIM/DMARC = PASS in headers), test RFC 3798 read receipts, test Mute Thread archive suppression, test Recall Message audit logging, test Fuzzy Search & Mailbox Export, and verify Mobile Device revoke/wipe.',
      'Switch authoritative MX records to `mx1.acme-corp.com`, then run a final delta `imapsync` pass 1 hour later to capture any in-flight messages delivered to the legacy provider during DNS propagation.',
      'Monitor live Message Trace Explorer, Rspamd quarantine rate, and bounce/DMARC aggregate reports continuously for the first 72 hours; keep legacy MX warm in read-only mode for 7 days as an instant rollback safety net.',
    ],
    commands: [
      {
        label: '10.1 Zero-Downtime Mailbox Migration Pass (imapsync)',
        language: 'bash',
        code: `# Pre-cutover full sync + post-cutover incremental delta sync (idempotent)
imapsync \\
  --host1 imap.gmail.com --port1 993 --ssl1 --user1 claire.vance@acme-corp.com --passfile1 /etc/alphanova/src.pass \\
  --host2 mx1.acme-corp.com --port2 993 --ssl2 --user2 claire.vance@acme-corp.com --passfile2 /etc/alphanova/dst.pass \\
  --automap --syncinternaldates --nofoldersizes --usecache`,
      },
      {
        label: '10.2 Live SMTP TLS 1.3 + Auth + Deliverability Smoke Test (swaks)',
        language: 'bash',
        code: `# Verify authenticated port 587 TLS submission & DKIM/SPF/DMARC alignment
swaks \\
  --to check-auth@verifier.port25.com \\
  --from claire.vance@acme-corp.com \\
  --server mx1.acme-corp.com:587 \\
  --tls --auth-user claire.vance@acme-corp.com --auth-password "$TEST_APP_TOKEN" \\
  --header "Subject: AlphaNova Live Production Cutover Smoke Test"`,
      },
    ],
    verification: {
      command: 'tail -n 40 /var/log/mail.log | grep -E "status=sent|dkim|TLSv1.3"',
      expectedOutput: 'TLSv1.3 connection established, DKIM signed with m2026q4, status=sent (250 2.0.0 OK) with zero bounce or relay errors.',
    },
    productionNotes: [
      'Ramp outbound marketing/bulk sending volume gradually over 14 days on brand-new IP addresses (IP warm-up) while corporate person-to-person traffic goes live immediately.',
      'Rollback Plan: Because legacy DNS TTL is 300s and old mailboxes remain intact for 7 days, reverting MX records restores legacy routing within 5 minutes if an upstream ISP or firewall issue appears.',
    ],
  },
];

export function buildDeploymentManualMarkdown(): string {
  const sizingTable = [
    '| Tier | Role | Minimum Spec | HA Production Spec | Ports |',
    '| --- | --- | --- | --- | --- |',
    ...PRODUCTION_SERVER_SIZING.map(
      (r) => `| ${r.tier} | ${r.role} | ${r.minSpec} | ${r.haProductionSpec} | ${r.ports} |`
    ),
  ].join('\n');

  const stagesMd = DEPLOYMENT_STAGES.map((stage) => {
    const prereqs = stage.prerequisites.map((p) => `- ${p}`).join('\n');
    const actions = stage.actions.map((a, i) => `${i + 1}. ${a}`).join('\n');
    const cmds = stage.commands
      .map((c) => `#### ${c.label}\n\`\`\`${c.language}\n${c.code}\n\`\`\``)
      .join('\n\n');
    const notes = stage.productionNotes.map((n) => `- ${n}`).join('\n');

    return `### Stage ${stage.stepNumber}: ${stage.title} (${stage.layer} · ~${stage.estimatedTime})
${stage.subtitle}

**Prerequisites**
${prereqs}

**Implementation Steps**
${actions}

${cmds}

**Verification**
\`\`\`bash
${stage.verification.command}
\`\`\`
Expected: ${stage.verification.expectedOutput}

**Production Notes**
${notes}`;
  }).join('\n\n---\n\n');

  return `## Phase 4: End-to-End Server-to-Production Deployment Manual

### Production Infrastructure Sizing & Port Matrix
${sizingTable}

---

${stagesMd}
`;
}
