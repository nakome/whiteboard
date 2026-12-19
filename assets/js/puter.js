const PUTER_SRC = 'https://js.puter.com/v2/';

let loadPromise = null;

function getPuter() {
  return window.puter || null;
}

/**
 * Indica si el SDK de Puter ya expone `ai.chat`.
 * @returns {boolean}
 */
export function isPuterReady() {
  const puter = getPuter();
  return !!(puter?.ai && typeof puter.ai.chat === 'function');
}

function extractText(response) {
  if (response == null) return '';
  if (typeof response === 'string') return response;
  if (typeof response.message === 'string') return response.message;
  if (typeof response.text === 'string') return response.text;
  if (response.message?.content) {
    const content = response.message.content;
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      return content.map((part) => (typeof part === 'string' ? part : part?.text || '')).join('');
    }
  }
  return String(response);
}

/**
 * Carga el script de Puter una sola vez.
 * @returns {Promise<object>}
 */
export function loadPuter() {
  if (isPuterReady()) {
    return Promise.resolve(getPuter());
  }
  if (loadPromise) return loadPromise;

  loadPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${PUTER_SRC}"]`);
    const done = () => {
      const started = Date.now();
      const tick = () => {
        if (isPuterReady()) {
          resolve(getPuter());
          return;
        }
        if (Date.now() - started > 12000) {
          reject(new Error('Puter no está listo'));
          return;
        }
        window.setTimeout(tick, 80);
      };
      tick();
    };

    if (existing) {
      done();
      return;
    }

    const script = document.createElement('script');
    script.src = PUTER_SRC;
    script.async = true;
    script.onload = done;
    script.onerror = () => reject(new Error('No se pudo cargar Puter.js'));
    document.head.appendChild(script);
  }).catch((err) => {
    loadPromise = null;
    throw err;
  });

  return loadPromise;
}

export async function puterChat(prompt) {
  const puter = await loadPuter();
  if (!puter?.ai?.chat) {
    throw new Error('Puter AI no disponible');
  }
  if (puter.auth && !puter.auth.isSignedIn()) {
    await puter.auth.signIn({ attempt_temp_user_creation: true });
  }
  const response = await puter.ai.chat(prompt);
  return extractText(response);
}

export async function puterTxt2Img(prompt) {
  const puter = await loadPuter();
  if (!puter?.ai?.txt2img) {
    throw new Error('Puter imagen no disponible');
  }
  const result = await puter.ai.txt2img(prompt);
  if (typeof result === 'string') return result;
  if (result?.src) return result.src;
  return String(result);
}
