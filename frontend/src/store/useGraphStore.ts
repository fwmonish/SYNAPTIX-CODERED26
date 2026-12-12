import { create } from 'zustand';
import { OFFLINE_SAMPLE_GRAPH } from '../data/sampleGraph';
import { ALL_ENTITY_TYPES } from '../theme/graphPalette';
import type {
  EntityType,
  HealthResponse,
  KnowledgeGraph,
  PathResponse,
} from '../types/graph';

export type AppScreen = 'landing' | 'workspace';
export type ViewMode = 'galaxy' | 'network';

export interface GraphFilters {
  searchQuery: string;
  activeEntityTypes: EntityType[];
  showCooccurrence: boolean;
  minConfidence: number;
  focusedClusterId: string | null;
}

export interface GraphStoreState {
  /* Canonical KnowledgeGraph — single source of truth */
  graph: KnowledgeGraph;
  health: HealthResponse | null;
  backendOnline: boolean;
  isLoading: boolean;
  error: string | null;

  /* Navigation & Visualization Mode */
  screen: AppScreen;
  viewMode: ViewMode;
  hasVisitedWorkspace: boolean;

  /* Transformation Choreography (6 truthful post-response stages) */
  choreographyActive: boolean;
  choreographyStageIndex: number;

  /* Synchronized Selection & Hover (preserved across mode switches) */
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  hoveredNodeId: string | null;
  hoveredEdgeId: string | null;

  /* Synchronized Filters & Search */
  filters: GraphFilters;

  /* Relationship Pathfinding */
  pathSourceNodeId: string | null;
  pathTargetNodeId: string | null;
  activePath: PathResponse | null;
  isComputingPath: boolean;

  /* Evidence Explorer Drawer */
  evidenceOpen: boolean;

  /* Performance & Accessibility Controls */
  reducedMotion: boolean;
  lowQuality: boolean;

  /* Actions */
  setHealth: (health: HealthResponse | null, online: boolean) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setScreen: (screen: AppScreen) => void;
  setViewMode: (mode: ViewMode) => void;

  loadGraph: (graph: KnowledgeGraph, options?: { runChoreography?: boolean }) => void;
  startChoreography: () => void;
  setChoreographyStageIndex: (index: number) => void;
  skipChoreography: () => void;

  selectNode: (nodeId: string | null, openEvidence?: boolean) => void;
  selectEdge: (edgeId: string | null, openEvidence?: boolean) => void;
  setHoveredNode: (nodeId: string | null) => void;
  setHoveredEdge: (edgeId: string | null) => void;
  clearSelection: () => void;

  setSearchQuery: (query: string) => void;
  toggleEntityType: (type: EntityType) => void;
  resetEntityTypes: () => void;
  setShowCooccurrence: (show: boolean) => void;
  setMinConfidence: (value: number) => void;
  setFocusedCluster: (clusterId: string | null) => void;
  resetFilters: () => void;

  setPathEndpoints: (sourceId: string | null, targetId: string | null) => void;
  setActivePath: (path: PathResponse | null) => void;
  setComputingPath: (computing: boolean) => void;
  clearPath: () => void;

  setEvidenceOpen: (open: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;
  setLowQuality: (low: boolean) => void;
}

const DEFAULT_FILTERS: GraphFilters = {
  searchQuery: '',
  activeEntityTypes: [...ALL_ENTITY_TYPES],
  showCooccurrence: true,
  minConfidence: 0,
  focusedClusterId: null,
};

const prefersReducedMotion =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const useGraphStore = create<GraphStoreState>((set) => ({
  graph: OFFLINE_SAMPLE_GRAPH,
  health: null,
  backendOnline: false,
  isLoading: false,
  error: null,

  screen: 'landing',
  viewMode: 'network',
  hasVisitedWorkspace: false,

  choreographyActive: false,
  choreographyStageIndex: 0,

  selectedNodeId: null,
  selectedEdgeId: null,
  hoveredNodeId: null,
  hoveredEdgeId: null,

  filters: { ...DEFAULT_FILTERS, activeEntityTypes: [...ALL_ENTITY_TYPES] },

  pathSourceNodeId: null,
  pathTargetNodeId: null,
  activePath: null,
  isComputingPath: false,

  evidenceOpen: false,

  reducedMotion: prefersReducedMotion,
  lowQuality: false,

  setHealth: (health, online) => set({ health, backendOnline: online }),
  setLoading: (isLoading) => set({ isLoading }),
  setError: (error) => set({ error }),
  setScreen: (screen) =>
    set((state) => ({
      screen,
      hasVisitedWorkspace:
        state.hasVisitedWorkspace || screen === 'workspace',
    })),
  setViewMode: (viewMode) => set({ viewMode }),

  loadGraph: (graph, options) =>
    set((state) => ({
      graph,
      hasVisitedWorkspace: true,
      error: null,
      selectedNodeId: null,
      selectedEdgeId: null,
      hoveredNodeId: null,
      hoveredEdgeId: null,
      pathSourceNodeId: null,
      pathTargetNodeId: null,
      activePath: null,
      evidenceOpen: false,
      filters: {
        ...DEFAULT_FILTERS,
        activeEntityTypes: [...ALL_ENTITY_TYPES],
      },
      choreographyActive:
        Boolean(options?.runChoreography) && !state.reducedMotion,
      choreographyStageIndex: 0,
    })),

  startChoreography: () =>
    set({
      choreographyActive: true,
      choreographyStageIndex: 0,
    }),

  setChoreographyStageIndex: (choreographyStageIndex) =>
    set({ choreographyStageIndex }),

  skipChoreography: () =>
    set({ choreographyActive: false, choreographyStageIndex: 5 }),

  selectNode: (nodeId, openEvidence = true) =>
    set({
      selectedNodeId: nodeId,
      selectedEdgeId: null,
      evidenceOpen: nodeId !== null ? openEvidence : false,
    }),

  selectEdge: (edgeId, openEvidence = true) =>
    set({
      selectedEdgeId: edgeId,
      selectedNodeId: null,
      evidenceOpen: edgeId !== null ? openEvidence : false,
    }),

  setHoveredNode: (hoveredNodeId) => set({ hoveredNodeId }),
  setHoveredEdge: (hoveredEdgeId) => set({ hoveredEdgeId }),

  clearSelection: () =>
    set({
      selectedNodeId: null,
      selectedEdgeId: null,
      evidenceOpen: false,
    }),

  setSearchQuery: (searchQuery) =>
    set((state) => ({ filters: { ...state.filters, searchQuery } })),

  toggleEntityType: (type) =>
    set((state) => {
      const exists = state.filters.activeEntityTypes.includes(type);
      const next = exists
        ? state.filters.activeEntityTypes.filter((t) => t !== type)
        : [...state.filters.activeEntityTypes, type];
      return { filters: { ...state.filters, activeEntityTypes: next } };
    }),

  resetEntityTypes: () =>
    set((state) => ({
      filters: { ...state.filters, activeEntityTypes: [...ALL_ENTITY_TYPES] },
    })),

  setShowCooccurrence: (showCooccurrence) =>
    set((state) => ({ filters: { ...state.filters, showCooccurrence } })),

  setMinConfidence: (minConfidence) =>
    set((state) => ({ filters: { ...state.filters, minConfidence } })),

  setFocusedCluster: (focusedClusterId) =>
    set((state) => ({ filters: { ...state.filters, focusedClusterId } })),

  resetFilters: () =>
    set({
      filters: { ...DEFAULT_FILTERS, activeEntityTypes: [...ALL_ENTITY_TYPES] },
    }),

  setPathEndpoints: (pathSourceNodeId, pathTargetNodeId) =>
    set({ pathSourceNodeId, pathTargetNodeId }),

  setActivePath: (activePath) => set({ activePath }),
  setComputingPath: (isComputingPath) => set({ isComputingPath }),

  clearPath: () =>
    set({
      pathSourceNodeId: null,
      pathTargetNodeId: null,
      activePath: null,
      isComputingPath: false,
    }),

  setEvidenceOpen: (evidenceOpen) => set({ evidenceOpen }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setLowQuality: (lowQuality) => set({ lowQuality }),
}));
