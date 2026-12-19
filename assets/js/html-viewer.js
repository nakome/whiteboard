(() => {
  const script = document.currentScript;
  const frame = document.getElementById('wb-html-frame');
  if (!script || !frame) return;

  const path = script.dataset.path || '';
  const token = script.dataset.token || '';
  const rawUrl = token
    ? `index.php?r=sharehtmlraw&token=${encodeURIComponent(token)}&path=${encodeURIComponent(path)}&embed=1`
    : `index.php?r=htmlraw&path=${encodeURIComponent(path)}&embed=1`;

  function storageKey(area) {
    return `pizarra-html:${area}:${token || 'me'}:${path}`;
  }

  function readArea(area) {
    const store = area === 'session' ? sessionStorage : localStorage;
    try {
      const parsed = JSON.parse(store.getItem(storageKey(area)) || '{}');
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeArea(area, data) {
    const store = area === 'session' ? sessionStorage : localStorage;
    store.setItem(storageKey(area), JSON.stringify(data && typeof data === 'object' ? data : {}));
  }

  function injectRuntime(html) {
    const payload = JSON.stringify({
      local: readArea('local'),
      session: readArea('session'),
    }).replace(/</g, '\\u003c');
    const inject = `<script>window.__WB_HTML_STORE__ = ${payload};<\/script>
<script>
(function () {
  var seed = window.__WB_HTML_STORE__ || { local: {}, session: {} };
  function makeStore(bucket) {
    var data = seed[bucket] && typeof seed[bucket] === 'object' ? seed[bucket] : {};
    function persist() {
      try {
        parent.postMessage({ source: 'wb-html-storage', type: 'persist', area: bucket, data: data }, '*');
      } catch (e) {}
    }
    var api = {
      getItem: function (key) {
        key = String(key);
        return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null;
      },
      setItem: function (key, value) {
        data[String(key)] = String(value);
        persist();
      },
      removeItem: function (key) {
        delete data[String(key)];
        persist();
      },
      clear: function () {
        data = {};
        persist();
      },
      key: function (index) {
        return Object.keys(data)[index] || null;
      }
    };
    Object.defineProperty(api, 'length', { get: function () { return Object.keys(data).length; } });
    return api;
  }
  try { Object.defineProperty(window, 'localStorage', { configurable: true, value: makeStore('local') }); } catch (e) {}
  try { Object.defineProperty(window, 'sessionStorage', { configurable: true, value: makeStore('session') }); } catch (e) {}
})();
<\/script>`;
    if (/<head[^>]*>/i.test(html)) {
      return html.replace(/<head[^>]*>/i, (open) => open + inject);
    }
    return inject + html;
  }

  window.addEventListener('message', (event) => {
    if (event.source !== frame.contentWindow) return;
    const data = event.data;
    if (!data || data.source !== 'wb-html-storage' || data.type !== 'persist') return;
    if (data.area !== 'local' && data.area !== 'session') return;
    writeArea(data.area, data.data);
  });

  fetch(rawUrl, { credentials: 'same-origin' })
    .then((res) => {
      if (!res.ok) throw new Error('No se pudo cargar el HTML');
      return res.text();
    })
    .then((html) => {
      frame.srcdoc = injectRuntime(html);
    })
    .catch(() => {
      frame.srcdoc = '<p>No se pudo cargar el HTML.</p>';
    });
})();
