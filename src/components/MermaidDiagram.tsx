import { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';
import { Check, Code2, Copy, Eye } from 'lucide-react';

interface MermaidDiagramProps {
  title: string;
  subtitle: string;
  chart: string;
  explanation: string[];
  onNotify?: (msg: string) => void;
}

let lastTheme: string | null = null;

function initMermaid(isDark: boolean) {
  const themeKey = isDark ? 'dark' : 'default';
  if (lastTheme === themeKey) return;
  lastTheme = themeKey;

  mermaid.initialize({
    startOnLoad: false,
    suppressErrorRendering: true,
    securityLevel: 'strict',
    theme: 'base',
    fontFamily: "'Public Sans', -apple-system, BlinkMacSystemFont, sans-serif",
    themeVariables: isDark
      ? {
          darkMode: true,
          background: '#020617',
          primaryColor: '#1e293b',
          primaryTextColor: '#f1f5f9',
          primaryBorderColor: '#334155',
          secondaryColor: '#0f172a',
          secondaryTextColor: '#cbd5e1',
          secondaryBorderColor: '#334155',
          tertiaryColor: '#172554',
          tertiaryTextColor: '#dbeafe',
          tertiaryBorderColor: '#1d4ed8',
          lineColor: '#64748b',
          textColor: '#e2e8f0',
          actorBkg: '#1e293b',
          actorBorder: '#475569',
          actorTextColor: '#f8fafc',
          actorLineColor: '#475569',
          signalColor: '#cbd5e1',
          signalTextColor: '#f1f5f9',
          labelBoxBkgColor: '#0f172a',
          labelBoxBorderColor: '#334155',
          labelTextColor: '#e2e8f0',
          noteBkgColor: '#172554',
          noteBorderColor: '#1d4ed8',
          noteTextColor: '#dbeafe',
          clusterBkg: '#0f172a',
          clusterBorder: '#334155',
        }
      : {
          darkMode: false,
          background: '#ffffff',
          primaryColor: '#f8fafc',
          primaryTextColor: '#0f172a',
          primaryBorderColor: '#cbd5e1',
          secondaryColor: '#eff6ff',
          secondaryTextColor: '#1e3a8a',
          secondaryBorderColor: '#93c5fd',
          tertiaryColor: '#f1f5f9',
          tertiaryTextColor: '#334155',
          tertiaryBorderColor: '#cbd5e1',
          lineColor: '#475569',
          textColor: '#0f172a',
          actorBkg: '#f8fafc',
          actorBorder: '#94a3b8',
          actorTextColor: '#0f172a',
          actorLineColor: '#94a3b8',
          signalColor: '#334155',
          signalTextColor: '#0f172a',
          labelBoxBkgColor: '#ffffff',
          labelBoxBorderColor: '#cbd5e1',
          labelTextColor: '#0f172a',
          noteBkgColor: '#eff6ff',
          noteBorderColor: '#93c5fd',
          noteTextColor: '#1e3a8a',
          clusterBkg: '#f8fafc',
          clusterBorder: '#cbd5e1',
        },
    flowchart: {
      htmlLabels: false,
      curve: 'basis',
      nodeSpacing: 36,
      rankSpacing: 44,
    },
    sequence: {
      diagramMarginX: 24,
      diagramMarginY: 16,
      actorMargin: 48,
      boxMargin: 10,
      messageMargin: 32,
      mirrorActors: false,
      useMaxWidth: true,
    },
  });
}

export function MermaidDiagram({
  title,
  subtitle,
  chart,
  explanation,
  onNotify,
}: MermaidDiagramProps) {
  const reactId = useId().replace(/:/g, '');
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'diagram' | 'source'>('diagram');
  const [copied, setCopied] = useState(false);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function renderChart() {
      try {
        initMermaid(isDark);
        await mermaid.parse(chart);
        const renderId = `mmd-${reactId}-${isDark ? 'd' : 'l'}-${Date.now()}`;
        const { svg } = await mermaid.render(renderId, chart);
        if (!cancelled) {
          setSvgMarkup(svg);
          setRenderError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setRenderError(err instanceof Error ? err.message : 'Diagram render failed');
        }
      }
    }
    renderChart();
    return () => {
      cancelled = true;
    };
  }, [chart, isDark, reactId]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(chart).catch(() => {});
    setCopied(true);
    onNotify?.(`Copied Mermaid source for "${title}".`);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <article className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50">
        <div>
          <h3 className="text-sm font-semibold text-slate-950 dark:text-white">{title}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('diagram')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'diagram'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Diagram
            </button>
            <button
              type="button"
              onClick={() => setViewMode('source')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                viewMode === 'source'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              Mermaid Source
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy
              </>
            )}
          </button>
        </div>
      </div>

      <div className="p-5 bg-white dark:bg-slate-950">
        {viewMode === 'diagram' ? (
          renderError ? (
            <div className="p-4 rounded border border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 space-y-2">
              <div className="font-semibold">Mermaid preview fallback</div>
              <pre className="font-mono text-[11px] overflow-x-auto">{chart}</pre>
            </div>
          ) : svgMarkup ? (
            <div
              className="w-full overflow-x-auto flex justify-center py-2 [&_svg]:max-w-full [&_svg]:h-auto"
              dangerouslySetInnerHTML={{ __html: svgMarkup }}
            />
          ) : (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              Rendering Mermaid diagram...
            </div>
          )
        ) : (
          <pre className="p-4 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto">
            <code>{chart}</code>
          </pre>
        )}
      </div>

      {explanation.length > 0 && (
        <div className="px-5 py-4 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/40 dark:bg-slate-900/30">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Component &amp; Data Flow Notes
          </div>
          <ul className="space-y-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 list-disc pl-4">
            {explanation.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}
