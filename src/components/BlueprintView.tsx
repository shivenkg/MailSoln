import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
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
import { MermaidDiagram } from './MermaidDiagram';

interface BlueprintViewProps {
  onNotify: (message: string) => void;
}

type BlueprintTab = 'phase1' | 'phase2' | 'phase3';

export function BlueprintView({ onNotify }: BlueprintViewProps) {
  const [activeTab, setActiveTab] = useState<BlueprintTab>('phase1');
  const [reqFilter, setReqFilter] = useState<'All' | 'Functional' | 'Non-Functional'>('All');
  const [copiedSql, setCopiedSql] = useState(false);

  const filteredReqs =
    reqFilter === 'All'
      ? REQUIREMENTS_MATRIX
      : REQUIREMENTS_MATRIX.filter((r) => r.category === reqFilter);

  const handleCopySql = () => {
    navigator.clipboard?.writeText(POSTGRES_MIGRATION_SQL).catch(() => {});
    setCopiedSql(true);
    onNotify('Copied PostgreSQL 16 multi-tenant migration SQL to clipboard.');
    setTimeout(() => setCopiedSql(false), 1800);
  };

  const handleExportMarkdown = () => {
    const md = buildFullMarkdownExport();
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Meridian-Mail-PRD-and-Architecture.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Exported Meridian-Mail-PRD-and-Architecture.md with Mermaid diagrams.');
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-white dark:bg-slate-950">
      {/* Phase Selector Header */}
      <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-6 pt-5 shrink-0">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
            <div>
              <h1 className="text-lg font-semibold text-slate-950 dark:text-white">
                Meridian Mail — Master PRD &amp; System Architecture
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Phase 1 Product Discovery, Phase 2 Live Mermaid Architecture Diagrams, and Phase 3 PostgreSQL RLS Schema
              </p>
            </div>

            <button
              type="button"
              onClick={handleExportMarkdown}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Markdown
            </button>
          </div>

          <nav className="flex items-center gap-6 text-sm overflow-x-auto" aria-label="Blueprint phases">
            {(
              [
                { id: 'phase1', label: '01. Product Requirements (PRD)' },
                { id: 'phase2', label: '02. System Architecture & Mermaid Diagrams' },
                { id: 'phase3', label: '03. PostgreSQL Schema & RLS' },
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
                    Meridian Mail is a cloud-neutral, multi-tenant enterprise email and collaboration
                    platform built as a primary business email infrastructure alternative to Microsoft
                    Exchange Online and Google Workspace. By pairing battle-tested open-standard mail
                    engines (Postfix, Dovecot, Rspamd) with a purpose-built Go multi-tenant control
                    plane, Meridian delivers sovereign data residency, predictable seat economics,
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
                          Meridian Mail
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
                            {row.meridian}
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
        </div>
      </div>
    </div>
  );
}
