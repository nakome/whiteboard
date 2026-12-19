import { registerWhiteboardComponents } from './whiteboard/componentes/index.js';
import { initWhiteboard } from './whiteboard/engine.js';
import { createMarkdownToHtml } from './whiteboard/markdown.js';
import { SHORTCODE_AI_GUIDE, templates as shortcodeTemplates } from './whiteboard/shortcodeTemplates.js';
import { initFileManager } from './filemanager.js';
import { isPuterReady, loadPuter, puterChat, puterTxt2Img } from './puter.js';
import { extractJson, filterTemplates, indexById, normalizeAIBoard } from './lib/board-content.js';
import {
  APPEAR_IMAGE_PAGE,
  applyBoardAppearance,
  defaultBoardSettings,
  formatSavedLabel,
  normalizeBoardSettings,
  partitionAppearFiles,
  sliceAppearItems,
} from './lib/board-appearance.js';
import { escapeHtml } from './whiteboard/componentes/utils.js';

const root = document.getElementById('app');
const csrf = root.dataset.csrf;
const apiUrl = root.dataset.api;
const fileUrl = root.dataset.file;
const markdownToHtml = createMarkdownToHtml();

const state = {
  boards: [],
  boardsById: new Map(),
  active: null,
  engine: null,
  saving: false,
  saveTimer: null,
  appearancePreview: false,
};

/**
 * Sustituye la lista de tableros e indexa por id en O(n).
 * @param {object[]} list
 */
function setBoards(list) {
  state.boards = Array.isArray(list) ? list : [];
  state.boardsById = indexById(state.boards);
}

async function api(action, body = {}, method = 'POST') {
  const headers = { 'X-CSRF': csrf, Accept: 'application/json' };
  const options = { method, headers, credentials: 'same-origin' };
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify({ action, ...body });
  }
  const url = method === 'GET' ? `${apiUrl}&action=${encodeURIComponent(action)}` : `${apiUrl}&action=${encodeURIComponent(action)}`;
  const res = await fetch(url, options);
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || 'Error de API');
  return data;
}

function toast(message) {
  const el = document.getElementById('toast-error');
  el.textContent = message;
  el.hidden = !message;
}

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
  document.getElementById('theme-toggle').textContent = theme === 'light' ? '🌞' : '🌚';
}

function setSaveStatus(kind, text) {
  const el = document.getElementById('status-save');
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('is-saving', kind === 'saving');
  el.classList.toggle('is-error', kind === 'error');
}

function refreshSaveLabel() {
  if (state.saving) return;
  const el = document.getElementById('status-save');
  if (!el || el.classList.contains('is-error')) return;
  el.textContent = formatSavedLabel(state.active?.updated_at);
}

function syncBoard(board) {
  if (!board) return;
  setBoards(state.boards.map((item) => (item.id === board.id ? { ...item, ...board } : item)));
  if (state.active?.id === board.id) {
    state.active = { ...state.active, ...board };
  }
}

function applyActiveAppearance() {
  applyBoardAppearance(state.active?.settings, { fileUrl });
}

function setActiveTitle(title) {
  const btn = document.getElementById('status-title');
  if (btn) btn.textContent = title;
}

function mountBoard(board) {
  const container = document.getElementById('whiteboard');
  if (state.engine) {
    state.engine.destroy();
    state.engine = null;
  }
  container.innerHTML = '';
  state.active = board;
  setActiveTitle(board.title);
  applyActiveAppearance();
  setSaveStatus('ok', formatSavedLabel(board.updated_at));
  cancelTitleEdit(false);
  state.engine = initWhiteboard({
    container,
    initialContent: board.content || { cards: [], arrows: [] },
    markdownToHtml,
    onSave: (content) => {
      void persist(content);
    },
  });
}

async function persist(content) {
  if (!state.active) return;
  state.saving = true;
  setSaveStatus('saving', 'Guardando…');
  try {
    const saved = (await api('boards.save', { id: state.active.id, content })).board;
    syncBoard({ ...saved, content });
    setSaveStatus('ok', formatSavedLabel(saved.updated_at));
  } catch (err) {
    setSaveStatus('error', 'Error al guardar');
    toast(err.message || 'No se pudo guardar');
  } finally {
    state.saving = false;
  }
}

async function renameActiveBoard(title) {
  const next = String(title || '').trim();
  if (!state.active || !next || next === state.active.title) return;
  const saved = (await api('boards.rename', { id: state.active.id, title: next })).board;
  syncBoard(saved);
  setActiveTitle(saved.title);
}

function cancelTitleEdit(commit) {
  const btn = document.getElementById('status-title');
  const input = document.getElementById('status-title-edit');
  if (!btn || !input || input.hidden) return;
  const value = input.value;
  input.hidden = true;
  btn.hidden = false;
  if (commit) {
    void renameActiveBoard(value).catch((err) => toast(err.message));
  }
}

function startTitleEdit() {
  if (!state.active) return;
  const btn = document.getElementById('status-title');
  const input = document.getElementById('status-title-edit');
  if (!btn || !input || !input.hidden) return;
  input.value = state.active.title;
  btn.hidden = true;
  input.hidden = false;
  input.focus();
  input.select();
}

function closeModals() {
  document.querySelectorAll('.wb-js-modal').forEach((el) => el.remove());
  if (state.appearancePreview) {
    state.appearancePreview = false;
    applyActiveAppearance();
  }
}

function modal(title, bodyHtml, panelClass = '') {
  closeModals();
  const wrap = document.createElement('div');
  wrap.className = 'wb-modal wb-js-modal';
  wrap.innerHTML = `<div class="wb-modal-panel ${panelClass}"><header><h2></h2><button type="button" data-close>×</button></header><div class="wb-modal-body"></div></div>`;
  wrap.querySelector('h2').textContent = title;
  wrap.querySelector('.wb-modal-body').innerHTML = bodyHtml;
  wrap.addEventListener('click', (e) => {
    if (e.target === wrap || e.target.dataset.close !== undefined) closeModals();
  });
  document.body.appendChild(wrap);
  return wrap;
}

function renderBoardsModal() {
  const items = state.boards.map((board) => {
    const active = state.active && board.id === state.active.id ? ' is-active' : '';
    const share = board.share_token
      ? `<button type="button" data-act="copy" data-id="${board.id}">Copiar enlace</button>
         <button type="button" data-act="unshare" data-id="${board.id}">Dejar de compartir</button>
         <p class="wb-share-badge">Compartida (solo lectura)</p>`
      : `<button type="button" data-act="share" data-id="${board.id}">Compartir</button>`;
    return `<li class="${active}">
      <button type="button" class="wb-board-open" data-act="open" data-id="${board.id}">${escapeHtml(board.title)}</button>
      <div class="wb-board-actions">
        <button type="button" data-act="rename" data-id="${board.id}">Renombrar</button>
        ${share}
        <button type="button" data-act="delete" data-id="${board.id}">Borrar</button>
      </div>
    </li>`;
  }).join('');

  const wrap = modal('Tus pizarras', `
    <button type="button" class="wb-primary" data-act="create">+ Nueva pizarra</button>
    <ul class="wb-board-list">${items}</ul>
  `);

  wrap.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const id = Number(btn.dataset.id || 0);
    const board = state.boardsById.get(id);
    try {
      switch (btn.dataset.act) {
        case 'create': {
          const title = window.prompt('Título', 'Nueva pizarra');
          if (!title) return;
          const created = (await api('boards.create', { title })).board;
          setBoards((await api('boards.list')).boards);
          mountBoard(created);
          renderBoardsModal();
          break;
        }
        case 'open':
          mountBoard(board);
          closeModals();
          break;
        case 'rename': {
          const title = window.prompt('Nuevo título', board.title);
          if (!title) return;
          const saved = (await api('boards.rename', { id, title })).board;
          syncBoard(saved);
          if (state.active?.id === id) setActiveTitle(saved.title);
          renderBoardsModal();
          break;
        }
        case 'delete':
          if (!window.confirm('¿Borrar esta pizarra?')) return;
          await api('boards.delete', { id });
          setBoards((await api('boards.list')).boards);
          if (state.active?.id === id) mountBoard(state.boards[0]);
          renderBoardsModal();
          break;
        case 'share': {
          const result = await api('boards.share', { id });
          setBoards((await api('boards.list')).boards);
          const link = new URL(result.shareUrl, window.location.href).href;
          await navigator.clipboard.writeText(link).catch(() => window.prompt('Copia el enlace', link));
          renderBoardsModal();
          break;
        }
        case 'copy': {
          const token = board.share_token;
          const link = new URL(`index.php?r=share&token=${encodeURIComponent(token)}`, window.location.href).href;
          await navigator.clipboard.writeText(link).catch(() => window.prompt('Copia el enlace', link));
          break;
        }
        case 'unshare':
          await api('boards.unshare', { id });
          setBoards((await api('boards.list')).boards);
          renderBoardsModal();
          break;
        default:
          break;
      }
    } catch (err) {
      toast(err.message);
    }
  });
}

function renderAppearanceModal() {
  if (!state.active) return;
  const draft = normalizeBoardSettings(state.active.settings);
  const types = [
    ['dots', 'Puntos'],
    ['grid', 'Cuadrícula'],
    ['lines', 'Líneas'],
    ['color', 'Color'],
    ['image', 'Imagen'],
  ];

  const wrap = modal('Apariencia de la pizarra', `
    <p class="wb-appear-hint">Estos cambios son solo de esta pizarra. El CSS se aplica a la página; usa selectores como <code>.wb-root</code> o <code>.editable-box</code>.</p>
    <div class="wb-appear-field">
      <label>Fondo</label>
      <div class="wb-appear-types" id="appear-types">
        ${types.map(([value, label]) => `<button type="button" data-bg="${value}">${label}</button>`).join('')}
      </div>
    </div>
    <div class="wb-appear-field">
      <label for="appear-color-text">Color</label>
      <div class="wb-appear-row">
        <input type="color" id="appear-color" value="#ffffff">
        <input type="text" id="appear-color-text" placeholder="#ffffff o vacío (tema)">
      </div>
    </div>
    <div class="wb-appear-field" id="appear-image-field">
      <label for="appear-image">Imagen (URL o archivo)</label>
      <div class="wb-appear-row">
        <input type="text" id="appear-image" placeholder="https://… o ruta de tus archivos">
      </div>
      <div class="wb-appear-row">
        <input type="range" id="appear-opacity" min="0" max="100" step="5">
        <span id="appear-opacity-label"></span>
      </div>
      <input type="search" id="appear-file-q" class="wb-search" placeholder="Buscar imagen o carpeta…">
      <p class="wb-appear-hint" id="appear-file-count"></p>
      <div id="appear-files" class="wb-appear-files"></div>
    </div>
    <div class="wb-appear-field">
      <label for="appear-css">CSS personalizado</label>
      <textarea id="appear-css" class="wb-appear-code" rows="7" placeholder=".editable-box { border-radius: 8px; }"></textarea>
    </div>
    <div class="wb-appear-actions">
      <button type="button" class="wb-primary" data-appear="save">Guardar</button>
      <button type="button" data-appear="reset">Restablecer</button>
    </div>
  `, 'wb-modal-appear');

  const typeButtons = wrap.querySelectorAll('#appear-types [data-bg]');
  const colorInput = wrap.querySelector('#appear-color');
  const colorText = wrap.querySelector('#appear-color-text');
  const imageField = wrap.querySelector('#appear-image-field');
  const imageInput = wrap.querySelector('#appear-image');
  const opacityInput = wrap.querySelector('#appear-opacity');
  const opacityLabel = wrap.querySelector('#appear-opacity-label');
  const cssInput = wrap.querySelector('#appear-css');
  const filesEl = wrap.querySelector('#appear-files');
  const fileQuery = wrap.querySelector('#appear-file-q');
  const fileCount = wrap.querySelector('#appear-file-count');
  let folderPath = '';
  let folderEntries = [];
  let imageLimit = APPEAR_IMAGE_PAGE;
  state.appearancePreview = true;

  function paint() {
    typeButtons.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.bg === draft.background.type);
    });
    colorText.value = draft.background.color;
    colorInput.value = /^#[0-9a-f]{6}$/i.test(draft.background.color) ? draft.background.color : '#ffffff';
    imageInput.value = draft.background.image;
    opacityInput.value = String(Math.round(draft.background.opacity * 100));
    opacityLabel.textContent = `${Math.round(draft.background.opacity * 100)}% visible`;
    cssInput.value = draft.customCss;
    imageField.hidden = draft.background.type !== 'image';
    applyBoardAppearance(draft, { fileUrl });
  }

  function drawFiles() {
    const { folders, images } = partitionAppearFiles(folderEntries, fileQuery.value);
    const page = sliceAppearItems(images, imageLimit);
    const items = [];
    if (folderPath) {
      items.push('<button type="button" data-folder="">← Inicio</button>');
    }
    folders.forEach((entry) => {
      items.push(`<button type="button" data-folder="${escapeHtml(entry.path)}">📁 ${escapeHtml(entry.name)}</button>`);
    });
    page.items.forEach((entry) => {
      const href = `${fileUrl}&path=${encodeURIComponent(entry.path)}`;
      const active = draft.background.image === entry.path ? ' is-active' : '';
      items.push(
        `<button type="button" class="${active}" data-file="${escapeHtml(entry.path)}">
          <img src="${escapeHtml(href)}" alt="" loading="lazy">
          <span>${escapeHtml(entry.name)}</span>
        </button>`
      );
    });
    if (page.hidden > 0) {
      items.push(
        `<button type="button" class="wb-appear-more" data-more="1">Mostrar ${Math.min(APPEAR_IMAGE_PAGE, page.hidden)} más</button>`
      );
    }
    filesEl.innerHTML = items.join('') || '<p class="wb-appear-hint">No hay imágenes en esta carpeta.</p>';
    if (page.total === 0 && folders.length === 0 && !folderPath) {
      filesEl.innerHTML = '<p class="wb-appear-hint">No hay imágenes en esta carpeta.</p>';
    }
    fileCount.textContent = page.total
      ? `${page.items.length} de ${page.total} imagen${page.total === 1 ? '' : 'es'}`
      : 'Sin imágenes en esta carpeta';
  }

  async function loadFiles() {
    filesEl.innerHTML = '<p class="wb-appear-hint">Cargando archivos…</p>';
    try {
      const data = await api('files.list', { path: folderPath });
      folderPath = data.currentPath || '';
      folderEntries = data.files || [];
      imageLimit = APPEAR_IMAGE_PAGE;
      drawFiles();
    } catch (err) {
      filesEl.innerHTML = `<p class="wb-appear-hint">${escapeHtml(err.message || 'No se pudieron listar archivos')}</p>`;
      fileCount.textContent = '';
    }
  }

  paint();
  void loadFiles();

  wrap.querySelector('#appear-types').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bg]');
    if (!btn) return;
    draft.background.type = btn.dataset.bg;
    paint();
  });
  colorInput.addEventListener('input', () => {
    draft.background.color = colorInput.value;
    paint();
  });
  colorText.addEventListener('change', () => {
    draft.background.color = colorText.value.trim();
    paint();
  });
  imageInput.addEventListener('change', () => {
    draft.background.image = imageInput.value.trim();
    paint();
    drawFiles();
  });
  fileQuery.addEventListener('input', () => {
    imageLimit = APPEAR_IMAGE_PAGE;
    drawFiles();
  });
  opacityInput.addEventListener('input', () => {
    draft.background.opacity = Number(opacityInput.value) / 100;
    paint();
  });
  cssInput.addEventListener('input', () => {
    draft.customCss = cssInput.value;
    applyBoardAppearance(draft, { fileUrl });
  });
  filesEl.addEventListener('click', (e) => {
    const moreBtn = e.target.closest('[data-more]');
    if (moreBtn) {
      imageLimit += APPEAR_IMAGE_PAGE;
      drawFiles();
      return;
    }
    const folderBtn = e.target.closest('[data-folder]');
    if (folderBtn) {
      folderPath = folderBtn.dataset.folder || '';
      void loadFiles();
      return;
    }
    const fileBtn = e.target.closest('[data-file]');
    if (!fileBtn) return;
    draft.background.image = fileBtn.dataset.file;
    paint();
    drawFiles();
  });
  wrap.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-appear]');
    if (!btn) return;
    try {
      switch (btn.dataset.appear) {
        case 'reset':
          Object.assign(draft, defaultBoardSettings());
          draft.background = { ...defaultBoardSettings().background };
          paint();
          break;
        case 'save': {
          const settings = normalizeBoardSettings(draft);
          const saved = (await api('boards.settings', { id: state.active.id, settings })).board;
          syncBoard(saved);
          state.appearancePreview = false;
          applyActiveAppearance();
          setSaveStatus('ok', formatSavedLabel(saved.updated_at));
          closeModals();
          break;
        }
        default: {
          const _never = btn.dataset.appear;
          void _never;
          break;
        }
      }
    } catch (err) {
      toast(err.message || 'No se pudo guardar la apariencia');
    }
  });
}

function renderShortcodesModal() {
  const wrap = modal('Insertar shortcode', `
    <input class="wb-search" id="sc-q" placeholder="Buscar shortcode...">
    <div class="shortcodes-list" id="sc-list"></div>
  `);
  const list = wrap.querySelector('#sc-list');
  let visible = shortcodeTemplates;
  const draw = (query) => {
    visible = filterTemplates(shortcodeTemplates, query);
    list.innerHTML = visible
      .map((t, i) => `<button type="button" class="shortcode-item" data-i="${i}"><div class="shortcode-name">${escapeHtml(t.text || t.title || '')}</div></button>`)
      .join('');
  };
  draw('');
  wrap.querySelector('#sc-q').addEventListener('input', (e) => draw(e.target.value));
  list.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-i]');
    if (!btn) return;
    const template = visible[Number(btn.dataset.i)];
    const media = /Youtube|Iframe|Video/i.test(`${template.title || ''} ${template.content || ''}`);
    state.engine?.createCardFromTemplate({
      x: 120,
      y: 120,
      width: media ? 480 : 340,
      height: media ? 320 : 180,
      title: template.title || 'Shortcode',
      content: template.content || '',
    });
    closeModals();
  });
}

function setAiReady(ready) {
  const btn = document.getElementById('ai-generate-open');
  if (!btn) return;
  btn.setAttribute('aria-busy', ready ? 'false' : 'true');
  btn.title = ready ? 'Asistente IA (Puter)' : 'Cargando Puter…';
}

async function runAI(mode, prompt) {
  const text = String(prompt || '').trim();
  if (!text) return;

  switch (mode) {
    case 'ask': {
      const instruction = [
        'Responde en español usando markdown claro y breve.',
        'No devuelvas JSON, solo la respuesta en texto markdown.',
        'Si aporta claridad, usa shortcodes del whiteboard en la respuesta.',
        SHORTCODE_AI_GUIDE,
        `Pregunta: ${text}`,
      ].join('\n');
      const answer = await puterChat(instruction);
      state.engine?.createCardFromTemplate({
        x: 160,
        y: 120,
        width: 420,
        height: 280,
        title: 'Respuesta IA',
        content: `### Pregunta\n${text}\n\n---\n\n${answer}`,
      });
      break;
    }
    case 'generate': {
      const instruction = [
        'Genera únicamente JSON válido para un whiteboard.',
        'Esquema exacto:',
        '{"cards":[{"title":"string","content":"markdown","x":120,"y":90,"width":260,"height":160}],"arrows":[{"from":0,"to":1}]}',
        'El campo content de cada card es markdown y puede incluir shortcodes del whiteboard.',
        'Usa shortcodes cuando encajen (checklist, timeline, notes, tabs, KPI, etc.); no en todas las cards.',
        SHORTCODE_AI_GUIDE,
        'No incluyas texto adicional, ni markdown fuera del JSON, ni explicación.',
        `Tema: ${text}`,
      ].join('\n');
      const raw = await puterChat(instruction);
      const content = normalizeAIBoard(JSON.parse(extractJson(raw)));
      state.engine?.setContent(content);
      await persist(content);
      break;
    }
    case 'image': {
      const imageSrc = await puterTxt2Img(text);
      state.engine?.createCardFromTemplate({
        x: 140,
        y: 100,
        width: 360,
        height: 320,
        title: 'Imagen IA',
        content: `![${text.replace(/[\[\]]/g, '')}](${imageSrc})\n\n_${text}_`,
      });
      break;
    }
    default: {
      const _never = mode;
      void _never;
      throw new Error('Modo de IA no válido');
    }
  }
}

function renderAiModal() {
  const wrap = modal('Asistente IA (Puter)', `
    <p class="wb-ai-hint">Usa Puter.js sin API keys. Si te pide login, acepta el popup de Puter.</p>
    <textarea id="ai-prompt" rows="6" placeholder="Ejemplo: Lista de tareas para lanzar un proyecto, o describe una imagen…"></textarea>
    <div class="wb-ai-actions">
      <button type="button" data-ai="ask">Preguntar</button>
      <button type="button" data-ai="image">Generar imagen</button>
      <button type="button" class="wb-primary" data-ai="generate">Generar tablero</button>
    </div>
  `);

  const textarea = wrap.querySelector('#ai-prompt');
  const buttons = wrap.querySelectorAll('[data-ai]');
  wrap.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-ai]');
    if (!btn) return;
    const prompt = textarea.value;
    if (!prompt.trim()) return;
    buttons.forEach((el) => { el.disabled = true; });
    const generateBtn = wrap.querySelector('[data-ai="generate"]');
    generateBtn.textContent = 'Generando…';
    try {
      await runAI(btn.dataset.ai, prompt);
      closeModals();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error al usar Puter AI';
      toast(
        message.includes('popup') || message.includes('auth')
          ? 'Inicia sesión en Puter (permite el popup) para usar la IA'
          : 'Error al usar Puter AI'
      );
    } finally {
      buttons.forEach((el) => { el.disabled = false; });
      generateBtn.textContent = 'Generar tablero';
    }
  });
  textarea.focus();
}

async function boot() {
  setTheme(localStorage.getItem('theme') || 'light');
  document.getElementById('theme-toggle').addEventListener('click', () => {
    setTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
  });
  document.getElementById('status-title').addEventListener('click', startTitleEdit);
  document.getElementById('status-title-edit').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      cancelTitleEdit(true);
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      cancelTitleEdit(false);
    }
  });
  document.getElementById('status-title-edit').addEventListener('blur', () => cancelTitleEdit(true));
  document.getElementById('status-appearance').addEventListener('click', renderAppearanceModal);
  if (state.saveTimer) window.clearInterval(state.saveTimer);
  state.saveTimer = window.setInterval(refreshSaveLabel, 15000);
  document.getElementById('boards-open').addEventListener('click', renderBoardsModal);
  document.getElementById('shortcodes-open').addEventListener('click', renderShortcodesModal);
  document.getElementById('ai-generate-open').addEventListener('click', () => {
    if (!isPuterReady()) {
      toast('Puter aún se está cargando…');
      void loadPuter()
        .then(() => {
          setAiReady(true);
          toast('');
          renderAiModal();
        })
        .catch(() => toast('No se pudo cargar Puter.js'));
      return;
    }
    renderAiModal();
  });
  document.getElementById('toast-error').addEventListener('click', () => toast(''));
  void loadPuter()
    .then(() => setAiReady(true))
    .catch(() => setAiReady(false));

  initFileManager({
    apiUrl,
    csrf,
    fileUrl: root.dataset.file,
  });

  try {
    await registerWhiteboardComponents();
    setBoards((await api('boards.list')).boards);
    mountBoard(state.boards[0]);
  } catch (err) {
    toast(err.message || 'No se pudieron cargar los tableros');
  }
}

void boot();
