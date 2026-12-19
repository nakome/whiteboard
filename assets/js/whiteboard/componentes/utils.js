/**
 * Escapa HTML para inserción segura en el DOM.
 * Complejidad: O(n).
 *
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Convierte un valor a número positivo o usa el fallback.
 *
 * @param {unknown} value
 * @param {number} fallback
 * @returns {number}
 */
export function toSafeNumber(value, fallback) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed) || parsed <= 0) {
        return fallback;
    }
    return parsed;
}

/**
 * Extrae el id de un vídeo de YouTube desde un id o una URL.
 * Acepta watch, youtu.be, embed, shorts y live.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function youtubeIdFrom(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (/^[a-zA-Z0-9_-]{11}$/.test(raw)) return raw;

    const candidate = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : (
        /^(www\.)?(youtube\.com|m\.youtube\.com|music\.youtube\.com|youtube-nocookie\.com|youtu\.be)\//i.test(raw)
            ? `https://${raw}`
            : raw
    );

    try {
        const url = new URL(candidate);
        const host = url.hostname.replace(/^www\./i, '').toLowerCase();
        let id = '';
        if (host === 'youtu.be') {
            id = url.pathname.split('/').filter(Boolean)[0] || '';
        } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
            id = url.searchParams.get('v') || '';
            if (!id) {
                const parts = url.pathname.split('/').filter(Boolean);
                if (['embed', 'shorts', 'live', 'v'].includes(parts[0] || '')) {
                    id = parts[1] || '';
                }
            }
        }
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : '';
    } catch {
        return '';
    }
}