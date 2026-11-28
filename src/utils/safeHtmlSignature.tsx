import React from 'react';

const ALLOWED_TAGS = new Set([
  'strong',
  'b',
  'em',
  'i',
  'u',
  'br',
  'p',
  'div',
  'span',
  'hr',
  'ul',
  'ol',
  'li',
  'small',
  'a',
]);

const SAFE_COLOR_REGEX = /^(#[0-9a-fA-F]{3,6}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|[a-zA-Z]{3,20})$/;
const SAFE_SIZE_REGEX = /^\d{1,2}(px|rem|em|%)$/;
const SAFE_WEIGHT_REGEX = /^(normal|bold|400|500|600|700)$/;
const SAFE_BORDER_REGEX = /^1px\s+solid\s+(#[0-9a-fA-F]{3,6}|[a-zA-Z]{3,20})$/;
const SAFE_SPACE_REGEX = /^\d{1,2}px(\s+\d{1,2}px){0,3}$/;

function sanitizeHref(rawHref: string | null): string | null {
  if (!rawHref) return null;
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed, 'https://alphanova-mail.invalid');
    if (
      parsed.protocol === 'https:' ||
      parsed.protocol === 'http:' ||
      parsed.protocol === 'mailto:'
    ) {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

function parseSafeInlineStyle(rawStyle: string | null): React.CSSProperties | undefined {
  if (!rawStyle) return undefined;
  const result: React.CSSProperties = {};
  let hasStyle = false;

  for (const part of rawStyle.split(';')) {
    const colonIdx = part.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = part.slice(0, colonIdx).trim().toLowerCase();
    const val = part.slice(colonIdx + 1).trim();
    if (!val || /url\s*\(|expression\s*\(|javascript:/i.test(val)) continue;

    if (prop === 'color' && SAFE_COLOR_REGEX.test(val)) {
      result.color = val;
      hasStyle = true;
    } else if (prop === 'font-size' && SAFE_SIZE_REGEX.test(val)) {
      result.fontSize = val;
      hasStyle = true;
    } else if (prop === 'font-weight' && SAFE_WEIGHT_REGEX.test(val)) {
      result.fontWeight = val as React.CSSProperties['fontWeight'];
      hasStyle = true;
    } else if (prop === 'font-style' && (val === 'italic' || val === 'normal')) {
      result.fontStyle = val;
      hasStyle = true;
    } else if (prop === 'border-top' && SAFE_BORDER_REGEX.test(val)) {
      result.borderTop = val;
      hasStyle = true;
    } else if (prop === 'margin-top' && SAFE_SPACE_REGEX.test(val)) {
      result.marginTop = val;
      hasStyle = true;
    } else if (prop === 'margin-bottom' && SAFE_SPACE_REGEX.test(val)) {
      result.marginBottom = val;
      hasStyle = true;
    } else if (prop === 'padding-top' && SAFE_SPACE_REGEX.test(val)) {
      result.paddingTop = val;
      hasStyle = true;
    }
  }

  return hasStyle ? result : undefined;
}

function renderDomNode(node: ChildNode, key: string): React.ReactNode {
  if (node.nodeType === Node.TEXT_NODE) {
    return node.textContent;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return null;
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  // Explicitly drop dangerous elements and their entire subtrees
  if (
    tag === 'script' ||
    tag === 'style' ||
    tag === 'iframe' ||
    tag === 'object' ||
    tag === 'embed' ||
    tag === 'svg' ||
    tag === 'form' ||
    tag === 'input' ||
    tag === 'button' ||
    tag === 'img'
  ) {
    return null;
  }

  const children = Array.from(el.childNodes).map((child, i) =>
    renderDomNode(child, `${key}-${i}`)
  );

  if (!ALLOWED_TAGS.has(tag)) {
    return <React.Fragment key={key}>{children}</React.Fragment>;
  }

  const style = parseSafeInlineStyle(el.getAttribute('style'));

  if (tag === 'br') {
    return <br key={key} />;
  }

  if (tag === 'hr') {
    return (
      <hr
        key={key}
        style={style}
        className="my-2 border-t border-slate-200 dark:border-slate-700"
      />
    );
  }

  if (tag === 'a') {
    const safeHref = sanitizeHref(el.getAttribute('href'));
    if (!safeHref) {
      return (
        <span key={key} style={style}>
          {children}
        </span>
      );
    }
    const isMailto = safeHref.toLowerCase().startsWith('mailto:');
    return (
      <a
        key={key}
        href={safeHref}
        target={isMailto ? undefined : '_blank'}
        rel={isMailto ? undefined : 'noopener noreferrer'}
        style={style}
        className="text-blue-700 dark:text-blue-400 underline underline-offset-2 hover:text-blue-800 dark:hover:text-blue-300"
      >
        {children}
      </a>
    );
  }

  if (tag === 'ul') {
    return (
      <ul key={key} style={style} className="list-disc pl-4 space-y-0.5 my-1">
        {children}
      </ul>
    );
  }

  if (tag === 'ol') {
    return (
      <ol key={key} style={style} className="list-decimal pl-4 space-y-0.5 my-1">
        {children}
      </ol>
    );
  }

  if (tag === 'small') {
    return (
      <small key={key} style={style} className="text-[11px] text-slate-500 dark:text-slate-400">
        {children}
      </small>
    );
  }

  return React.createElement(tag, { key, style }, children);
}

export function htmlToPlainText(html: string): string {
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]+>/g, '').trim();
  }
  const normalized = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr)>/gi, '\n')
    .replace(/<hr\s*\/?>/gi, '\n---\n');
  const doc = new DOMParser().parseFromString(normalized, 'text/html');
  doc.querySelectorAll('script, style, iframe, object, embed, svg').forEach((n) => n.remove());
  return (doc.body.textContent ?? '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

interface SafeHtmlSignatureProps {
  html: string;
  className?: string;
}

export function SafeHtmlSignature({ html, className = '' }: SafeHtmlSignatureProps) {
  if (!html.trim()) return null;

  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return <div className={className}>{htmlToPlainText(html)}</div>;
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  const nodes = Array.from(doc.body.childNodes).map((node, i) =>
    renderDomNode(node, `sig-${i}`)
  );

  return (
    <div className={`text-xs leading-relaxed text-slate-700 dark:text-slate-300 ${className}`}>
      {nodes}
    </div>
  );
}
