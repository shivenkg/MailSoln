import {
  ARCHITECTURE_DIAGRAMS,
  COMPETITOR_MATRIX,
  MOSCOW_MATRIX,
  PERSONAS,
  POSTGRES_MIGRATION_SQL,
  PRICING_TIERS,
  REQUIREMENTS_MATRIX,
  ROADMAP_PHASES,
  SLO_TARGETS,
  TARGET_SEGMENTS,
  TECH_DECISIONS,
  USER_JOURNEYS,
} from '../data/blueprintData';
import {
  DEPLOYMENT_REQUIREMENTS,
  DEPLOYMENT_STAGES,
  FROM_SCRATCH_PREREQUISITES,
  PRODUCTION_SERVER_SIZING,
} from '../data/deploymentManualData';

export type BlueprintPdfScope = 'all' | 'phase1' | 'phase2' | 'phase3' | 'phase4';

export interface BlueprintPdfExportOptions {
  scope?: BlueprintPdfScope;
  completedStages?: string[];
  checkedRequirements?: string[];
  checkedFromScratch?: string[];
}

type PdfFontId = 'F1' | 'F2' | 'F3';

interface PdfLineItem {
  text: string;
  font: PdfFontId;
  size: number;
  leading: number;
  gray?: number;
  indent?: number;
  isCode?: boolean;
  isSectionBanner?: boolean;
  ruleAfter?: boolean;
  bookmarkTitle?: string;
}

interface PdfBookmarkTarget {
  title: string;
  pageIndex: number;
  y: number;
}

function toPdfSafeAscii(input: string): string {
  return input
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, ' -- ')
    .replace(/\u2013/g, '-')
    .replace(/\u2022|\u00B7/g, ' | ')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2194/g, '<->')
    .replace(/\u00D7/g, 'x')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u2026/g, '...')
    .replace(/\t/g, '  ')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function escapePdfString(input: string): string {
  return toPdfSafeAscii(input)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const safe = toPdfSafeAscii(text).trim();
  if (!safe) return [''];
  const words = safe.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      if (word.length > maxChars) {
        let rest = word;
        while (rest.length > maxChars) {
          lines.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        current = rest;
      } else {
        current = word;
      }
      continue;
    }

    if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      if (word.length > maxChars) {
        let rest = word;
        while (rest.length > maxChars) {
          lines.push(rest.slice(0, maxChars));
          rest = rest.slice(maxChars);
        }
        current = rest;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function wrapCodeLine(line: string, maxChars: number): string[] {
  const safe = toPdfSafeAscii(line);
  if (safe.length <= maxChars) return [safe];
  const chunks: string[] = [];
  let offset = 0;
  while (offset < safe.length) {
    chunks.push(safe.slice(offset, offset + maxChars));
    offset += maxChars;
  }
  return chunks;
}

function formatPdfTimestamp(now: Date): { display: string; pdfStamp: string } {
  const pad = (n: number) => String(n).padStart(2, '0');
  const display = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(
    now.getHours()
  )}:${pad(now.getMinutes())}`;
  const pdfStamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(
    now.getHours()
  )}${pad(now.getMinutes())}${pad(now.getSeconds())}Z`;
  return { display, pdfStamp };
}

function buildItemsForScope(options: BlueprintPdfExportOptions): {
  title: string;
  filename: string;
  items: PdfLineItem[];
} {
  const scope: BlueprintPdfScope = options.scope ?? 'all';
  const completedStages = new Set(options.completedStages ?? []);
  const checkedReqs = new Set(options.checkedRequirements ?? []);
  const checkedFromScratch = new Set(options.checkedFromScratch ?? []);
  const items: PdfLineItem[] = [];

  const pushSpace = (leading = 8) => {
    items.push({ text: '', font: 'F1', size: 8, leading });
  };

  const pushSectionBanner = (heading: string, bookmarkTitle?: string) => {
    pushSpace(6);
    items.push({
      text: heading,
      font: 'F2',
      size: 12.5,
      leading: 22,
      gray: 0.08,
      isSectionBanner: true,
      bookmarkTitle: bookmarkTitle ?? heading,
    });
    pushSpace(4);
  };

  const pushSubheading = (heading: string, bookmarkTitle?: string) => {
    pushSpace(4);
    for (const [idx, line] of wrapText(heading, 78).entries()) {
      items.push({
        text: line,
        font: 'F2',
        size: 10.5,
        leading: 15,
        gray: 0.1,
        bookmarkTitle: idx === 0 ? bookmarkTitle : undefined,
      });
    }
  };

  const pushParagraph = (text: string, indent = 0, gray = 0.2) => {
    const maxChars = Math.max(48, 92 - Math.round(indent / 4.5));
    for (const line of wrapText(text, maxChars)) {
      items.push({ text: line, font: 'F1', size: 9.2, leading: 13, gray, indent });
    }
  };

  const pushBullet = (text: string, indent = 10) => {
    const maxChars = Math.max(44, 88 - Math.round(indent / 4.5));
    const lines = wrapText(text, maxChars);
    lines.forEach((line, idx) => {
      items.push({
        text: idx === 0 ? `- ${line}` : `  ${line}`,
        font: 'F1',
        size: 9,
        leading: 12.8,
        gray: 0.2,
        indent,
      });
    });
  };

  const pushCodeBlock = (label: string, code: string) => {
    items.push({
      text: `[${label}]`,
      font: 'F2',
      size: 8.2,
      leading: 12,
      gray: 0.28,
      indent: 6,
    });
    const rawLines = code.trim().split('\n');
    for (const rawLine of rawLines) {
      for (const wrapped of wrapCodeLine(rawLine, 94)) {
        items.push({
          text: wrapped || ' ',
          font: 'F3',
          size: 7.5,
          leading: 10.2,
          gray: 0.14,
          indent: 8,
          isCode: true,
        });
      }
    }
    pushSpace(6);
  };

  const scopeMeta: Record<BlueprintPdfScope, { title: string; subtitle: string; filename: string }> = {
    all: {
      title: 'AlphaNova Mail -- Master PRD, System Architecture & Deployment Manual',
      subtitle:
        'Complete 4-Phase Technical Blueprint: Product Discovery (PRD), System Architecture & Mermaid Diagrams, PostgreSQL 16 RLS Schema, and Server-to-Production Deployment Manual',
      filename: 'AlphaNova-Mail-Master-Blueprint-and-Deployment-Manual.pdf',
    },
    phase1: {
      title: 'AlphaNova Mail -- Phase 01: Product Requirements Document (PRD)',
      subtitle:
        'Vision, Target Segments, Personas, User Journeys, Requirements Matrix, MoSCoW Roadmap, Competitive Comparison & SLO Targets',
      filename: 'AlphaNova-Mail-Phase-01-PRD.pdf',
    },
    phase2: {
      title: 'AlphaNova Mail -- Phase 02: System Architecture & Mermaid Diagrams',
      subtitle:
        'Technology Decision Records, Multi-Tenant Isolation Boundaries, Protocol Pipelines & Component Architecture',
      filename: 'AlphaNova-Mail-Phase-02-System-Architecture.pdf',
    },
    phase3: {
      title: 'AlphaNova Mail -- Phase 03: PostgreSQL 16 Multi-Tenant Schema & RLS',
      subtitle:
        'Executable DDL Migration with Partitioned Message Metadata, Audit Logging & Row-Level Security Isolation Policies',
      filename: 'AlphaNova-Mail-Phase-03-PostgreSQL-Schema-RLS.pdf',
    },
    phase4: {
      title: 'AlphaNova Mail -- Phase 04: Deployment & Production Manual',
      subtitle:
        'Day-0 From-Scratch Prerequisites, Pre-Deployment Technical Requirements, Production Server Sizing, and 10-Stage / 44-Step Code-Backed Runbook',
      filename: 'AlphaNova-Mail-Phase-04-Deployment-Manual.pdf',
    },
  };

  const meta = scopeMeta[scope];
  const totalSteps = DEPLOYMENT_STAGES.reduce((sum, s) => sum + s.steps.length, 0);

  // Document Cover Header
  items.push({
    text: 'ALPHANOVA MAIL -- ENTERPRISE TECHNICAL BLUEPRINT',
    font: 'F2',
    size: 9,
    leading: 14,
    gray: 0.3,
    bookmarkTitle: 'Document Overview',
  });
  for (const line of wrapText(meta.title, 62)) {
    items.push({ text: line, font: 'F2', size: 15, leading: 20, gray: 0.05 });
  }
  pushParagraph(meta.subtitle, 0, 0.35);
  pushSpace(4);
  pushParagraph(
    `Scope: ${
      scope === 'all' ? 'Complete 4-Phase Blueprint' : scope.toUpperCase()
    } | Deployment Readiness: ${completedStages.size}/${DEPLOYMENT_STAGES.length} Stages Verified | ${
      checkedFromScratch.size
    }/${FROM_SCRATCH_PREREQUISITES.length} Day-0 Prerequisites | ${checkedReqs.size}/${
      DEPLOYMENT_REQUIREMENTS.length
    } Pre-Deploy Reqs | ${totalSteps} Code-Backed Steps`,
    0,
    0.32
  );
  items.push({ text: '', font: 'F1', size: 8, leading: 10, ruleAfter: true });

  // =========================================================================
  // PHASE 1: PRODUCT REQUIREMENTS DOCUMENT (PRD)
  // =========================================================================
  if (scope === 'all' || scope === 'phase1') {
    pushSectionBanner('PHASE 01 -- PRODUCT REQUIREMENTS DOCUMENT (PRD)', '01. Product Requirements (PRD)');

    pushSubheading('1.1 Product Vision & Strategic Positioning');
    pushParagraph(
      'AlphaNova Mail is a cloud-neutral, multi-tenant enterprise email and collaboration platform built as a primary business email infrastructure alternative to Microsoft Exchange Online and Google Workspace. By pairing open-standard mail engines (Postfix, Dovecot, Rspamd) with a purpose-built Go multi-tenant control plane, AlphaNova delivers sovereign data residency, predictable seat economics, cryptographic transport enforcement, and enterprise compliance journaling without hyperscaler lock-in.'
    );
    pushSpace(4);

    pushSubheading('1.2 Target Market Segments');
    for (const seg of TARGET_SEGMENTS) {
      pushBullet(
        `${seg.segment} (${seg.seatRange}) -- Pain: ${seg.primaryPain} | Trigger: ${seg.buyingTrigger} | Model: ${seg.deploymentModel}`
      );
    }
    pushSpace(4);

    pushSubheading('1.3 Core User Personas');
    for (const p of PERSONAS) {
      pushBullet(`${p.name} -- ${p.role} (${p.organization}) | Modules: ${p.primaryModules}`);
      for (const goal of p.goals) {
        pushParagraph(`Goal: ${goal}`, 20, 0.3);
      }
      for (const frust of p.frustrations) {
        pushParagraph(`Frustration: ${frust}`, 20, 0.38);
      }
    }
    pushSpace(4);

    pushSubheading('1.4 Critical End-to-End User Journeys');
    for (const j of USER_JOURNEYS) {
      pushBullet(`${j.title} (Actor: ${j.actor} | Trigger: ${j.trigger})`);
      j.steps.forEach((step, idx) => {
        pushParagraph(`${idx + 1}. ${step}`, 20, 0.28);
      });
      pushParagraph(`Success Outcome: ${j.successOutcome}`, 20, 0.18);
    }
    pushSpace(4);

    pushSubheading('1.5 Functional & Non-Functional Requirements Matrix');
    for (const grp of REQUIREMENTS_MATRIX) {
      pushBullet(`[${grp.category}] ${grp.domain}`);
      for (const req of grp.requirements) {
        pushParagraph(`* ${req}`, 20, 0.25);
      }
    }
    pushSpace(4);

    pushSubheading('1.6 MoSCoW Prioritization Matrix');
    for (const m of MOSCOW_MATRIX) {
      pushBullet(`[${m.priority}] ${m.module} (${m.milestone}): ${m.capabilities}`);
    }
    pushSpace(4);

    pushSubheading('1.7 Delivery Roadmap & Exit Gates');
    for (const r of ROADMAP_PHASES) {
      pushBullet(`${r.phase} (${r.timeline}) -- ${r.focus}`);
      for (const del of r.deliverables) {
        pushParagraph(`* ${del}`, 20, 0.28);
      }
      pushParagraph(`Exit Gate: ${r.exitGate}`, 20, 0.2);
    }
    pushSpace(4);

    pushSubheading('1.8 Competitive Comparison & Pricing Tiers');
    for (const row of COMPETITOR_MATRIX) {
      pushBullet(
        `${row.dimension} -- AlphaNova: ${row.alphanova} | Exchange Online: ${row.exchange} | Google Workspace: ${row.workspace}`
      );
    }
    pushSpace(4);
    for (const tier of PRICING_TIERS) {
      pushBullet(
        `${tier.name} (${tier.priceMonthly}) -- Audience: ${tier.audience} | Quota: ${tier.mailboxQuota} | Compliance: ${tier.compliance} | SLA: ${tier.sla}`
      );
    }
    pushSpace(4);

    pushSubheading('1.9 Service Level Objective (SLO) Targets');
    for (const slo of SLO_TARGETS) {
      pushBullet(`${slo.metric}: ${slo.target} (${slo.window})`);
    }
  }

  // =========================================================================
  // PHASE 2: SYSTEM ARCHITECTURE & MERMAID DIAGRAMS
  // =========================================================================
  if (scope === 'all' || scope === 'phase2') {
    pushSectionBanner(
      'PHASE 02 -- SYSTEM ARCHITECTURE & MERMAID DIAGRAMS',
      '02. System Architecture & Diagrams'
    );

    pushSubheading('2.1 Technology Decision Records (ADRs)');
    for (const adr of TECH_DECISIONS) {
      pushBullet(
        `${adr.topic}: ${adr.selection} (Alternative rejected: ${adr.alternative}) -- ${adr.rationale}`
      );
    }
    pushSpace(4);

    pushSubheading('2.2 Architecture Diagrams & Explanations');
    for (const diag of ARCHITECTURE_DIAGRAMS) {
      pushSubheading(diag.title, diag.title);
      pushParagraph(diag.subtitle, 0, 0.35);
      for (const exp of diag.explanation) {
        pushBullet(exp);
      }
      pushSpace(3);
      pushCodeBlock(`Mermaid Source -- ${diag.title}`, diag.mermaid);
    }
  }

  // =========================================================================
  // PHASE 3: POSTGRESQL 16 SCHEMA & RLS
  // =========================================================================
  if (scope === 'all' || scope === 'phase3') {
    pushSectionBanner(
      'PHASE 03 -- POSTGRESQL 16 MULTI-TENANT SCHEMA & RLS',
      '03. PostgreSQL Schema & RLS'
    );
    pushParagraph(
      'Production DDL migration enforcing strict multi-tenant Row-Level Security (RLS) across domains, users, mailboxes, folders, partitioned messages, attachments, audit logs, and idempotency keys.'
    );
    pushSpace(4);
    pushCodeBlock('PostgreSQL 16 Migration SQL -- 0001_initial_multitenant_email_schema.sql', POSTGRES_MIGRATION_SQL);
  }

  // =========================================================================
  // PHASE 4: DEPLOYMENT & PRODUCTION MANUAL
  // =========================================================================
  if (scope === 'all' || scope === 'phase4') {
    pushSectionBanner(
      'PHASE 04 -- DEPLOYMENT & PRODUCTION MANUAL',
      '04. Deployment & Production Manual'
    );

    // 4.1 Day-0 From-Scratch Prerequisites
    pushSubheading(
      `4.1 From-Scratch Deployment Prerequisites (${checkedFromScratch.size}/${FROM_SCRATCH_PREREQUISITES.length} Ready)`,
      'Day-0 From-Scratch Prerequisites'
    );
    pushParagraph(
      'Complete these greenfield Day-0 prerequisites before provisioning servers or running Stage 01.'
    );
    for (const prereq of FROM_SCRATCH_PREREQUISITES) {
      const mark = checkedFromScratch.has(prereq.id) ? '[DONE]' : '[TODO]';
      pushBullet(
        `${mark} ${prereq.id} (${prereq.phase} | Owner: ${prereq.owner} | Required for: ${prereq.requiredFor}) -- ${prereq.title}`
      );
      pushParagraph(prereq.details, 20, 0.28);
      pushCodeBlock(`Prep / Check Command (${prereq.id})`, prereq.prepCommand);
    }

    // 4.2 Pre-Deployment Technical Requirements
    pushSubheading(
      `4.2 Pre-Deployment Technical Requirements (${checkedReqs.size}/${DEPLOYMENT_REQUIREMENTS.length} Verified)`,
      'Pre-Deployment Requirements'
    );
    for (const req of DEPLOYMENT_REQUIREMENTS) {
      const mark = checkedReqs.has(req.id) ? '[DONE]' : '[TODO]';
      pushBullet(
        `${mark} ${req.id} [${req.priority} | ${req.category}] ${req.item}: ${req.specification}`
      );
      pushParagraph(`Verify: ${req.verificationHint}`, 20, 0.32);
    }
    pushSpace(4);

    // 4.3 Production Server Sizing Matrix
    pushSubheading('4.3 Production Server Sizing & Network Port Matrix', 'Production Server Sizing');
    for (const row of PRODUCTION_SERVER_SIZING) {
      pushBullet(`${row.tier} -- ${row.role}`);
      pushParagraph(
        `Pilot Spec: ${row.minSpec} | HA Production: ${row.haProductionSpec} | Ports: ${row.ports}`,
        20,
        0.28
      );
    }
    pushSpace(6);

    // 4.4 Stages 01..10 with every step & example code
    pushSubheading(
      `4.4 Step-by-Step Production Deployment Stages (${DEPLOYMENT_STAGES.length} Stages / ${totalSteps} Code-Backed Steps)`,
      'Deployment Stages 01-10'
    );
    for (const stage of DEPLOYMENT_STAGES) {
      const statusTag = completedStages.has(stage.id) ? '[VERIFIED]' : '[PENDING]';
      pushSubheading(
        `Stage ${stage.stepNumber}: ${stage.title} ${statusTag}`,
        `Stage ${stage.stepNumber}: ${stage.title}`
      );
      pushParagraph(
        `Layer: ${stage.layer} | Est. Time: ${stage.estimatedTime} | Steps: ${stage.steps.length}`,
        0,
        0.32
      );
      pushParagraph(stage.subtitle, 0, 0.22);

      if (stage.prerequisites.length > 0) {
        pushParagraph(`Prerequisites: ${stage.prerequisites.join(' | ')}`, 0, 0.34);
      }
      pushSpace(3);

      for (const step of stage.steps) {
        pushBullet(`Step ${step.stepCode} -- ${step.title}`);
        pushParagraph(step.description, 16, 0.24);
        pushCodeBlock(`${step.codeLabel} (${step.language})`, step.code);
      }

      pushParagraph(`Stage ${stage.stepNumber} Verification:`, 0, 0.22);
      pushCodeBlock(`Verify Stage ${stage.stepNumber}`, stage.verification.command);
      pushParagraph(`Expected Output: ${stage.verification.expectedOutput}`, 8, 0.3);

      if (stage.productionNotes.length > 0) {
        pushParagraph('Production Hardening Notes:', 0, 0.22);
        for (const note of stage.productionNotes) {
          pushBullet(note, 12);
        }
      }

      items.push({ text: '', font: 'F1', size: 8, leading: 10, ruleAfter: true });
    }
  }

  return { title: meta.title, filename: meta.filename, items };
}

/**
 * Generates and downloads a valid multi-page binary PDF 1.4 document for the
 * AlphaNova Mail Master Blueprint (PRD, Architecture, PostgreSQL Schema, and
 * Production Deployment Manual), complete with monospace code blocks and
 * native clickable PDF Outlines/Bookmarks.
 */
export function exportBlueprintToPdf(options: BlueprintPdfExportOptions = {}): {
  filename: string;
  pageCount: number;
} {
  const { title, filename, items } = buildItemsForScope(options);
  const { display: timestampDisplay, pdfStamp } = formatPdfTimestamp(new Date());

  const pageWidth = 612;
  const pageHeight = 792;
  const marginX = 48;
  const contentWidth = pageWidth - marginX * 2;
  const topY = 740;
  const bottomY = 56;

  const pages: string[][] = [];
  const bookmarks: PdfBookmarkTarget[] = [];
  let currentOps: string[] = [];
  let cursorY = topY;

  const flushPage = () => {
    if (currentOps.length > 0) {
      pages.push(currentOps);
      currentOps = [];
    }
    cursorY = topY;
  };

  for (const item of items) {
    const neededHeight = item.leading + (item.isSectionBanner ? 6 : 0);
    if (cursorY - neededHeight < bottomY) {
      flushPage();
    }

    if (item.bookmarkTitle) {
      bookmarks.push({
        title: toPdfSafeAscii(item.bookmarkTitle).slice(0, 82),
        pageIndex: pages.length,
        y: Math.min(pageHeight, Math.round(cursorY + 14)),
      });
    }

    const indent = item.indent ?? 0;

    if (item.isSectionBanner && item.text) {
      const boxY = cursorY - 5;
      currentOps.push(
        [
          'q',
          '0.93 0.96 1.00 rg',
          `${marginX} ${boxY.toFixed(1)} ${contentWidth} 20 re f`,
          '0.11 0.31 0.85 rg',
          `${marginX} ${boxY.toFixed(1)} 3.5 20 re f`,
          `BT /F2 ${item.size} Tf 0.08 0.19 0.48 rg 1 0 0 1 ${(marginX + 10).toFixed(
            1
          )} ${(cursorY + 1).toFixed(1)} Tm (${escapePdfString(item.text)}) Tj ET`,
          'Q',
        ].join('\n')
      );
    } else if (item.isCode) {
      const bgY = cursorY - 2.6;
      const codeX = marginX + indent;
      const codeW = contentWidth - indent;
      currentOps.push(
        [
          'q',
          '0.95 0.96 0.98 rg',
          `${codeX.toFixed(1)} ${bgY.toFixed(1)} ${codeW.toFixed(1)} ${item.leading.toFixed(
            1
          )} re f`,
          '0.80 0.84 0.90 rg',
          `${codeX.toFixed(1)} ${bgY.toFixed(1)} 2.0 ${item.leading.toFixed(1)} re f`,
          `BT /${item.font} ${item.size} Tf ${(item.gray ?? 0.14).toFixed(2)} g 1 0 0 1 ${(
            codeX + 6
          ).toFixed(1)} ${cursorY.toFixed(1)} Tm (${escapePdfString(item.text)}) Tj ET`,
          'Q',
        ].join('\n')
      );
    } else if (item.text) {
      const gray = item.gray ?? 0.14;
      currentOps.push(
        `BT /${item.font} ${item.size} Tf ${gray.toFixed(2)} g 1 0 0 1 ${(marginX + indent).toFixed(
          1
        )} ${cursorY.toFixed(1)} Tm (${escapePdfString(item.text)}) Tj ET`
      );
    }

    cursorY -= item.leading;

    if (item.ruleAfter) {
      const ruleY = Math.max(bottomY, cursorY + 4);
      currentOps.push(
        `0.82 G 0.6 w ${marginX} ${ruleY.toFixed(1)} m ${(pageWidth - marginX).toFixed(
          1
        )} ${ruleY.toFixed(1)} l S`
      );
      cursorY -= 6;
    }
  }
  flushPage();

  if (pages.length === 0) {
    pages.push(['BT /F1 11 Tf 0.10 g 1 0 0 1 48 740 Tm (AlphaNova Mail Blueprint) Tj ET']);
  }

  const totalPages = pages.length;
  const shortHeader = toPdfSafeAscii(title).slice(0, 88);

  const pageStreams = pages.map((ops, idx) => {
    const streamParts: string[] = [];

    // Subtle top running header
    streamParts.push(
      [
        'q',
        `BT /F2 7.8 Tf 0.35 g 1 0 0 1 ${marginX} 764 Tm (${escapePdfString(shortHeader)}) Tj ET`,
        `0.85 G 0.5 w ${marginX} 758 m ${pageWidth - marginX} 758 l S`,
        'Q',
      ].join('\n')
    );

    streamParts.push(...ops);

    // Bottom footer rule + timestamp + page numbering
    const footerText = `AlphaNova Mail Technical Blueprint  |  Exported ${timestampDisplay}  |  Page ${
      idx + 1
    } of ${totalPages}`;
    streamParts.push(
      [
        'q',
        `0.82 G 0.5 w ${marginX} 42 m ${pageWidth - marginX} 42 l S`,
        `BT /F1 7.8 Tf 0.42 g 1 0 0 1 ${marginX} 28 Tm (${escapePdfString(footerText)}) Tj ET`,
        'Q',
      ].join('\n')
    );

    return streamParts.join('\n');
  });

  // Assemble PDF 1.4 object table
  // 1: Catalog, 2: Pages, 3: Helvetica (/F1), 4: Helvetica-Bold (/F2), 5: Courier (/F3)
  const objects: string[] = [];
  const pageObjNumbers: number[] = [];
  for (let i = 0; i < totalPages; i += 1) {
    pageObjNumbers.push(6 + i * 2);
  }

  const nextObjStart = 6 + totalPages * 2;
  const hasBookmarks = bookmarks.length > 0;
  const outlinesRootObjNum = nextObjStart;
  const firstBookmarkObjNum = outlinesRootObjNum + 1;
  const lastBookmarkObjNum = firstBookmarkObjNum + bookmarks.length - 1;
  const infoObjNum = hasBookmarks ? lastBookmarkObjNum + 1 : nextObjStart;

  objects.push(
    hasBookmarks
      ? `1 0 obj\n<< /Type /Catalog /Pages 2 0 R /Outlines ${outlinesRootObjNum} 0 R /PageMode /UseOutlines >>\nendobj\n`
      : '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n'
  );
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNumbers
      .map((n) => `${n} 0 R`)
      .join(' ')}] /Count ${totalPages} >>\nendobj\n`
  );
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n');
  objects.push('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n');

  pageStreams.forEach((stream, idx) => {
    const pageObjNum = 6 + idx * 2;
    const contentObjNum = pageObjNum + 1;
    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjNum} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  });

  if (hasBookmarks) {
    objects.push(
      `${outlinesRootObjNum} 0 obj\n<< /Type /Outlines /First ${firstBookmarkObjNum} 0 R /Last ${lastBookmarkObjNum} 0 R /Count ${bookmarks.length} >>\nendobj\n`
    );

    bookmarks.forEach((bm, idx) => {
      const objNum = firstBookmarkObjNum + idx;
      const prevClause = idx > 0 ? ` /Prev ${objNum - 1} 0 R` : '';
      const nextClause = idx < bookmarks.length - 1 ? ` /Next ${objNum + 1} 0 R` : '';
      const targetPageObj = pageObjNumbers[Math.min(bm.pageIndex, pageObjNumbers.length - 1)];
      objects.push(
        `${objNum} 0 obj\n<< /Title (${escapePdfString(
          bm.title
        )}) /Parent ${outlinesRootObjNum} 0 R${prevClause}${nextClause} /Dest [${targetPageObj} 0 R /XYZ 0 ${
          bm.y
        } 0] >>\nendobj\n`
      );
    });
  }

  objects.push(
    `${infoObjNum} 0 obj\n<< /Title (${escapePdfString(
      title
    )}) /Author (AlphaNova Mail Architecture Team) /Subject (Enterprise Email Master PRD, System Architecture, PostgreSQL RLS Schema & Production Deployment Manual) /Creator (AlphaNova Mail) /Producer (AlphaNova Mail Blueprint PDF Engine) /CreationDate (D:${pdfStamp}) >>\nendobj\n`
  );

  const header = '%PDF-1.4\n';
  const offsets: number[] = [0];
  let runningLength = header.length;

  for (const obj of objects) {
    offsets.push(runningLength);
    runningLength += obj.length;
  }

  const xrefStart = runningLength;
  const xrefLines = [
    'xref',
    `0 ${objects.length + 1}`,
    '0000000000 65535 f ',
    ...offsets.slice(1).map((off) => `${String(off).padStart(10, '0')} 00000 n `),
  ];

  const trailer = [
    'trailer',
    `<< /Size ${objects.length + 1} /Root 1 0 R /Info ${infoObjNum} 0 R >>`,
    'startxref',
    String(xrefStart),
    '%%EOF',
  ];

  const pdfString = header + objects.join('') + xrefLines.join('\n') + '\n' + trailer.join('\n');
  const blob = new Blob([pdfString], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);

  return { filename, pageCount: totalPages };
}
