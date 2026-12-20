const CATEGORY_COLORS = [
  '#1565C0',
  '#EF6C00',
  '#6A1B9A',
  '#00796B',
  '#C2185B',
  '#558B2F',
  '#4527A0',
  '#00838F',
] as const;

/** Deterministische, gut unterscheidbare Farbe für eine Fragekategorie. */
export function getCategoryColor(category: string): string {
  let hash = 0;
  for (let index = 0; index < category.length; index += 1) {
    hash = (hash * 31 + category.charCodeAt(index)) >>> 0;
  }
  return CATEGORY_COLORS[hash % CATEGORY_COLORS.length];
}

/** Wandelt eine Hex-Farbe in eine RGBA-Farbe für Kartenkreise um. */
export function withAlpha(hexColor: string, alpha: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(hexColor);
  if (!match) {
    return hexColor;
  }
  const value = Number.parseInt(match[1], 16);
  const red = (value >> 16) & 255;
  const green = (value >> 8) & 255;
  const blue = value & 255;
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}
