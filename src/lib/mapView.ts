export const MAP_VIEW_OPTIONS = [
  { value: 'topographic', label: 'Topografisch' },
  { value: 'street', label: 'Straßenkarte' },
  { value: 'satellite', label: 'Satellit' },
] as const;

export type MapViewMode = (typeof MAP_VIEW_OPTIONS)[number]['value'];
