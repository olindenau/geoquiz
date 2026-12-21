export const MAP_VIEW_OPTIONS = [
  { value: 'topographic', label: 'Topografisch' },
  { value: 'street', label: 'Straßenkarte (CyclOSM)' },
] as const;

export type MapViewMode = (typeof MAP_VIEW_OPTIONS)[number]['value'];

export const MAP_TILE_CONFIG: Record<
  MapViewMode,
  { url: string; attribution: string[]; maxZoom: number }
> = {
  topographic: {
    url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: [
      'Kartendaten: © OpenStreetMap-Mitwirkende, SRTM',
      'Kartendarstellung: © OpenTopoMap (CC-BY-SA)',
    ],
    maxZoom: 17,
  },
  street: {
    url: 'https://a.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png',
    attribution: [
      'Kartendaten: © OpenStreetMap-Mitwirkende',
      'Kartendarstellung: © CyclOSM / OSM France',
    ],
    maxZoom: 17,
  },
};
