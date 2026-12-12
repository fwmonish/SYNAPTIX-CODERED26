from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator

EntityType = Literal[
    "Person",
    "Organisation",
    "Concept",
    "Place",
    "Technology",
    "Event",
    "Other",
]

ExtractionMethod = Literal[
    "dependency_svo",
    "prepositional_pattern",
    "sentence_cooccurrence",
]

RelationshipCategory = Literal["direct", "cooccurrence"]

PipelineStageName = Literal[
    "document_scan",
    "entity_highlight",
    "entity_extract",
    "relation_form",
    "cluster_assemble",
]


class SentenceRecord(BaseModel):
    id: str
    index: int
    text: str
    startChar: int
    endChar: int


class SourceDocument(BaseModel):
    id: str
    title: str
    text: str
    sentences: list[SentenceRecord] = Field(default_factory=list)


class EntityMention(BaseModel):
    sourceId: str
    sentenceId: str
    surfaceForm: str
    startChar: int
    endChar: int


class NodeMetrics(BaseModel):
    degree: int = 0
    weightedDegree: float = 0.0
    betweenness: float = 0.0
    pageRank: float = 0.0


class GraphNode(BaseModel):
    id: str
    label: str
    canonicalKey: str
    aliases: list[str] = Field(default_factory=list)
    type: EntityType
    salience: float = Field(ge=0.0, le=1.0)
    mentionCount: int = Field(ge=1)
    clusterId: str = "cluster_0"
    metrics: NodeMetrics = Field(default_factory=NodeMetrics)
    mentions: list[EntityMention] = Field(default_factory=list)


class RelationshipEvidence(BaseModel):
    sourceId: str
    sentenceId: str
    sentenceIndex: int
    quote: str
    startChar: int
    endChar: int
    method: ExtractionMethod
    confidence: float = Field(ge=0.0, le=1.0)
    rawPredicate: str


class GraphEdge(BaseModel):
    id: str
    source: str
    target: str
    relation: str
    category: RelationshipCategory
    extractionMethod: ExtractionMethod
    directed: bool
    weight: int = Field(ge=1)
    confidence: float = Field(ge=0.0, le=1.0)
    verified: bool = False
    evidence: list[RelationshipEvidence] = Field(default_factory=list)


class GraphCluster(BaseModel):
    id: str
    label: str
    nodeIds: list[str] = Field(default_factory=list)
    size: int = 0


class HubSummary(BaseModel):
    nodeId: str
    label: str
    degree: int
    pageRank: float


class GraphAnalytics(BaseModel):
    nodeCount: int
    edgeCount: int
    directEdgeCount: int
    cooccurrenceEdgeCount: int
    density: float
    componentCount: int
    clusterCount: int
    topHubs: list[HubSummary] = Field(default_factory=list)
    typeDistribution: dict[EntityType, int]


class TransformationStageMeta(BaseModel):
    stage: PipelineStageName
    durationMs: float
    itemCount: int


class EngineMetadata(BaseModel):
    nlp: str
    graph: str
    mode: Literal["backend_spacy", "offline_fallback"] = "backend_spacy"


class KnowledgeGraph(BaseModel):
    schemaVersion: str = "1.0.0"
    id: str
    title: str
    generatedAt: str
    engine: EngineMetadata
    sources: list[SourceDocument] = Field(default_factory=list)
    nodes: list[GraphNode] = Field(default_factory=list)
    edges: list[GraphEdge] = Field(default_factory=list)
    clusters: list[GraphCluster] = Field(default_factory=list)
    analytics: GraphAnalytics
    pipelineStages: list[TransformationStageMeta] = Field(default_factory=list)


class IngestRequest(BaseModel):
    title: str = Field(default="Untitled Intelligence Note", max_length=200)
    text: str = Field(min_length=1, max_length=50000)
    maxEntities: int = Field(default=60, ge=5, le=150)
    includeCooccurrence: bool = True


class PathRequest(BaseModel):
    graph: KnowledgeGraph
    sourceNodeId: str = Field(min_length=1, max_length=128)
    targetNodeId: str = Field(min_length=1, max_length=128)

    @field_validator("graph")
    @classmethod
    def validate_graph_auxiliary_bounds(cls, value: KnowledgeGraph) -> KnowledgeGraph:
        if len(value.sources) > 20:
            raise ValueError("Graph contains too many source documents for pathfinding.")
        if len(value.clusters) > 250:
            raise ValueError("Graph contains too many clusters for pathfinding.")
        if len(value.pipelineStages) > 20:
            raise ValueError("Graph contains too many pipeline stage entries.")
        return value


class PathResponse(BaseModel):
    found: bool
    sourceNodeId: str
    targetNodeId: str
    nodeIds: list[str] = Field(default_factory=list)
    edgeIds: list[str] = Field(default_factory=list)
    hops: int = 0
    totalConfidence: float = 0.0
    message: str | None = None


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: str
    spacyModel: str
    spacyLoaded: bool
    networkxVersion: str
