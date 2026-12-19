(() => {
  const root = document.querySelector('.admin-main');
  if (!root) return;
  const apiUrl = root.dataset.api;
  const csrf = root.dataset.csrf;
  const me = Number(root.dataset.me);
  const msg = document.getElementById('admin-msg');
  const err = document.getElementById('admin-err');

  function setTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    const toggle = document.getElementById('theme-toggle');
    if (toggle) toggle.textContent = theme === 'light' ? '🌞' : '🌚';
  }

  async function api(action, body) {
    const res = await fetch(`${apiUrl}&action=${encodeURIComponent(action)}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-CSRF': csrf,
      },
      body: JSON.stringify({ action, ...body }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Error');
    return data;
  }

  function show(el, text) {
    msg.hidden = true;
    err.hidden = true;
    el.textContent = text;
    el.hidden = false;
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/"/g, '&quot;');
  }

  async function load() {
    const data = await api('users.list', {});
    const body = document.getElementById('users-body');
    body.innerHTML = data.users.map((user) => `
      <li class="admin-user" data-id="${user.id}">
        <div class="admin-user-head">
          <strong>${escapeHtml(user.username)}</strong>
          <span class="admin-user-role">${user.role === 'admin' ? 'admin' : 'usuario'}</span>
          <span class="admin-user-id">#${user.id}</span>
        </div>
        <div class="admin-user-fields">
          <label>Usuario <input value="${escapeHtml(user.username)}" data-field="username"></label>
          <label>Rol
            <select data-field="role">
              <option value="user" ${user.role === 'user' ? 'selected' : ''}>Usuario</option>
              <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option>
            </select>
          </label>
          <label class="admin-user-check">Activo <input type="checkbox" data-field="active" ${user.active ? 'checked' : ''}></label>
          <label>Nueva contraseña <input type="password" data-field="password" placeholder="(sin cambio)" minlength="6"></label>
        </div>
        <div class="wb-board-actions">
          <button type="button" class="wb-primary" data-act="save">Guardar</button>
          <button type="button" data-act="delete" ${user.id === me ? 'disabled' : ''}>Borrar</button>
        </div>
      </li>
    `).join('');
  }

  document.getElementById('theme-toggle')?.addEventListener('click', () => {
    setTheme(document.documentElement.getAttribute('data-theme') === 'light' ? 'dark' : 'light');
  });

  document.getElementById('user-create').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = new FormData(e.target);
    try {
      await api('users.create', {
        username: form.get('username'),
        password: form.get('password'),
        role: form.get('role'),
      });
      e.target.reset();
      show(msg, 'Usuario creado');
      await load();
    } catch (error) {
      show(err, error.message);
    }
  });

  document.getElementById('users-body').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const row = btn.closest('[data-id]');
    const id = Number(row.dataset.id);
    try {
      switch (btn.dataset.act) {
        case 'save':
          await api('users.update', {
            id,
            username: row.querySelector('[data-field="username"]').value,
            role: row.querySelector('[data-field="role"]').value,
            active: row.querySelector('[data-field="active"]').checked ? 1 : 0,
            password: row.querySelector('[data-field="password"]').value,
          });
          show(msg, 'Usuario actualizado');
          await load();
          break;
        case 'delete':
          if (!window.confirm('¿Borrar este usuario y sus archivos?')) return;
          await api('users.delete', { id });
          show(msg, 'Usuario borrado');
          await load();
          break;
        default: {
          const _never = btn.dataset.act;
          void _never;
          break;
        }
      }
    } catch (error) {
      show(err, error.message);
    }
  });

  setTheme(localStorage.getItem('theme') || 'light');
  void load().catch((error) => show(err, error.message));
})();
