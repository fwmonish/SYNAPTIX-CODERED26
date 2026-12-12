import type { EntityType, RelationshipCategory } from '../types/graph';

export const ENTITY_TYPE_COLORS: Record<EntityType, string> = {
  Person: '#38bdf8',
  Organisation: '#a78bfa',
  Concept: '#34d399',
  Place: '#fbbf24',
  Technology: '#60a5fa',
  Event: '#fb7185',
  Other: '#94a3b8',
};

export const ALL_ENTITY_TYPES: EntityType[] = [
  'Person',
  'Organisation',
  'Concept',
  'Place',
  'Technology',
  'Event',
  'Other',
];

/**
 * Distinct constellation palette shared across Galaxy Mode (3D),
 * Network Mode (2D), and Cluster Inspector badges.
 */
export const CLUSTER_COLORS: readonly string[] = [
  '#38bdf8', // Electric Cyan
  '#a78bfa', // Nebula Violet
  '#34d399', // Bio Emerald
  '#fbbf24', // Solar Amber
  '#fb7185', // Crimson Pulse
  '#60a5fa', // Cobalt Beam
  '#2dd4bf', // Deep Teal
  '#f472b6', // Astral Rose
];

export const EDGE_STYLE_TOKENS: Record<
  RelationshipCategory,
  { color: string; opacity: number; dashed: boolean; label: string }
> = {
  direct: {
    color: '#7dd3fc',
    opacity: 0.72,
    dashed: false,
    label: 'Direct Relation',
  },
  cooccurrence: {
    color: '#64748b',
    opacity: 0.36,
    dashed: true,
    label: 'Sentence Co-occurrence',
  },
};

export function getEntityColor(type: EntityType): string {
  return ENTITY_TYPE_COLORS[type] ?? ENTITY_TYPE_COLORS.Other;
}

export function getClusterColor(clusterId: string): string {
  const match = /cluster_(\d+)/.exec(clusterId);
  const idx = match ? Number.parseInt(match[1], 10) : 0;
  return CLUSTER_COLORS[Math.abs(idx) % CLUSTER_COLORS.length];
}
