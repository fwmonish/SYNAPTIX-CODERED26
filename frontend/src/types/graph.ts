export type EntityType =
  | 'Person'
  | 'Organisation'
  | 'Concept'
  | 'Place'
  | 'Technology'
  | 'Event'
  | 'Other';

export type ExtractionMethod =
  | 'dependency_svo'
  | 'prepositional_pattern'
  | 'sentence_cooccurrence';

export type RelationshipCategory = 'direct' | 'cooccurrence';

export type PipelineStageName =
  | 'document_scan'
  | 'entity_highlight'
  | 'entity_extract'
  | 'relation_form'
  | 'cluster_assemble';

export interface SentenceRecord {
  id: string;
  index: number;
  text: string;
  startChar: number;
  endChar: number;
}

export interface SourceDocument {
  id: string;
  title: string;
  text: string;
  sentences: SentenceRecord[];
}

export interface EntityMention {
  sourceId: string;
  sentenceId: string;
  surfaceForm: string;
  startChar: number;
  endChar: number;
}

export interface NodeMetrics {
  degree: number;
  weightedDegree: number;
  betweenness: number;
  pageRank: number;
}

export interface GraphNode {
  id: string;
  label: string;
  canonicalKey: string;
  aliases: string[];
  type: EntityType;
  salience: number;
  mentionCount: number;
  clusterId: string;
  metrics: NodeMetrics;
  mentions: EntityMention[];
}

export interface RelationshipEvidence {
  sourceId: string;
  sentenceId: string;
  sentenceIndex: number;
  quote: string;
  startChar: number;
  endChar: number;
  method: ExtractionMethod;
  confidence: number;
  rawPredicate: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  relation: string;
  category: RelationshipCategory;
  extractionMethod: ExtractionMethod;
  directed: boolean;
  weight: number;
  confidence: number;
  verified: boolean;
  evidence: RelationshipEvidence[];
}

export interface GraphCluster {
  id: string;
  label: string;
  nodeIds: string[];
  size: number;
}

export interface HubSummary {
  nodeId: string;
  label: string;
  degree: number;
  pageRank: number;
}

export interface GraphAnalytics {
  nodeCount: number;
  edgeCount: number;
  directEdgeCount: number;
  cooccurrenceEdgeCount: number;
  density: number;
  componentCount: number;
  clusterCount: number;
  topHubs: HubSummary[];
  typeDistribution: Record<EntityType, number>;
}

export interface TransformationStageMeta {
  stage: PipelineStageName;
  durationMs: number;
  itemCount: number;
}

export interface EngineMetadata {
  nlp: string;
  graph: string;
  mode: 'backend_spacy' | 'offline_fallback';
}

export interface KnowledgeGraph {
  schemaVersion: string;
  id: string;
  title: string;
  generatedAt: string;
  engine: EngineMetadata;
  sources: SourceDocument[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  clusters: GraphCluster[];
  analytics: GraphAnalytics;
  pipelineStages: TransformationStageMeta[];
}

export interface IngestRequest {
  title?: string;
  text: string;
  maxEntities?: number;
  includeCooccurrence?: boolean;
}

export interface PathRequest {
  graph: KnowledgeGraph;
  sourceNodeId: string;
  targetNodeId: string;
}

export interface PathResponse {
  found: boolean;
  sourceNodeId: string;
  targetNodeId: string;
  nodeIds: string[];
  edgeIds: string[];
  hops: number;
  totalConfidence: number;
  message?: string | null;
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  spacyModel: string;
  spacyLoaded: boolean;
  networkxVersion: string;
}
