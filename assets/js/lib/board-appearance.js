/**
 * Apariencia por pizarra: fondo, CSS propio y etiqueta de guardado.
 */

const BG_TYPES = ['dots', 'grid', 'lines', 'color', 'image'];
const CSS_MAX = 20000;
export const APPEAR_IMAGE_PAGE = 12;

/**
 * @param {{type?: string, name?: string}} entry
 * @returns {boolean}
 */
export function isAppearImageFile(entry) {
  if (!entry || entry.type === 'folder') return false;
  if (String(entry.type).startsWith('image/')) return true;
  return /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(entry.name || '');
}

/**
 * Separa carpetas e imágenes y filtra por nombre en O(n).
 * @param {unknown} entries
 * @param {unknown} query
 * @returns {{folders: object[], images: object[]}}
 */
export function partitionAppearFiles(entries, query = '') {
  const q = String(query || '').trim().toLowerCase();
  const folders = [];
  const images = [];
  const list = Array.isArray(entries) ? entries : [];
  for (let i = 0; i < list.length; i += 1) {
    const entry = list[i];
    if (!entry || typeof entry !== 'object') continue;
    if (q && !String(entry.name || '').toLowerCase().includes(q)) continue;
    if (entry.type === 'folder') folders.push(entry);
    else if (isAppearImageFile(entry)) images.push(entry);
  }
  return { folders, images };
}

/**
 * Recorta la lista visible y dice cuántas quedan.
 * @param {unknown[]} items
 * @param {number} limit
 * @returns {{items: unknown[], hidden: number, total: number}}
 */
export function sliceAppearItems(items, limit) {
  const list = Array.isArray(items) ? items : [];
  const size = Math.max(0, Number(limit) || 0);
  return {
    items: list.slice(0, size),
    hidden: Math.max(0, list.length - size),
    total: list.length,
  };
}

/**
 * @typedef {'dots'|'grid'|'lines'|'color'|'image'} BoardBgType
 * @typedef {{type: BoardBgType, color: string, image: string, opacity: number}} BoardBackground
 * @typedef {{background: BoardBackground, customCss: string}} BoardSettings
 */

/**
 * @returns {BoardSettings}
 */
export function defaultBoardSettings() {
  return {
    background: {
      type: 'dots',
      color: '',
      image: '',
      opacity: 1,
    },
    customCss: '',
  };
}

/**
 * Color CSS seguro: hex o rgb/rgba.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCssColor(value) {
  const color = String(value || '').trim();
  if (!color) return '';
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(color)) return color;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(color)) {
    return color;
  }
  return '';
}

/**
 * Quita rupturas de estilo y reglas peligrosas del CSS del usuario.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeCustomCss(value) {
  let css = String(value || '').slice(0, CSS_MAX);
  css = css.replace(/<\/style/gi, '');
  css = css.replace(/[<>]/g, '');
  css = css.replace(/@import\b[^;]*;?/gi, '');
  css = css.replace(/expression\s*\(/gi, '');
  css = css.replace(/javascript\s*:/gi, '');
  css = css.replace(/-moz-binding/gi, '');
  css = css.replace(/behavior\s*:/gi, '');
  return css.trim();
}

/**
 * URL http(s) o ruta relativa de archivo.
 * @param {unknown} value
 * @returns {string}
 */
export function sanitizeBgImage(value) {
  const image = String(value || '').trim();
  if (!image) return '';
  if (/^https?:\/\//i.test(image)) {
    if (/javascript:/i.test(image)) return '';
    return image.slice(0, 2000);
  }
  return image.replace(/\\/g, '/').replace(/\.\./g, '').replace(/^\/+/, '').slice(0, 400);
}

/**
 * @param {unknown} raw
 * @returns {BoardSettings}
 */
export function normalizeBoardSettings(raw) {
  const base = defaultBoardSettings();
  const data = raw && typeof raw === 'object' ? raw : {};
  const bg = data.background && typeof data.background === 'object' ? data.background : {};
  const type = /** @type {BoardBgType} */ (String(bg.type || 'dots'));
  base.background.type = BG_TYPES.includes(type) ? type : 'dots';
  base.background.color = sanitizeCssColor(bg.color);
  base.background.image = sanitizeBgImage(bg.image);
  const opacity = Number(bg.opacity);
  base.background.opacity = Number.isFinite(opacity) ? Math.min(1, Math.max(0, opacity)) : 1;
  base.customCss = sanitizeCustomCss(data.customCss);
  return base;
}

/**
 * @param {string} url
 * @returns {string}
 */
export function escapeCssUrl(url) {
  return String(url || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\n\r]/g, '');
}

/**
 * @param {string} image
 * @param {{fileUrl?: string, shareToken?: string}} [options]
 * @returns {string}
 */
export function resolveBackgroundImage(image, options = {}) {
  const src = sanitizeBgImage(image);
  if (!src) return '';
  if (/^https?:\/\//i.test(src)) return src;
  if (options.shareToken) {
    return `index.php?r=sharefile&token=${encodeURIComponent(options.shareToken)}&path=${encodeURIComponent(src)}`;
  }
  if (options.fileUrl) {
    const joiner = options.fileUrl.includes('?') ? '&' : '?';
    return `${options.fileUrl}${joiner}path=${encodeURIComponent(src)}`;
  }
  return src;
}

/**
 * Estilos inline del fondo según el tipo.
 * @param {unknown} settings
 * @param {{fileUrl?: string, shareToken?: string}} [options]
 * @returns {{backgroundColor: string, backgroundImage: string, backgroundSize: string, backgroundPosition: string, backgroundRepeat: string}}
 */
export function appearanceBackgroundStyle(settings, options = {}) {
  const { background } = normalizeBoardSettings(settings);
  const color = background.color || 'var(--bg-color)';
  const pattern = 'color-mix(in srgb, var(--text-color) 28%, transparent)';
  const empty = {
    backgroundColor: color,
    backgroundImage: 'none',
    backgroundSize: '',
    backgroundPosition: '',
    backgroundRepeat: '',
  };

  switch (background.type) {
    case 'color':
      return empty;
    case 'grid':
      return {
        backgroundColor: color,
        backgroundImage: `linear-gradient(${pattern} 1px, transparent 1px), linear-gradient(90deg, ${pattern} 1px, transparent 1px)`,
        backgroundSize: '24px 24px',
        backgroundPosition: '0 0',
        backgroundRepeat: 'repeat',
      };
    case 'lines':
      return {
        backgroundColor: color,
        backgroundImage: `linear-gradient(${pattern} 1px, transparent 1px)`,
        backgroundSize: '100% 28px',
        backgroundPosition: '0 0',
        backgroundRepeat: 'repeat',
      };
    case 'image': {
      const imageUrl = resolveBackgroundImage(background.image, options);
      if (!imageUrl) return empty;
      const fade = Math.round((1 - background.opacity) * 100);
      const overlay = `linear-gradient(color-mix(in srgb, ${color} ${fade}%, transparent), color-mix(in srgb, ${color} ${fade}%, transparent))`;
      return {
        backgroundColor: color,
        backgroundImage: `${overlay}, url("${escapeCssUrl(imageUrl)}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      };
    }
    case 'dots':
      return {
        backgroundColor: color,
        backgroundImage: `radial-gradient(circle at 0.04rem 0.04rem, ${pattern} 0.04rem, transparent 0)`,
        backgroundSize: '20px 20px',
        backgroundPosition: '0 0',
        backgroundRepeat: 'repeat',
      };
    default: {
      const _never = background.type;
      void _never;
      return empty;
    }
  }
}

/**
 * @param {string} css
 */
export function applyCustomCss(css) {
  const safe = sanitizeCustomCss(css);
  let tag = document.getElementById('wb-board-custom-css');
  if (!safe) {
    tag?.remove();
    return;
  }
  if (!tag) {
    tag = document.createElement('style');
    tag.id = 'wb-board-custom-css';
    document.head.appendChild(tag);
  }
  tag.textContent = safe;
}

/**
 * @param {HTMLElement} el
 * @param {ReturnType<typeof appearanceBackgroundStyle>} style
 * @param {string} [attachment]
 */
function paintBackground(el, style, attachment = 'fixed') {
  el.style.background = 'none';
  el.style.backgroundColor = style.backgroundColor;
  el.style.backgroundImage = style.backgroundImage;
  el.style.backgroundSize = style.backgroundSize || 'auto';
  el.style.backgroundPosition = style.backgroundPosition || '0 0';
  el.style.backgroundRepeat = style.backgroundRepeat || 'repeat';
  el.style.backgroundAttachment = attachment;
}

/**
 * Capa fija a pantalla completa para que el fondo no deje recortes.
 * @returns {HTMLElement}
 */
function ensureBackgroundLayer() {
  let layer = document.getElementById('wb-board-bg');
  if (layer) return layer;
  layer = document.createElement('div');
  layer.id = 'wb-board-bg';
  layer.className = 'wb-board-bg';
  layer.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(layer, document.body.firstChild);
  return layer;
}

/**
 * Aplica fondo y CSS al documento actual.
 * @param {unknown} settings
 * @param {{fileUrl?: string, shareToken?: string}} [options]
 * @returns {BoardSettings}
 */
export function applyBoardAppearance(settings, options = {}) {
  const normalized = normalizeBoardSettings(settings);
  const style = appearanceBackgroundStyle(normalized, options);
  const layer = ensureBackgroundLayer();
  paintBackground(layer, style, 'scroll');
  paintBackground(document.documentElement, style);
  paintBackground(document.body, style);
  document.body.dataset.boardBg = normalized.background.type;
  document.documentElement.dataset.boardBg = normalized.background.type;
  applyCustomCss(normalized.customCss);
  return normalized;
}

/**
 * @param {unknown} iso
 * @param {number} [now]
 * @returns {string}
 */
export function formatSavedLabel(iso, now = Date.now()) {
  const then = Date.parse(String(iso || ''));
  if (!Number.isFinite(then)) return 'Sincronizado';
  const sec = Math.max(0, Math.round((now - then) / 1000));
  if (sec < 8) return 'Guardado ahora';
  if (sec < 60) return `hace ${sec} s`;
  const min = Math.round(sec / 60);
  if (min < 60) return `hace ${min} min`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.round(hours / 24);
  return `hace ${days} d`;
}
