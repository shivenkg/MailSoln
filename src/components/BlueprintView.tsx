import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardList,
  Copy,
  Download,
  FileDown,
  ListChecks,
  RotateCcw,
  Server,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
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
  buildFullMarkdownExport,
} from '../data/blueprintData';
import {
  DEPLOYMENT_REQUIREMENTS,
  DEPLOYMENT_STAGES,
  FROM_SCRATCH_PREREQUISITES,
  PRODUCTION_SERVER_SIZING,
  type DeploymentRequirementCategory,
  type DeploymentStage,
  type FromScratchPrerequisitePhase,
} from '../data/deploymentManualData';
import {
  GITHUB_README_MARKDOWN,
  INSTALLATION_AND_OPERATIONS_GUIDES,
} from '../data/githubReadmeData';
import { MermaidDiagram } from './MermaidDiagram';
import { exportBlueprintToPdf, type BlueprintPdfScope } from '../utils/blueprintPdfExport';

interface BlueprintViewProps {
  onNotify: (message: string) => void;
}

type BlueprintTab = 'phase1' | 'phase2' | 'phase3' | 'phase4' | 'phase5';
type LayerFilter = 'All' | DeploymentStage['layer'];
type RequirementCategoryFilter = 'All' | DeploymentRequirementCategory;
type FromScratchPhaseFilter = 'All' | FromScratchPrerequisitePhase;

const DEPLOY_CHECKLIST_STORAGE_KEY = 'alphanova.blueprint.deployChecklist.v1';
const DEPLOY_REQS_STORAGE_KEY = 'alphanova.blueprint.deployReqs.v1';
const FROM_SCRATCH_STORAGE_KEY = 'alphanova.blueprint.fromScratchPrereqs.v1';

const FROM_SCRATCH_PHASE_FILTERS: FromScratchPhaseFilter[] = [
  'All',
  '01. Accounts & Domain',
  '02. Cloud & Network',
  '03. Repo & Workstation',
  '04. Identity & Secrets',
  '05. Migration & Governance',
];

const REQUIREMENT_CATEGORY_FILTERS: RequirementCategoryFilter[] = [
  'All',
  'Compute & OS',
  'Network & DNS',
  'Software & Services',
  'Security & Compliance',
  'Secrets & Config',
  'Backup & Observability',
];

const LAYER_FILTERS: LayerFilter[] = [
  'All',
  'Infrastructure',
  'Database & Storage',
  'Mail Engines',
  'Backend & Identity',
  'Frontend & Edge',
  'Go-Live & Ops',
];

function loadCompletedStages(): string[] {
  try {
    const raw = localStorage.getItem(DEPLOY_CHECKLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function loadCheckedRequirements(): string[] {
  try {
    const raw = localStorage.getItem(DEPLOY_REQS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function loadCheckedFromScratch(): string[] {
  try {
    const raw = localStorage.getItem(FROM_SCRATCH_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function BlueprintView({ onNotify }: BlueprintViewProps) {
  const [activeTab, setActiveTab] = useState<BlueprintTab>('phase1');
  const [reqFilter, setReqFilter] = useState<'All' | 'Functional' | 'Non-Functional'>('All');
  const [copiedSql, setCopiedSql] = useState(false);
  const [layerFilter, setLayerFilter] = useState<LayerFilter>('All');
  const [fromScratchPhase, setFromScratchPhase] = useState<FromScratchPhaseFilter>('All');
  const [deployReqCategory, setDeployReqCategory] = useState<RequirementCategoryFilter>('All');
  const [deployReqPriority, setDeployReqPriority] = useState<'All' | 'Mandatory' | 'Recommended'>('All');
  const [completedStages, setCompletedStages] = useState<string[]>(loadCompletedStages);
  const [checkedRequirements, setCheckedRequirements] = useState<string[]>(loadCheckedRequirements);
  const [checkedFromScratch, setCheckedFromScratch] = useState<string[]>(loadCheckedFromScratch);
  const [copiedBlockKey, setCopiedBlockKey] = useState<string | null>(null);
  const [copiedReqsMd, setCopiedReqsMd] = useState(false);
  const [copiedFromScratchMd, setCopiedFromScratchMd] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(DEPLOY_CHECKLIST_STORAGE_KEY, JSON.stringify(completedStages));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }, [completedStages]);

  useEffect(() => {
    try {
      localStorage.setItem(DEPLOY_REQS_STORAGE_KEY, JSON.stringify(checkedRequirements));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }, [checkedRequirements]);

  useEffect(() => {
    try {
      localStorage.setItem(FROM_SCRATCH_STORAGE_KEY, JSON.stringify(checkedFromScratch));
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }, [checkedFromScratch]);

  const filteredReqs =
    reqFilter === 'All'
      ? REQUIREMENTS_MATRIX
      : REQUIREMENTS_MATRIX.filter((r) => r.category === reqFilter);

  const filteredFromScratch =
    fromScratchPhase === 'All'
      ? FROM_SCRATCH_PREREQUISITES
      : FROM_SCRATCH_PREREQUISITES.filter((item) => item.phase === fromScratchPhase);

  const filteredDeployRequirements = DEPLOYMENT_REQUIREMENTS.filter((req) => {
    if (deployReqCategory !== 'All' && req.category !== deployReqCategory) return false;
    if (deployReqPriority !== 'All' && req.priority !== deployReqPriority) return false;
    return true;
  });

  const mandatoryReqCount = DEPLOYMENT_REQUIREMENTS.filter((r) => r.priority === 'Mandatory').length;
  const checkedMandatoryCount = DEPLOYMENT_REQUIREMENTS.filter(
    (r) => r.priority === 'Mandatory' && checkedRequirements.includes(r.id)
  ).length;

  const filteredStages =
    layerFilter === 'All'
      ? DEPLOYMENT_STAGES
      : DEPLOYMENT_STAGES.filter((stage) => stage.layer === layerFilter);

  const totalStepCount = DEPLOYMENT_STAGES.reduce(
    (sum, stage) => sum + stage.steps.length,
    0
  );

  const completionPercent = Math.round(
    (completedStages.length / DEPLOYMENT_STAGES.length) * 100
  );

  const toggleFromScratchChecked = (id: string) => {
    setCheckedFromScratch((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCopyFromScratchChecklist = () => {
    const lines = [
      '# AlphaNova Mail — From-Scratch Deployment Prerequisites (Day-0 Checklist)',
      '',
      ...FROM_SCRATCH_PREREQUISITES.map((item) => {
        const mark = checkedFromScratch.includes(item.id) ? 'x' : ' ';
        return `- [${mark}] **${item.id}** (${item.phase} · Owner: ${item.owner} · ${item.requiredFor}) — **${item.title}**: ${item.details} _(Prep: \`${item.prepCommand}\`)_`;
      }),
    ].join('\n');
    navigator.clipboard?.writeText(lines).catch(() => {});
    setCopiedFromScratchMd(true);
    onNotify('Copied From-Scratch Deployment Prerequisites checklist to clipboard.');
    setTimeout(() => setCopiedFromScratchMd(false), 1800);
  };

  const toggleRequirementChecked = (reqId: string) => {
    setCheckedRequirements((prev) =>
      prev.includes(reqId) ? prev.filter((id) => id !== reqId) : [...prev, reqId]
    );
  };

  const handleCopyRequirementsChecklist = () => {
    const lines = [
      '# AlphaNova Mail — Pre-Deployment Requirements Checklist',
      '',
      ...DEPLOYMENT_REQUIREMENTS.map((req) => {
        const mark = checkedRequirements.includes(req.id) ? 'x' : ' ';
        return `- [${mark}] **${req.id}** (${req.category} · ${req.priority}) — **${req.item}**: ${req.specification} _(Verify: \`${req.verificationHint}\`)_`;
      }),
    ].join('\n');
    navigator.clipboard?.writeText(lines).catch(() => {});
    setCopiedReqsMd(true);
    onNotify('Copied Pre-Deployment Requirements checklist to clipboard.');
    setTimeout(() => setCopiedReqsMd(false), 1800);
  };

  const toggleStageCompletion = (stageId: string, stepNumber: string) => {
    setCompletedStages((prev) => {
      const exists = prev.includes(stageId);
      const next = exists ? prev.filter((id) => id !== stageId) : [...prev, stageId];
      onNotify(
        exists
          ? `Marked Deployment Stage ${stepNumber} as pending.`
          : `Marked Deployment Stage ${stepNumber} as verified.`
      );
      return next;
    });
  };

  const handleResetChecklist = () => {
    setCompletedStages([]);
    setCheckedRequirements([]);
    setCheckedFromScratch([]);
    onNotify('Reset deployment verification, from-scratch prerequisites, and requirements checklists.');
  };

  const handleCopyBlock = (key: string, label: string, code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedBlockKey(key);
    onNotify(`Copied ${label} to clipboard.`);
    setTimeout(() => {
      setCopiedBlockKey((current) => (current === key ? null : current));
    }, 1800);
  };

  const scrollToStage = (stageId: string) => {
    const el = document.getElementById(stageId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCopySql = () => {
    navigator.clipboard?.writeText(POSTGRES_MIGRATION_SQL).catch(() => {});
    setCopiedSql(true);
    onNotify('Copied PostgreSQL 16 multi-tenant migration SQL to clipboard.');
    setTimeout(() => setCopiedSql(false), 1800);
  };

  const [showPdfMenu, setShowPdfMenu] = useState(false);
  const pdfMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showPdfMenu) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (pdfMenuRef.current && !pdfMenuRef.current.contains(event.target as Node)) {
        setShowPdfMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showPdfMenu]);

  const handleExportMarkdown = () => {
    const md = buildFullMarkdownExport();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'AlphaNova-Mail-Master-Blueprint-and-Deployment-Manual.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Exported complete Blueprint Markdown (PRD, Architecture, SQL & Deployment Manual).');
  };

  const handleDownloadGithubReadme = () => {
    const blob = new Blob([GITHUB_README_MARKDOWN], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'README.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Downloaded GitHub Repository README.md.');
  };

  const handleExportPdf = (scope: BlueprintPdfScope = 'all') => {
    setShowPdfMenu(false);
    const { filename, pageCount } = exportBlueprintToPdf({
      scope,
      completedStages,
      checkedRequirements,
      checkedFromScratch,
    });
    const scopeLabel =
      scope === 'all'
        ? 'Complete 4-Phase Blueprint'
        : scope === 'phase1'
          ? 'Phase 01 (PRD)'
          : scope === 'phase2'
            ? 'Phase 02 (Architecture & Diagrams)'
            : scope === 'phase3'
              ? 'Phase 03 (PostgreSQL Schema & RLS)'
              : 'Phase 04 (Deployment & Production Manual)';
    onNotify(`Exported ${scopeLabel} PDF (${pageCount} pages) as ${filename}.`);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-white dark:bg-slate-950">
      {/* Phase Selector Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-6 pt-5 shrink-0">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
            <div>
              <h1 className="text-lg font-semibold text-slate-950 dark:text-white">
                AlphaNova Mail — Master PRD, System Architecture &amp; Deployment Manual
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Phase 1 Product Discovery, Phase 2 Live Mermaid Architecture, Phase 3 PostgreSQL RLS Schema, and Phase 4 End-to-End Server-to-Production Manual
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* Split Export PDF Button (Full Blueprint or Individual Phase) */}
              <div ref={pdfMenuRef} className="relative inline-flex items-stretch">
                <button
                  type="button"
                  onClick={() => handleExportPdf('all')}
                  className="inline-flex items-center gap-1.5 pl-3.5 pr-3 py-2 rounded-l-md bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                  title="Download complete 4-phase Blueprint & Production Manual as PDF with bookmarks"
                >
                  <FileDown className="w-3.5 h-3.5" />
                  Export PDF
                </button>
                <button
                  type="button"
                  onClick={() => setShowPdfMenu((prev) => !prev)}
                  aria-label="Choose Blueprint PDF export scope"
                  aria-expanded={showPdfMenu}
                  className="inline-flex items-center px-2 py-2 rounded-r-md border-l border-blue-600 bg-blue-700 hover:bg-blue-800 text-white text-xs transition-colors cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>

                {showPdfMenu && (
                  <div className="absolute right-0 top-full mt-1.5 w-72 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1 z-30">
                    <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                      Export Blueprint as PDF
                    </div>
                    {(
                      [
                        {
                          scope: 'all',
                          label: 'Complete Blueprint (All 4 Phases)',
                          sub: 'PRD, Architecture, SQL & Full 44-Step Manual',
                        },
                        {
                          scope: 'phase1',
                          label: '01. Product Requirements (PRD)',
                          sub: 'Vision, Personas, Journeys, MoSCoW & SLOs',
                        },
                        {
                          scope: 'phase2',
                          label: '02. System Architecture & Diagrams',
                          sub: 'ADRs, Isolation Flows & Mermaid Specs',
                        },
                        {
                          scope: 'phase3',
                          label: '03. PostgreSQL Schema & RLS',
                          sub: 'Full PostgreSQL 16 Multi-Tenant DDL',
                        },
                        {
                          scope: 'phase4',
                          label: '04. Deployment & Production Manual',
                          sub: 'Day-0 Prereqs, Requirements & 10 Stages',
                        },
                      ] as Array<{ scope: BlueprintPdfScope; label: string; sub: string }>
                    ).map((opt) => (
                      <button
                        key={opt.scope}
                        type="button"
                        onClick={() => handleExportPdf(opt.scope)}
                        className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-900 dark:text-slate-100">
                            {opt.label}
                          </span>
                          {opt.scope === activeTab && (
                            <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-400">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {opt.sub}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleExportMarkdown}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Markdown
              </button>

              <button
                type="button"
                onClick={handleDownloadGithubReadme}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-emerald-600/80 dark:border-emerald-500/80 bg-emerald-700 hover:bg-emerald-800 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Download GitHub Repository README.md"
              >
                <Download className="w-3.5 h-3.5" />
                Download README.md
              </button>
            </div>
          </div>

          <nav className="flex items-center gap-6 text-sm overflow-x-auto" aria-label="Blueprint phases">
            {(
              [
                { id: 'phase1', label: '01. Product Requirements (PRD)' },
                { id: 'phase2', label: '02. System Architecture & Mermaid Diagrams' },
                { id: 'phase3', label: '03. PostgreSQL Schema & RLS' },
                { id: 'phase4', label: '04. Deployment & Production Manual' },
                { id: 'phase5', label: '05. GitHub README, Installation & User Guides' },
              ] as Array<{ id: BlueprintTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3 font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'border-blue-700 text-blue-700 dark:border-blue-400 dark:text-blue-400'
                    : 'border-transparent text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-6 py-8 space-y-12">
          {/* PHASE 1: COMPREHENSIVE PRODUCT REQUIREMENTS DOCUMENT */}
          {activeTab === 'phase1' && (
            <>
              {/* 1. Vision & Market Sizing */}
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-3">
                  <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                    01. Product Vision &amp; Strategic Positioning
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    AlphaNova Mail is a cloud-neutral, multi-tenant enterprise email and collaboration
                    platform built as a primary business email infrastructure alternative to Microsoft
                    Exchange Online and Google Workspace. By pairing battle-tested open-standard mail
                    engines (Postfix, Dovecot, Rspamd) with a purpose-built Go multi-tenant control
                    plane, AlphaNova delivers sovereign data residency, predictable seat economics,
                    cryptographic transport enforcement, and enterprise compliance journaling without
                    hyperscaler lock-in.
                  </p>
                  <div className="pt-2 text-xs text-slate-500 dark:text-slate-400">
                    Core Principle: Never reinvent mature RFC mail engines or cryptography · Differentiate on multi-tenant orchestration, admin governance, security policy, and responsive collaboration UX.
                  </div>
                </div>

                <div className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 space-y-3">
                  <h3 className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    TAM / SAM / SOM Market Model
                  </h3>
                  <dl className="space-y-2.5 text-xs">
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">TAM (Global B2B Mail Seats)</dt>
                      <dd className="font-mono font-semibold tabular-nums text-slate-950 dark:text-white">
                        $38.4B / yr
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">SAM (Sovereign &amp; Mid-Ent)</dt>
                      <dd className="font-mono font-semibold tabular-nums text-slate-950 dark:text-white">
                        $7.2B / yr
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">SOM (36-Month Target)</dt>
                      <dd className="font-mono font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                        $145M ARR
                      </dd>
                    </div>
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Target Blended ARPU</dt>
                      <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        $8.40 / seat / mo
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>

              {/* 2. Target Customer Segments */}
              <section className="space-y-3">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                  02. Target Customer Segments
                </h2>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 pl-4 pr-3 font-medium">Segment</th>
                        <th className="py-2.5 px-3 font-medium whitespace-nowrap">Seat Profile</th>
                        <th className="py-2.5 px-3 font-medium">Primary Pain Point</th>
                        <th className="py-2.5 px-3 font-medium">Buying Trigger</th>
                        <th className="py-2.5 pl-3 pr-4 font-medium">Deployment Model</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {TARGET_SEGMENTS.map((seg) => (
                        <tr key={seg.segment}>
                          <td className="py-3 pl-4 pr-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {seg.segment}
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {seg.seatRange}
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-400 leading-relaxed">
                            {seg.primaryPain}
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-400 leading-relaxed">
                            {seg.buyingTrigger}
                          </td>
                          <td className="py-3 pl-3 pr-4 text-slate-800 dark:text-slate-200 font-medium">
                            {seg.deploymentModel}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* 3. Buyer & User Personas */}
              <section className="space-y-3">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                  03. Core Enterprise Personas
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {PERSONAS.map((p) => (
                    <div
                      key={p.name}
                      className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-3"
                    >
                      <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                        <div className="text-sm font-semibold text-slate-950 dark:text-white">
                          {p.name}
                        </div>
                        <div className="text-xs text-blue-700 dark:text-blue-400 font-medium mt-0.5">
                          {p.role}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {p.organization}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Key Objectives
                        </div>
                        <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                          {p.goals.map((g, idx) => (
                            <li key={idx}>{g}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Current Frustrations
                        </div>
                        <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                          {p.frustrations.map((f, idx) => (
                            <li key={idx}>{f}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                        Primary Surfaces: <span className="text-slate-700 dark:text-slate-300">{p.primaryModules}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 4. End-to-End User Journeys */}
              <section className="space-y-3">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                  04. Critical End-to-End User Journeys
                </h2>
                <div className="space-y-4">
                  {USER_JOURNEYS.map((j) => (
                    <div
                      key={j.id}
                      className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 space-y-3"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                          {j.title}
                        </h3>
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          Actor: {j.actor}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">Trigger:</span>{' '}
                        {j.trigger}
                      </p>
                      <ol className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-1">
                        {j.steps.map((step, idx) => (
                          <li
                            key={idx}
                            className="p-3 rounded border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 text-xs text-slate-700 dark:text-slate-300 leading-relaxed"
                          >
                            <div className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400 mb-1">
                              Step {idx + 1}
                            </div>
                            {step}
                          </li>
                        ))}
                      </ol>
                      <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium pt-1">
                        Measurable Outcome: {j.successOutcome}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 5. Functional & Non-Functional Requirements */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                    05. Functional &amp; Non-Functional Requirements
                  </h2>
                  <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-900 rounded-md">
                    {(['All', 'Functional', 'Non-Functional'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setReqFilter(tab)}
                        className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                          reqFilter === tab
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-950">
                  {filteredReqs.map((grp) => (
                    <div
                      key={grp.domain}
                      className="p-5 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-4"
                    >
                      <div>
                        <div className="text-xs font-medium text-blue-700 dark:text-blue-400">
                          {grp.category}
                        </div>
                        <div className="text-sm font-semibold text-slate-950 dark:text-white mt-0.5">
                          {grp.domain}
                        </div>
                      </div>
                      <ul className="space-y-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300 list-disc pl-4">
                        {grp.requirements.map((req, idx) => (
                          <li key={idx}>{req}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>

              {/* 6. MoSCoW Feature Prioritization & Phased Roadmap */}
              <section className="space-y-4">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                  06. Prioritised MoSCoW Feature Matrix &amp; Release Roadmap
                </h2>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 pl-4 pr-3 font-medium">Priority</th>
                        <th className="py-2.5 px-3 font-medium">Module</th>
                        <th className="py-2.5 px-3 font-medium">Core Capabilities</th>
                        <th className="py-2.5 pl-3 pr-4 font-medium whitespace-nowrap">Milestone</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {MOSCOW_MATRIX.map((row) => (
                        <tr key={row.module}>
                          <td className="py-3 pl-4 pr-3 font-semibold whitespace-nowrap text-slate-900 dark:text-slate-100">
                            {row.priority}
                          </td>
                          <td className="py-3 px-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                            {row.module}
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-400 leading-relaxed">
                            {row.capabilities}
                          </td>
                          <td className="py-3 pl-3 pr-4 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {row.milestone}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-2">
                  {ROADMAP_PHASES.map((phase) => (
                    <div
                      key={phase.phase}
                      className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col justify-between space-y-4"
                    >
                      <div className="space-y-2">
                        <div className="text-xs font-mono text-blue-700 dark:text-blue-400 font-medium">
                          {phase.timeline}
                        </div>
                        <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
                          {phase.phase}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{phase.focus}</p>
                        <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4 pt-2">
                          {phase.deliverables.map((d, i) => (
                            <li key={i}>{d}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">Exit Gate:</span>{' '}
                        {phase.exitGate}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 7. Competitor Comparison, Pricing & SLOs */}
              <section className="space-y-4">
                <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                  07. Competitive Comparison, Pricing &amp; Production SLOs
                </h2>
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 pl-4 pr-3 font-medium">Dimension</th>
                        <th className="py-2.5 px-3 font-semibold text-blue-700 dark:text-blue-400">
                          AlphaNova Mail
                        </th>
                        <th className="py-2.5 px-3 font-medium">Microsoft Exchange / M365</th>
                        <th className="py-2.5 pl-3 pr-4 font-medium">Google Workspace</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {COMPETITOR_MATRIX.map((row) => (
                        <tr key={row.dimension}>
                          <td className="py-3 pl-4 pr-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {row.dimension}
                          </td>
                          <td className="py-3 px-3 text-slate-900 dark:text-slate-100 font-medium">
                            {row.alphanova}
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-400">
                            {row.exchange}
                          </td>
                          <td className="py-3 pl-3 pr-4 text-slate-600 dark:text-slate-400">
                            {row.workspace}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  {PRICING_TIERS.map((tier) => (
                    <div
                      key={tier.name}
                      className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 flex flex-col justify-between space-y-4"
                    >
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {tier.audience}
                        </div>
                        <h3 className="text-base font-semibold text-slate-950 dark:text-white mt-1">
                          {tier.name}
                        </h3>
                        <div className="text-2xl font-semibold font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-2">
                          {tier.priceMonthly}
                        </div>
                      </div>
                      <dl className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400">
                        <div>{tier.mailboxQuota}</div>
                        <div>{tier.compliance}</div>
                        <div className="font-mono text-slate-800 dark:text-slate-200">{tier.sla}</div>
                      </dl>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {SLO_TARGETS.map((slo) => (
                    <div
                      key={slo.metric}
                      className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 flex items-baseline justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-medium text-slate-900 dark:text-slate-100">
                          {slo.metric}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{slo.window}</div>
                      </div>
                      <div className="text-sm font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 shrink-0">
                        {slo.target}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {/* PHASE 2: COMPLETE SYSTEM ARCHITECTURE WITH LIVE MERMAID DIAGRAMS */}
          {activeTab === 'phase2' && (
            <>
              {/* Technology Decision Records */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                    Architecture Decision Records (ADRs)
                  </h2>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    Go · Postfix · Dovecot · Rspamd · Kafka · PostgreSQL 16 · S3 · OpenSearch
                  </span>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-950">
                  {TECH_DECISIONS.map((adr) => (
                    <div key={adr.topic} className="p-5 grid grid-cols-1 md:grid-cols-[240px_1fr] gap-4">
                      <div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {adr.topic}
                        </div>
                        <div className="text-sm font-semibold text-blue-700 dark:text-blue-400 mt-1">
                          {adr.selection}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Selected over: {adr.alternative}
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {adr.rationale}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Live Rendered Mermaid Diagrams */}
              <section className="space-y-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                    System Architecture Diagrams (Live Mermaid)
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Switch any diagram to Mermaid Source to inspect or copy raw definition
                  </span>
                </div>

                {ARCHITECTURE_DIAGRAMS.map((spec) => (
                  <MermaidDiagram
                    key={spec.id}
                    title={spec.title}
                    subtitle={spec.subtitle}
                    chart={spec.mermaid}
                    explanation={spec.explanation}
                    onNotify={onNotify}
                  />
                ))}
              </section>
            </>
          )}

          {/* PHASE 3: MULTI-TENANT POSTGRESQL SCHEMA */}
          {activeTab === 'phase3' && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                    Executable PostgreSQL 16 Multi-Tenant Schema &amp; RLS Migration
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Enforces hard database-level tenant boundaries via Row-Level Security while offloading raw MIME bodies and deduplicated attachments to S3.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopySql}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                >
                  {copiedSql ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      Copied SQL
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy Migration SQL
                    </>
                  )}
                </button>
              </div>

              <pre className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto">
                <code>{POSTGRES_MIGRATION_SQL}</code>
              </pre>
            </section>
          )}

          {/* PHASE 4: END-TO-END SERVER-TO-PRODUCTION DEPLOYMENT MANUAL */}
          {activeTab === 'phase4' && (
            <div className="space-y-10">
              {/* Deployment Readiness Summary & Progress Bar */}
              <section className="p-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                      End-to-End Server-to-Production Implementation Manual
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 max-w-3xl leading-relaxed">
                      Complete {DEPLOYMENT_STAGES.length}-stage ({totalStepCount} code-backed steps) operational runbook covering bare-metal/cloud server provisioning, DNS &amp; TLS, PostgreSQL 16 RLS, PgBouncer, Redis 7 &amp; S3 WORM storage, Postfix/Dovecot/Rspamd/ClamAV mail engines, OpenSearch &amp; Kafka workers, OIDC/Passkey SSO, Backend API, Vite SPA build, Nginx Edge/MTA-STS, observability, PITR backups, and live production cutover.
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <div className="text-xs font-mono font-semibold tabular-nums text-slate-950 dark:text-white">
                        {completedStages.length} / {DEPLOYMENT_STAGES.length} stages verified
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {completionPercent}% ready · {totalStepCount} steps w/ code
                      </div>
                    </div>
                    {(completedStages.length > 0 ||
                      checkedRequirements.length > 0 ||
                      checkedFromScratch.length > 0) && (
                      <button
                        type="button"
                        onClick={handleResetChecklist}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress Track */}
                <div className="h-2 w-full rounded-sm bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-blue-700 dark:bg-blue-500 transition-all duration-300"
                    style={{ width: `${completionPercent}%` }}
                  />
                </div>

                {/* Quick-Jump Stage Index */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                  {DEPLOYMENT_STAGES.map((stage) => {
                    const isDone = completedStages.includes(stage.id);
                    const isHiddenByFilter =
                      layerFilter !== 'All' && stage.layer !== layerFilter;
                    return (
                      <button
                        key={stage.id}
                        type="button"
                        onClick={() => {
                          if (isHiddenByFilter) setLayerFilter('All');
                          setTimeout(() => scrollToStage(stage.id), 40);
                        }}
                        className={`flex items-center gap-2 px-2.5 py-2 rounded border text-left transition-colors cursor-pointer ${
                          isDone
                            ? 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-[11px] font-mono font-semibold tabular-nums leading-none">
                            Stage {stage.stepNumber}
                          </div>
                          <div className="text-[11px] truncate opacity-80 mt-0.5">
                            {stage.layer}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* From-Scratch Deployment Prerequisites (Day-0 Setup Checklist) */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <ListChecks className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                      <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                        From-Scratch Deployment Prerequisites (Day-0 Checklist)
                      </h2>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Everything required from zero before running Stage 01 — domain registrar, port 25 approval, clean static IPs, fresh Ubuntu nodes, S3/WORM storage, SSH keys, repo access, IdP/secrets, and cutover planning.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <div className="text-right">
                      <div className="text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {checkedFromScratch.length} / {FROM_SCRATCH_PREREQUISITES.length} ready
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        Day-0 greenfield setup
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyFromScratchChecklist}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {copiedFromScratchMd ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          Copied Day-0 List
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy Day-0 List
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Day-0 Phase Filters */}
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-md w-fit">
                  {FROM_SCRATCH_PHASE_FILTERS.map((phase) => (
                    <button
                      key={phase}
                      type="button"
                      onClick={() => setFromScratchPhase(phase)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        fromScratchPhase === phase
                          ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      {phase}
                    </button>
                  ))}
                </div>

                {/* From-Scratch Prerequisites Table */}
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-950">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 pl-4 pr-2 font-medium w-10">Done</th>
                        <th className="py-2.5 px-3 font-medium whitespace-nowrap">ID &amp; Phase</th>
                        <th className="py-2.5 px-3 font-medium">From-Scratch Prerequisite &amp; Details</th>
                        <th className="py-2.5 px-3 font-medium whitespace-nowrap">Owner &amp; Stages</th>
                        <th className="py-2.5 pl-3 pr-4 font-medium">Day-0 Prep / Check Command</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredFromScratch.map((item) => {
                        const isChecked = checkedFromScratch.includes(item.id);
                        return (
                          <tr
                            key={item.id}
                            className={
                              isChecked
                                ? 'bg-emerald-50/40 dark:bg-emerald-950/15'
                                : 'hover:bg-slate-50/70 dark:hover:bg-slate-900/40'
                            }
                          >
                            <td className="py-3 pl-4 pr-2 align-top">
                              <button
                                type="button"
                                onClick={() => toggleFromScratchChecked(item.id)}
                                aria-label={`Mark ${item.id} ${item.title} as ${isChecked ? 'pending' : 'ready'}`}
                                className="mt-0.5 text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                              >
                                {isChecked ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <Circle className="w-4 h-4" />
                                )}
                              </button>
                            </td>
                            <td className="py-3 px-3 align-top whitespace-nowrap">
                              <div className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                                {item.id}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {item.phase}
                              </div>
                            </td>
                            <td className="py-3 px-3 align-top">
                              <div
                                className={`font-semibold ${
                                  isChecked
                                    ? 'line-through text-slate-500 dark:text-slate-400'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {item.title}
                              </div>
                              <p className="text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">
                                {item.details}
                              </p>
                            </td>
                            <td className="py-3 px-3 align-top whitespace-nowrap">
                              <div className="font-medium text-slate-800 dark:text-slate-200">
                                {item.owner}
                              </div>
                              <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {item.requiredFor}
                              </div>
                            </td>
                            <td className="py-3 pl-3 pr-4 align-top">
                              <div className="flex items-start gap-1.5">
                                <code className="flex-1 block font-mono text-[11px] text-slate-700 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-900 px-2 py-1 rounded border border-slate-200/80 dark:border-slate-800 break-all">
                                  {item.prepCommand}
                                </code>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopyBlock(
                                      `fs-${item.id}`,
                                      `${item.id} prep command`,
                                      item.prepCommand
                                    )
                                  }
                                  aria-label={`Copy Day-0 prep command for ${item.id}`}
                                  className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0 cursor-pointer"
                                >
                                  {copiedBlockKey === `fs-${item.id}` ? (
                                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Pre-Deployment Requirements List */}
              <section className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                      <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                        Pre-Deployment Requirements List
                      </h2>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Confirm all mandatory hardware, network, DNS, runtime, security, and secret prerequisites before executing Stage 01.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <div className="text-right">
                      <div className="text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {checkedRequirements.length} / {DEPLOYMENT_REQUIREMENTS.length} met
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {checkedMandatoryCount} / {mandatoryReqCount} mandatory
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyRequirementsChecklist}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {copiedReqsMd ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          Copied Checklist
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy Checklist
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Category & Priority Filters */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-md">
                    {REQUIREMENT_CATEGORY_FILTERS.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setDeployReqCategory(cat)}
                        className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          deployReqCategory === cat
                            ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-md">
                    {(['All', 'Mandatory', 'Recommended'] as const).map((prio) => (
                      <button
                        key={prio}
                        type="button"
                        onClick={() => setDeployReqPriority(prio)}
                        className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          deployReqPriority === prio
                            ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {prio}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Requirements Table */}
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto bg-white dark:bg-slate-950">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 pl-4 pr-2 font-medium w-10">Done</th>
                        <th className="py-2.5 px-3 font-medium whitespace-nowrap">ID &amp; Category</th>
                        <th className="py-2.5 px-3 font-medium">Requirement &amp; Specification</th>
                        <th className="py-2.5 px-3 font-medium whitespace-nowrap">Priority</th>
                        <th className="py-2.5 pl-3 pr-4 font-medium">Pre-Flight Verification</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredDeployRequirements.map((req) => {
                        const isChecked = checkedRequirements.includes(req.id);
                        return (
                          <tr
                            key={req.id}
                            className={
                              isChecked
                                ? 'bg-emerald-50/40 dark:bg-emerald-950/15'
                                : 'hover:bg-slate-50/70 dark:hover:bg-slate-900/40'
                            }
                          >
                            <td className="py-3 pl-4 pr-2 align-top">
                              <button
                                type="button"
                                onClick={() => toggleRequirementChecked(req.id)}
                                aria-label={`Mark ${req.id} ${req.item} as ${isChecked ? 'pending' : 'met'}`}
                                className="mt-0.5 text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 cursor-pointer"
                              >
                                {isChecked ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                                ) : (
                                  <Circle className="w-4 h-4" />
                                )}
                              </button>
                            </td>
                            <td className="py-3 px-3 align-top whitespace-nowrap">
                              <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                                {req.id}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {req.category}
                              </div>
                            </td>
                            <td className="py-3 px-3 align-top">
                              <div
                                className={`font-semibold ${
                                  isChecked
                                    ? 'line-through text-slate-500 dark:text-slate-400'
                                    : 'text-slate-900 dark:text-slate-100'
                                }`}
                              >
                                {req.item}
                              </div>
                              <p className="text-slate-600 dark:text-slate-400 leading-relaxed mt-0.5">
                                {req.specification}
                              </p>
                            </td>
                            <td className="py-3 px-3 align-top whitespace-nowrap">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${
                                  req.priority === 'Mandatory'
                                    ? 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-800/70 dark:bg-blue-950/50 dark:text-blue-300'
                                    : 'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                                }`}
                              >
                                {req.priority}
                              </span>
                            </td>
                            <td className="py-3 pl-3 pr-4 align-top">
                              <div className="flex items-start gap-1.5">
                                <code className="flex-1 block font-mono text-[11px] text-slate-700 dark:text-slate-300 bg-slate-100/80 dark:bg-slate-900 px-2 py-1 rounded border border-slate-200/80 dark:border-slate-800 break-all">
                                  {req.verificationHint}
                                </code>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopyBlock(
                                      `req-${req.id}`,
                                      `${req.id} verification command`,
                                      req.verificationHint
                                    )
                                  }
                                  aria-label={`Copy verification command for ${req.id}`}
                                  className="p-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0 cursor-pointer"
                                >
                                  {copiedBlockKey === `req-${req.id}` ? (
                                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3 h-3" />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Production Server Sizing & Port Matrix */}
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Server className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                      Production Server Sizing &amp; Network Port Matrix
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    Ubuntu 24.04 LTS · Private VPC for Data Plane
                  </span>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 pl-4 pr-3 font-medium whitespace-nowrap">Infrastructure Tier</th>
                        <th className="py-2.5 px-3 font-medium">Role &amp; Core Services</th>
                        <th className="py-2.5 px-3 font-medium whitespace-nowrap">Minimum (Pilot / 100 seats)</th>
                        <th className="py-2.5 px-3 font-medium whitespace-nowrap">HA Production (5k+ seats)</th>
                        <th className="py-2.5 pl-3 pr-4 font-medium whitespace-nowrap">Network Ports</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {PRODUCTION_SERVER_SIZING.map((row) => (
                        <tr key={row.tier}>
                          <td className="py-3 pl-4 pr-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {row.tier}
                          </td>
                          <td className="py-3 px-3 text-slate-600 dark:text-slate-400 leading-relaxed">
                            {row.role}
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                            {row.minSpec}
                          </td>
                          <td className="py-3 px-3 font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {row.haProductionSpec}
                          </td>
                          <td className="py-3 pl-3 pr-4 font-mono tabular-nums text-blue-700 dark:text-blue-400 whitespace-nowrap">
                            {row.ports}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Layer Filter & Sequential Stages */}
              <section className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-950 dark:text-white">
                      Step-by-Step Deployment Stages (01 — 10 · {totalStepCount} Code-Backed Steps)
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Every required step includes complete, production-ready example code. Execute sequentially from server hardening through live MX cutover and check off each stage after verifying.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 rounded-md">
                    {LAYER_FILTERS.map((layer) => (
                      <button
                        key={layer}
                        type="button"
                        onClick={() => setLayerFilter(layer)}
                        className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          layerFilter === layer
                            ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {layer}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-6">
                  {filteredStages.map((stage) => {
                    const isDone = completedStages.includes(stage.id);
                    const verifyKey = `${stage.id}-verify`;
                    return (
                      <article
                        key={stage.id}
                        id={stage.id}
                        className={`rounded-lg border transition-colors bg-white dark:bg-slate-950 scroll-mt-6 ${
                          isDone
                            ? 'border-emerald-300 dark:border-emerald-800/80'
                            : 'border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {/* Stage Header */}
                        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-start justify-between gap-4">
                          <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              <span className="font-semibold text-blue-700 dark:text-blue-400">
                                STAGE {stage.stepNumber}
                              </span>
                              <span>·</span>
                              <span className="text-slate-700 dark:text-slate-300">{stage.layer}</span>
                              <span>·</span>
                              <span>{stage.steps.length} steps w/ code</span>
                              <span>·</span>
                              <span>Est. {stage.estimatedTime}</span>
                            </div>
                            <h3 className="text-base font-semibold text-slate-950 dark:text-white">
                              {stage.title}
                            </h3>
                            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                              {stage.subtitle}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleStageCompletion(stage.id, stage.stepNumber)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isDone
                                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {isDone ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                Verified
                              </>
                            ) : (
                              <>
                                <Circle className="w-3.5 h-3.5 text-slate-400" />
                                Mark Complete
                              </>
                            )}
                          </button>
                        </div>

                        {/* Stage Body */}
                        <div className="p-5 space-y-6">
                          {/* Prerequisites */}
                          <div className="p-4 rounded-md border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 space-y-2">
                            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              Prerequisites
                            </div>
                            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4 leading-relaxed">
                              {stage.prerequisites.map((item, idx) => (
                                <li key={idx}>{item}</li>
                              ))}
                            </ul>
                          </div>

                          {/* Required Steps — Each Paired Directly With Example Code */}
                          <div className="space-y-5">
                            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                              Required Steps &amp; Example Code ({stage.steps.length} Steps)
                            </div>

                            <ol className="space-y-5">
                              {stage.steps.map((step) => {
                                const blockKey = `${stage.id}-step-${step.stepCode}`;
                                const isCopied = copiedBlockKey === blockKey;
                                return (
                                  <li
                                    key={blockKey}
                                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/30 p-4 space-y-3"
                                  >
                                    <div className="space-y-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <span className="inline-block px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                                          Step {step.stepCode}
                                        </span>
                                        <h4 className="text-sm font-semibold text-slate-950 dark:text-white">
                                          {step.title}
                                        </h4>
                                      </div>
                                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                        {step.description}
                                      </p>
                                    </div>

                                    <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-hidden">
                                      <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
                                        <div className="flex items-center gap-2 min-w-0">
                                          <Terminal className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                          <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                                            {step.codeLabel}
                                          </span>
                                          <span className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400 shrink-0">
                                            {step.language}
                                          </span>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleCopyBlock(
                                              blockKey,
                                              `Step ${step.stepCode} (${step.codeLabel})`,
                                              step.code
                                            )
                                          }
                                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 cursor-pointer"
                                        >
                                          {isCopied ? (
                                            <>
                                              <Check className="w-3 h-3 text-emerald-600" />
                                              Copied
                                            </>
                                          ) : (
                                            <>
                                              <Copy className="w-3 h-3" />
                                              Copy Code
                                            </>
                                          )}
                                        </button>
                                      </div>
                                      <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto">
                                        <code>{step.code}</code>
                                      </pre>
                                    </div>
                                  </li>
                                );
                              })}
                            </ol>
                          </div>

                          {/* Verification Check */}
                          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 overflow-hidden">
                            <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-emerald-200/80 dark:border-emerald-900/50">
                              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                                Stage {stage.stepNumber} Verification Gate
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyBlock(
                                    verifyKey,
                                    `Stage ${stage.stepNumber} verification command`,
                                    stage.verification.command
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-950 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-[11px] font-medium text-emerald-800 dark:text-emerald-300 whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                {copiedBlockKey === verifyKey ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    Copied
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    Copy Check
                                  </>
                                )}
                              </button>
                            </div>
                            <div className="p-4 space-y-2.5">
                              <pre className="p-3 rounded bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                                <code>{stage.verification.command}</code>
                              </pre>
                              <div className="text-xs text-emerald-900 dark:text-emerald-300 leading-relaxed">
                                <span className="font-semibold">Expected Output:</span>{' '}
                                {stage.verification.expectedOutput}
                              </div>
                            </div>
                          </div>

                          {/* Production Notes */}
                          <div className="pt-1 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                            <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Production Hardening Notes
                            </div>
                            <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4 leading-relaxed">
                              {stage.productionNotes.map((note, idx) => (
                                <li key={idx}>{note}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* PHASE 5: GITHUB README, INSTALLATION GUIDE, NATIVE APPS GUIDE & USER MANUAL */}
          {activeTab === 'phase5' && (
            <div className="space-y-10">
              {/* Top Banner */}
              <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1 max-w-3xl">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-blue-700 text-white text-[11px] font-bold">
                    GitHub Repository README.md + Installation &amp; Operations Guides
                  </div>
                  <h2 className="text-base font-bold text-slate-950 dark:text-white">
                    Complete Installation Guide, Windows &amp; Android Native Client Manuals, Multi-Model AI Setup &amp; GitHub README
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Includes local &amp; container installation steps, Windows Native (Outlook Express Edition) &amp; Android Native (Material 3) packaging guides, Multi-Model AI Engine API configuration (Gemini, Claude, ChatGPT, Llama, Ollama), and the repository <span className="font-mono font-semibold">/README.md</span>.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyBlock('github-readme-full', 'GitHub README.md', GITHUB_README_MARKDOWN)
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
                  >
                    {copiedBlockKey === 'github-readme-full' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Copied README.md</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy README.md</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadGithubReadme}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download README.md</span>
                  </button>
                </div>
              </section>

              {/* Structured Installation, Native Apps, AI Gateway & User Guides */}
              <section className="space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Installation Guides &amp; End-User / Administrator Manuals
                </h3>

                <div className="grid grid-cols-1 gap-5">
                  {INSTALLATION_AND_OPERATIONS_GUIDES.map((guide) => (
                    <article
                      key={guide.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="inline-flex items-center px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 text-[10px] font-mono font-bold uppercase">
                            {guide.category}
                          </span>
                          <h4 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white mt-1">
                            {guide.title}
                          </h4>
                          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                            {guide.subtitle}
                          </p>
                        </div>
                      </div>

                      <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                        {guide.steps.map((st, idx) => (
                          <li key={idx}>{st}</li>
                        ))}
                      </ol>

                      {guide.code && (
                        <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
                          <div className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 flex items-center justify-between text-xs">
                            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                              {guide.codeLabel || 'Commands & Configuration'}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyBlock(guide.id, guide.title, guide.code || '')
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              {copiedBlockKey === guide.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                          <pre className="p-3.5 bg-slate-950 text-slate-100 font-mono text-xs overflow-x-auto leading-relaxed">
                            <code>{guide.code}</code>
                          </pre>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </section>

              {/* Full GitHub Repository README.md Preview & Source */}
              <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                <div className="px-4 py-3 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    <span className="text-xs font-bold font-mono text-slate-950 dark:text-white">
                      /README.md (GitHub Repository Root Markdown)
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyBlock('github-readme-raw', 'README.md', GITHUB_README_MARKDOWN)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      {copiedBlockKey === 'github-readme-raw' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Markdown</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadGithubReadme}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-700 hover:bg-blue-800 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download README.md</span>
                    </button>
                  </div>
                </div>
                <pre className="p-4 bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed overflow-x-auto max-h-[640px]">
                  <code>{GITHUB_README_MARKDOWN}</code>
                </pre>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
