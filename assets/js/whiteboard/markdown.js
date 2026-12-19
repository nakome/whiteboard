import { createMarkdownRenderer } from './shortcodes.js';

function protectHtml(src) {
  const blocks = [];
  const protectedText = String(src || '').replace(/<\/?[a-zA-Z][^>]*>/g, (tag) => {
    const index = blocks.length;
    blocks.push(tag);
    return `\u0000H${index}\u0000`;
  });
  return { protectedText, blocks };
}

function restoreHtml(text, blocks) {
  return String(text || '').replace(/\u0000H(\d+)\u0000/g, (_, index) => blocks[Number(index)] || '');
}

function applyInline(text) {
  return String(text || '')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img alt="$1" src="$2">')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}

function applyBlock(text) {
  return String(text || '')
    .split(/\n{2,}/)
    .map((block) => {
      const trimmed = block.trim();
      if (!trimmed) return '';
      if (/^\u0000H\d+\u0000$/.test(trimmed) || /\u0000H\d+\u0000/.test(trimmed)) {
        return applyInline(trimmed);
      }
      if (/^### /.test(trimmed)) return `<h3>${applyInline(trimmed.slice(4))}</h3>`;
      if (/^## /.test(trimmed)) return `<h2>${applyInline(trimmed.slice(3))}</h2>`;
      if (/^# /.test(trimmed)) return `<h1>${applyInline(trimmed.slice(2))}</h1>`;
      if (/^- /.test(trimmed)) {
        const items = trimmed.split('\n').filter((line) => line.trim().startsWith('- '));
        return `<ul>${items.map((line) => `<li>${applyInline(line.trim().slice(2))}</li>`).join('')}</ul>`;
      }
      return `<p>${applyInline(trimmed.replace(/\n/g, '<br>'))}</p>`;
    })
    .filter(Boolean)
    .join('\n');
}

const marked = {
  parse(src) {
    const { protectedText, blocks } = protectHtml(src);
    return restoreHtml(applyBlock(protectedText), blocks);
  },
  parseInline(src) {
    const { protectedText, blocks } = protectHtml(src);
    return restoreHtml(applyInline(protectedText), blocks);
  },
};

/**
 * Convierte markdown + shortcodes a HTML sin escapar custom elements.
 * @returns {(txt: string) => string}
 */
export function createMarkdownToHtml() {
  const render = createMarkdownRenderer(marked);
  return (txt) => render(txt);
}
