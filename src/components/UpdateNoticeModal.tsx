import React, { useMemo } from 'react';
import { Download, ExternalLink, Sparkles, X } from 'lucide-react';
import { openExternalLink, type AppUpdateInfo } from '../services/tauriBridge';
import { useI18n } from '../i18n';

const BLOG_DOWNLOAD_URL = 'https://blog.naver.com/josephk1010/224538462819';

interface UpdateNoticeModalProps {
  info: AppUpdateInfo;
  onClose: () => void;
}

/**
 * Strip dangerous tags, inline event handlers, and javascript: URLs while preserving
 * safe formatting HTML tags allowed in GitHub release notes.
 */
function sanitizeHtml(raw: string): string {
  return raw
    .replace(/<(script|style|iframe|object|embed|form|input|button)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<(script|style|iframe|object|embed|meta|link|base)[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1=$2#$2');
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Convert GitHub Markdown (with embedded HTML tags supported) into sanitized HTML.
 */
function renderMarkdownAndHtml(src: string): string {
  if (!src) return '';

  const normalized = src.replace(/\r\n/g, '\n');

  // Protect fenced code blocks first
  const codeBlocks: string[] = [];
  let text = normalized.replace(/```([\w-]*)\n([\s\S]*?)```/g, (_m, lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(
      `<pre class="update-md-pre"><code data-lang="${escapeHtml(lang)}">${escapeHtml(code.replace(/\n$/, ''))}</code></pre>`
    );
    return `@@CODE_BLOCK_${idx}@@`;
  });

  // Protect inline code spans
  const inlineCodes: string[] = [];
  text = text.replace(/`([^`\n]+)`/g, (_m, code) => {
    const idx = inlineCodes.length;
    inlineCodes.push(`<code class="update-md-code">${escapeHtml(code)}</code>`);
    return `@@INLINE_CODE_${idx}@@`;
  });

  const renderInline = (line: string): string => {
    let out = line;
    // Images ![alt](url)
    out = out.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, '<img src="$2" alt="$1" class="update-md-img" />');
    // Links [label](url)
    out = out.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" class="update-md-link" target="_blank" rel="noopener noreferrer">$1</a>'
    );
    // Bold + italic
    out = out.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    out = out.replace(/(?<!\w)\*([^*\n]+)\*(?!\w)/g, '<em>$1</em>');
    out = out.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    return out;
  };

  const lines = text.split('\n');
  const htmlParts: string[] = [];
  let inUl = false;
  let inOl = false;
  let inTable = false;
  let tableHeaderDone = false;

  const closeLists = () => {
    if (inUl) {
      htmlParts.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      htmlParts.push('</ol>');
      inOl = false;
    }
  };
  const closeTable = () => {
    if (inTable) {
      htmlParts.push('</tbody></table></div>');
      inTable = false;
      tableHeaderDone = false;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      closeLists();
      closeTable();
      continue;
    }

    // Code block placeholder
    if (/^@@CODE_BLOCK_\d+@@$/.test(trimmed)) {
      closeLists();
      closeTable();
      htmlParts.push(trimmed);
      continue;
    }

    // Horizontal rule
    if (/^([-*_]){3,}$/.test(trimmed)) {
      closeLists();
      closeTable();
      htmlParts.push('<hr class="update-md-hr" />');
      continue;
    }

    // Headings (# .. ######)
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      closeLists();
      closeTable();
      const level = headingMatch[1].length;
      htmlParts.push(`<h${level} class="update-md-h${level}">${renderInline(headingMatch[2])}</h${level}>`);
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      closeLists();
      closeTable();
      htmlParts.push(
        `<blockquote class="update-md-quote">${renderInline(trimmed.replace(/^>\s?/, ''))}</blockquote>`
      );
      continue;
    }

    // Markdown table row
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      closeLists();
      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      const isSeparator = cells.every((c) => /^:?-{2,}:?$/.test(c));
      if (isSeparator) continue;

      if (!inTable) {
        inTable = true;
        tableHeaderDone = false;
        htmlParts.push('<div class="update-md-table-wrap"><table class="update-md-table"><thead><tr>');
        for (const c of cells) htmlParts.push(`<th>${renderInline(c)}</th>`);
        htmlParts.push('</tr></thead><tbody>');
        tableHeaderDone = true;
      } else if (tableHeaderDone) {
        htmlParts.push('<tr>');
        for (const c of cells) htmlParts.push(`<td>${renderInline(c)}</td>`);
        htmlParts.push('</tr>');
      }
      continue;
    } else {
      closeTable();
    }

    // Unordered list
    const ulMatch = trimmed.match(/^[-*+]\s+(.+)$/);
    if (ulMatch) {
      if (inOl) {
        htmlParts.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        inUl = true;
        htmlParts.push('<ul class="update-md-list">');
      }
      htmlParts.push(`<li>${renderInline(ulMatch[1])}</li>`);
      continue;
    }

    // Ordered list
    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (inUl) {
        htmlParts.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        inOl = true;
        htmlParts.push('<ol class="update-md-list">');
      }
      htmlParts.push(`<li>${renderInline(olMatch[1])}</li>`);
      continue;
    }

    closeLists();

    // Raw HTML block lines (e.g. <div>, <p>, <h3>, <ul>, <li>, <br>, <b>, etc.)
    if (/^<\/?(div|p|h[1-6]|ul|ol|li|table|thead|tbody|tr|th|td|blockquote|br|hr|details|summary|section|article)\b/i.test(trimmed)) {
      htmlParts.push(renderInline(trimmed));
      continue;
    }

    htmlParts.push(`<p class="update-md-p">${renderInline(trimmed)}</p>`);
  }

  closeLists();
  closeTable();

  let html = htmlParts.join('\n');
  inlineCodes.forEach((span, idx) => {
    html = html.replaceAll(`@@INLINE_CODE_${idx}@@`, span);
  });
  codeBlocks.forEach((block, idx) => {
    html = html.replaceAll(`@@CODE_BLOCK_${idx}@@`, block);
  });

  return sanitizeHtml(html);
}

export const UpdateNoticeModal: React.FC<UpdateNoticeModalProps> = ({ info, onClose }) => {
  const { tr } = useI18n();
  const renderedHtml = useMemo(() => renderMarkdownAndHtml(info.body), [info.body]);

  const handleContentClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const anchor = (e.target as HTMLElement).closest('a');
    if (anchor && anchor.href && /^https?:\/\//i.test(anchor.href)) {
      e.preventDefault();
      void openExternalLink(anchor.href);
    }
  };

  return (
    <div className="modal-backdrop" style={{ zIndex: 1400 }} onMouseDown={onClose}>
      <div
        className="modal-card"
        style={{ width: 680, maxWidth: '94vw', maxHeight: '86vh', display: 'flex', flexDirection: 'column' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={17} color="var(--accent)" />
            <span>{tr('새 업데이트가 있습니다', 'New Update Available')}</span>
          </span>
          <button type="button" className="btn btn-icon btn-sm" onClick={onClose} title={tr('닫기', 'Close')}>
            <X size={15} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto', flex: 1 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              padding: '12px 14px',
              borderRadius: 10,
              background: 'var(--accent-soft)',
              border: '1px solid var(--accent-border)',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)' }}>
              {info.releaseName || `ArtMaru v${info.latestVersion}`}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, fontFamily: 'var(--font-mono)' }}>
              <span style={{ color: 'var(--text-muted)' }}>v{info.currentVersion}</span>
              <span style={{ color: 'var(--text-secondary)' }}>→</span>
              <span
                style={{
                  padding: '2px 8px',
                  borderRadius: 99,
                  background: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                  fontWeight: 700,
                }}
              >
                v{info.latestVersion}
              </span>
            </div>
          </div>

          <div
            className="update-md-body"
            onClick={handleContentClick}
            dangerouslySetInnerHTML={{
              __html:
                renderedHtml ||
                `<p class="update-md-p">${tr('업데이트 세부 내용이 없습니다.', 'No release notes provided.')}</p>`,
            }}
          />
        </div>

        <div
          className="modal-footer"
          style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 }}
        >
          <button type="button" className="btn" onClick={onClose}>
            {tr('나중에', 'Later')}
          </button>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="btn"
              onClick={() => void openExternalLink(BLOG_DOWNLOAD_URL)}
            >
              <ExternalLink size={14} />
              <span>개발자 블로그에서 다운로드 하기</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void openExternalLink(info.releaseUrl)}
            >
              <Download size={14} />
              <span>GitHub 저장소에서 다운로드 하기</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
