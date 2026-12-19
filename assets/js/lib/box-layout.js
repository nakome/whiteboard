/**
 * Decide cómo pintar un [Box]: ancho de columna o rejilla si el contenido es una lista.
 */

/**
 * @param {unknown} sourceHtml
 * @param {number} num
 * @returns {{className: string, html: string, cols: number}}
 */
export function planBoxLayout(sourceHtml, num) {
  const cols = Number.isFinite(num) && num > 0 ? Math.min(12, Math.floor(num)) : 6;
  const src = String(sourceHtml || '').trim();
  const list = src.match(/^<(ul|ol)\b[^>]*>([\s\S]*)<\/\1>$/i);
  if (list) {
    const items = [];
    const liRe = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
    let match = liRe.exec(list[2]);
    while (match) {
      items.push(match[1].trim());
      match = liRe.exec(list[2]);
    }
    if (items.length > 1) {
      const gridCols = Math.min(cols, items.length);
      return {
        className: 'wb-box wb-box-split',
        cols: gridCols,
        html: items.map((item) => `<div class="wb-box-cell">${item}</div>`).join(''),
      };
    }
  }
  return {
    className: `wb-box box-${cols}`,
    cols,
    html: src,
  };
}
