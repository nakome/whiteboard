/**
 * Utilidades de tablero en tiempo lineal.
 * Evita indexOf/filter anidados (O(n²)) usando Maps y un solo recorrido.
 */

/**
 * Extrae el primer objeto JSON de un texto, ignorando fences markdown.
 * Complejidad: O(n).
 *
 * @param {unknown} text
 * @returns {string}
 */
export function extractJson(text) {
  const cleaned = String(text || '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const first = cleaned.indexOf('{');
  const last = cleaned.lastIndexOf('}');
  if (first >= 0 && last > first) {
    return cleaned.slice(first, last + 1);
  }
  return cleaned;
}

/**
 * Indexa elementos por `id` en un único paso.
 * Complejidad: O(n).
 *
 * @template {{id: string|number}} T
 * @param {T[]} items
 * @returns {Map<string|number, T>}
 */
export function indexById(items) {
  const map = new Map();
  const list = Array.isArray(items) ? items : [];
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    if (item && item.id != null) {
      map.set(item.id, item);
    }
  }
  return map;
}

/**
 * Serializa flechas con índices de tarjeta en O(n + a).
 *
 * @param {unknown[]} cards
 * @param {{fromCard: unknown, toCard: unknown}[]} arrows
 * @returns {{fromIndex: number, toIndex: number}[]}
 */
export function serializeArrows(cards, arrows) {
  const indexByCard = new Map();
  const cardList = Array.isArray(cards) ? cards : [];
  for (let i = 0; i < cardList.length; i += 1) {
    indexByCard.set(cardList[i], i);
  }

  const result = [];
  const arrowList = Array.isArray(arrows) ? arrows : [];
  for (let i = 0; i < arrowList.length; i += 1) {
    const arrow = arrowList[i];
    const fromIndex = indexByCard.get(arrow.fromCard);
    const toIndex = indexByCard.get(arrow.toCard);
    if (fromIndex === undefined || toIndex === undefined) {
      continue;
    }
    result.push({ fromIndex, toIndex });
  }
  return result;
}

/**
 * Normaliza el JSON de la IA a contenido de pizarra.
 * Complejidad: O(n).
 *
 * @param {{
 *   cards?: Array<{x?: number, y?: number, width?: number, height?: number, title?: string, content?: string}>,
 *   arrows?: Array<{from?: number, fromIndex?: number, to?: number, toIndex?: number}>
 * }} raw
 * @returns {{cards: object[], arrows: {fromIndex: number, toIndex: number}[]}}
 */
export function normalizeAIBoard(raw) {
  const source = raw && typeof raw === 'object' ? raw : {};
  const incoming = Array.isArray(source.cards) ? source.cards : [];
  const cards = [];

  for (let index = 0; index < incoming.length; index += 1) {
    const card = incoming[index] || {};
    const x = Number.isFinite(Number(card.x)) ? Number(card.x) : 80 + ((index % 4) * 260);
    const y = Number.isFinite(Number(card.y)) ? Number(card.y) : 80 + (Math.floor(index / 4) * 180);
    const width = Number.isFinite(Number(card.width)) ? Number(card.width) : 240;
    const height = Number.isFinite(Number(card.height)) ? Number(card.height) : 160;
    cards.push({
      left: `${x}px`,
      top: `${y}px`,
      width: `${Math.max(140, width)}px`,
      height: `${Math.max(100, height)}px`,
      title: String(card.title || `Nodo ${index + 1}`),
      content: String(card.content || ''),
    });
  }

  const arrows = [];
  const incomingArrows = Array.isArray(source.arrows) ? source.arrows : [];
  for (let i = 0; i < incomingArrows.length; i += 1) {
    const arrow = incomingArrows[i] || {};
    const fromIndex = Number(arrow.from ?? arrow.fromIndex);
    const toIndex = Number(arrow.to ?? arrow.toIndex);
    if (
      Number.isInteger(fromIndex)
      && Number.isInteger(toIndex)
      && fromIndex >= 0
      && toIndex >= 0
      && fromIndex < cards.length
      && toIndex < cards.length
      && fromIndex !== toIndex
    ) {
      arrows.push({ fromIndex, toIndex });
    }
  }

  if (!cards.length) {
    throw new Error('Sin tarjetas');
  }
  return { cards, arrows };
}

/**
 * Filtra plantillas de shortcode en un solo recorrido.
 * Complejidad: O(n).
 *
 * @param {Array<{text?: string, title?: string, content?: string}>} templates
 * @param {string} query
 * @returns {typeof templates}
 */
export function filterTemplates(templates, query) {
  const list = Array.isArray(templates) ? templates : [];
  const q = String(query || '').trim().toLowerCase();
  if (!q) {
    return list.slice();
  }

  const matches = [];
  for (let i = 0; i < list.length; i += 1) {
    const template = list[i] || {};
    const haystack = `${template.text || ''} ${template.title || ''} ${template.content || ''}`.toLowerCase();
    if (haystack.includes(q)) {
      matches.push(template);
    }
  }
  return matches;
}

/**
 * Agrupa ítems de matriz por cuadrante en un único paso.
 * Complejidad: O(n).
 *
 * @param {Array<{quadrant?: string, text?: string}>} items
 * @param {string[]} quadrantKeys
 * @param {(value: string) => string} normalizeKey
 * @returns {Record<string, string[]>}
 */
export function groupMatrixItems(items, quadrantKeys, normalizeKey) {
  const groups = Object.create(null);
  for (let i = 0; i < quadrantKeys.length; i += 1) {
    groups[quadrantKeys[i]] = [];
  }
  const list = Array.isArray(items) ? items : [];
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i] || {};
    const key = normalizeKey(String(item.quadrant || ''));
    if (groups[key]) {
      groups[key].push(String(item.text || ''));
    }
  }
  return groups;
}
