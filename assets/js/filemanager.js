import { isAppearImageFile } from './lib/board-appearance.js';
import { escapeHtml } from './whiteboard/componentes/utils.js';

export function initFileManager({ apiUrl, csrf, fileUrl }) {
  const modal = document.getElementById('filemanager-modal');
  const openBtn = document.getElementById('filemanager-open');
  const closeBtn = document.getElementById('filemanager-close');
  const filesEl = document.getElementById('fm-files');
  const emptyEl = document.getElementById('fm-empty');
  const pathEl = document.getElementById('fm-breadcrumb-path');
  const input = document.getElementById('fm-file-input');
  if (!modal || !openBtn) return;

  let currentPath = '';

  async function api(action, body = {}, isForm = false) {
    const options = {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'X-CSRF': csrf, Accept: 'application/json' },
    };
    if (isForm) {
      body.append('action', action);
      options.body = body;
    } else {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify({ action, ...body });
    }
    const res = await fetch(`${apiUrl}&action=${encodeURIComponent(action)}`, options);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Error de archivos');
    return data;
  }

  function fileHref(path) {
    return `${fileUrl}&path=${encodeURIComponent(path)}`;
  }

  function openHref(path) {
    if (/\.html?$/i.test(path)) {
      return `index.php?r=html&path=${encodeURIComponent(path)}`;
    }
    return fileHref(path);
  }

  async function refresh() {
    const data = await api('files.list', { path: currentPath });
    currentPath = data.currentPath || '';
    pathEl.textContent = currentPath ? ` / ${currentPath}` : '';
    filesEl.innerHTML = '';
    emptyEl.classList.toggle('hidden', data.files.length > 0);
    data.files.forEach((entry) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fm-item';
      const name = escapeHtml(entry.name);
      let preview = '<span class="fm-icon">📄</span>';
      if (entry.type === 'folder') {
        preview = '<span class="fm-icon">📁</span>';
      } else if (isAppearImageFile(entry)) {
        preview = `<img src="${escapeHtml(fileHref(entry.path))}" alt="${name}" loading="lazy">`;
      }
      btn.innerHTML = `${preview}<strong class="fm-name">${name}</strong>`;
      btn.addEventListener('click', () => {
        if (entry.type === 'folder') {
          currentPath = entry.path;
          void refresh();
        } else {
          window.open(openHref(entry.path), '_blank');
        }
      });
      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        showMenu(e.clientX, e.clientY, entry);
      });
      filesEl.appendChild(btn);
    });
  }

  function showMenu(x, y, entry) {
    const menu = document.getElementById('fm-context-menu');
    menu.classList.remove('hidden');
    menu.style.left = `${x}px`;
    menu.style.top = `${y}px`;
    menu.innerHTML = `
      <button type="button" data-act="rename">Renombrar</button>
      <button type="button" data-act="delete">Eliminar</button>
    `;
    menu.onclick = async (ev) => {
      const act = ev.target.dataset.act;
      menu.classList.add('hidden');
      if (act === 'rename') {
        const name = window.prompt('Nuevo nombre', entry.name);
        if (!name) return;
        const dir = currentPath;
        const to = dir ? `${dir}/${name}` : name;
        await api('files.rename', { from: entry.path, to });
        void refresh();
      }
      if (act === 'delete' && window.confirm(`¿Eliminar ${entry.name}?`)) {
        await api('files.delete', { path: entry.path });
        void refresh();
      }
    };
  }

  function open() {
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
    void refresh();
  }

  function close() {
    modal.classList.add('hidden');
    modal.setAttribute('aria-hidden', 'true');
  }

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  modal.querySelector('[data-fm-close]')?.addEventListener('click', close);
  document.getElementById('fm-breadcrumbs').addEventListener('click', (e) => {
    if (e.target.dataset.path === '') {
      currentPath = '';
      void refresh();
    }
  });
  document.getElementById('fm-btn-folder').addEventListener('click', async () => {
    const name = window.prompt('Nombre de carpeta');
    if (!name) return;
    await api('files.mkdir', { path: currentPath, name });
    void refresh();
  });
  document.getElementById('fm-btn-create').addEventListener('click', async () => {
    const name = window.prompt('Nombre de archivo', 'nota.txt');
    if (!name) return;
    await api('files.create', { path: currentPath, name, content: '' });
    void refresh();
  });
  document.getElementById('fm-btn-upload').addEventListener('click', () => input.click());
  input.addEventListener('change', async () => {
    for (const file of input.files || []) {
      const form = new FormData();
      form.append('file', file);
      form.append('path', currentPath);
      await api('files.upload', form, true);
    }
    input.value = '';
    void refresh();
  });

  const zone = document.getElementById('fm-drop-zone');
  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('is-over');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('is-over'));
  zone.addEventListener('drop', async (e) => {
    e.preventDefault();
    zone.classList.remove('is-over');
    for (const file of e.dataTransfer.files || []) {
      const form = new FormData();
      form.append('file', file);
      form.append('path', currentPath);
      await api('files.upload', form, true);
    }
    void refresh();
  });

  document.addEventListener('click', () => {
    document.getElementById('fm-context-menu').classList.add('hidden');
  });
}
