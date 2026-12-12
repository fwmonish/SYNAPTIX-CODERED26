import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { getClusterColor, getEntityColor } from '../../theme/graphPalette';
import {
  buildHighlightedSegments,
  computeConstellationLayout,
} from './choreographyLayout';
import './TransformationChoreography.css';

interface StageDescriptor {
  index: number;
  code: string;
  title: string;
  subtitle: string;
  durationMs: number;
}

const STAGES: readonly StageDescriptor[] = [
  {
    index: 0,
    code: '01',
    title: 'Document Scan',
    subtitle: 'Indexed sentences and document bounds returned by the ingestion pipeline.',
    durationMs: 2400,
  },
  {
    index: 1,
    code: '02',
    title: 'Entity Discovery',
    subtitle: 'Canonical deduplicated entities mapped back to exact character offsets in the source text.',
    durationMs: 2800,
  },
  {
    index: 2,
    code: '03',
    title: 'Relationship Formation',
    subtitle: 'Direct syntactic predicates separated from lower-confidence sentence co-occurrence links.',
    durationMs: 2800,
  },
  {
    index: 3,
    code: '04',
    title: 'Cluster Assembly',
    subtitle: 'NetworkX modularity communities grouping related entities around central hubs.',
    durationMs: 2600,
  },
  {
    index: 4,
    code: '05',
    title: 'Universe Construction',
    subtitle: 'Projecting actual nodes, clusters, and relationships into a spatial constellation.',
    durationMs: 2800,
  },
  {
    index: 5,
    code: '06',
    title: 'Reveal',
    subtitle: 'Canonical knowledge graph ready for interactive inspection.',
    durationMs: 0,
  },
];

function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function TransformationChoreography() {
  const graph = useGraphStore((s) => s.graph);
  const stageIndex = useGraphStore((s) => s.choreographyStageIndex);
  const reducedMotion = useGraphStore((s) => s.reducedMotion);
  const setStageIndex = useGraphStore((s) => s.setChoreographyStageIndex);
  const skipChoreography = useGraphStore((s) => s.skipChoreography);
  const setReducedMotion = useGraphStore((s) => s.setReducedMotion);

  const [isPlaying, setIsPlaying] = useState(!reducedMotion);

  // Respect reduced-motion: disable autoplay when reducedMotion is active
  useEffect(() => {
    if (reducedMotion) {
      setIsPlaying(false);
    }
  }, [reducedMotion]);

  // Auto-advance timer across stages 0..4, stopping cleanly at Stage 6 (Reveal)
  useEffect(() => {
    if (!isPlaying || reducedMotion || stageIndex >= STAGES.length - 1) {
      return;
    }
    const timer = window.setTimeout(() => {
      setStageIndex(Math.min(STAGES.length - 1, stageIndex + 1));
    }, STAGES[stageIndex].durationMs);

    return () => window.clearTimeout(timer);
  }, [isPlaying, reducedMotion, stageIndex, setStageIndex]);

  // Keyboard shortcut: Escape skips immediately to workspace
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        skipChoreography();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [skipChoreography]);

  const sourceDoc = graph.sources[0];
  const wordCount = useMemo(
    () => (sourceDoc ? countWords(sourceDoc.text) : 0),
    [sourceDoc],
  );

  const stageTimingMap = useMemo(
    () => new Map(graph.pipelineStages.map((s) => [s.stage, s])),
    [graph.pipelineStages],
  );

  const nodeLabelById = useMemo(
    () => new Map(graph.nodes.map((n) => [n.id, n.label])),
    [graph.nodes],
  );

  const highlightedSegments = useMemo(
    () => buildHighlightedSegments(graph),
    [graph],
  );

  const constellation = useMemo(
    () => computeConstellationLayout(graph, 880, 350),
    [graph],
  );

  const currentStage = STAGES[stageIndex] ?? STAGES[0];
  const isEmptyGraph = graph.nodes.length === 0;

  const stageTransition = reducedMotion
    ? { initial: { opacity: 1 }, animate: { opacity: 1 }, exit: { opacity: 1 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: -10 },
        transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <div className="choreo-root" role="region" aria-label="Text-to-Universe Transformation Choreography">
      <header className="choreo-topbar">
        <div className="choreo-title-group">
          <span className="choreo-eyebrow">
            Text-to-Universe Synthesis · Post-Response Replay (
            {graph.engine.mode === 'backend_spacy'
              ? 'Live NLP Engine'
              : 'Offline Fallback'}
            )
          </span>
          <span className="choreo-doc-title">{graph.title}</span>
        </div>

        <div className="choreo-controls">
          <button
            type="button"
            className="icon-toggle-btn"
            onClick={() => {
              setStageIndex(0);
              setIsPlaying(!reducedMotion);
            }}
            title="Restart from Stage 1"
          >
            <RotateCcw size={13} />
            Restart
          </button>

          {stageIndex < STAGES.length - 1 && !reducedMotion && (
            <button
              type="button"
              className="icon-toggle-btn"
              onClick={() => setIsPlaying((p) => !p)}
              aria-pressed={!isPlaying}
            >
              {isPlaying ? <Pause size={13} /> : <Play size={13} />}
              {isPlaying ? 'Pause' : 'Resume'}
            </button>
          )}

          <button
            type="button"
            className={`icon-toggle-btn ${reducedMotion ? 'active' : ''}`}
            onClick={() => setReducedMotion(!reducedMotion)}
            aria-pressed={reducedMotion}
          >
            <Sparkles size={13} />
            {reducedMotion ? 'Reduced Motion' : 'Full Motion'}
          </button>

          <button
            type="button"
            className="btn-secondary"
            style={{ padding: '7px 14px', fontSize: 13 }}
            onClick={skipChoreography}
          >
            <SkipForward size={14} />
            Skip to Workspace
          </button>
        </div>
      </header>

      <main className="choreo-body">
        {/* 6-Stage Timeline Stepper */}
        <nav className="choreo-stepper" aria-label="Transformation stages">
          {STAGES.map((stage) => {
            const isActive = stage.index === stageIndex;
            const isDone = stage.index < stageIndex;
            return (
              <button
                key={stage.code}
                type="button"
                className={`choreo-step-btn ${isActive ? 'active' : ''} ${
                  isDone ? 'completed' : ''
                }`}
                onClick={() => {
                  setStageIndex(stage.index);
                  if (stage.index === STAGES.length - 1) setIsPlaying(false);
                }}
                aria-current={isActive ? 'step' : undefined}
              >
                <span className="choreo-step-num">STAGE {stage.code}</span>
                <span className="choreo-step-name">{stage.title}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Stage Viewport */}
        <section className="choreo-stage-card glass-panel-strong">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStage.index}
              {...stageTransition}
              style={{ display: 'flex', flexDirection: 'column', gap: 18, flex: 1 }}
            >
              {/* Stage Header */}
              <div className="choreo-stage-header">
                <div>
                  <h1 className="choreo-stage-heading">
                    {currentStage.code} · {currentStage.title}
                  </h1>
                  <p className="choreo-stage-desc">{currentStage.subtitle}</p>
                </div>

                {currentStage.index === 0 && stageTimingMap.get('document_scan') && (
                  <span className="choreo-timing-chip">
                    document_scan: {stageTimingMap.get('document_scan')!.itemCount} sentences ·{' '}
                    {stageTimingMap.get('document_scan')!.durationMs} ms
                  </span>
                )}
                {currentStage.index === 1 && stageTimingMap.get('entity_extract') && (
                  <span className="choreo-timing-chip">
                    entity_extract: {stageTimingMap.get('entity_extract')!.itemCount} entities ·{' '}
                    {stageTimingMap.get('entity_extract')!.durationMs} ms
                  </span>
                )}
                {currentStage.index === 2 && stageTimingMap.get('relation_form') && (
                  <span className="choreo-timing-chip">
                    relation_form: {stageTimingMap.get('relation_form')!.itemCount} edges ·{' '}
                    {stageTimingMap.get('relation_form')!.durationMs} ms
                  </span>
                )}
                {currentStage.index === 3 && stageTimingMap.get('cluster_assemble') && (
                  <span className="choreo-timing-chip">
                    cluster_assemble: {stageTimingMap.get('cluster_assemble')!.itemCount} clusters ·{' '}
                    {stageTimingMap.get('cluster_assemble')!.durationMs} ms
                  </span>
                )}
                {currentStage.index >= 4 && (
                  <span className="badge-unverified">
                    <ShieldAlert size={12} />
                    NLP Extracted · Unverified
                  </span>
                )}
              </div>

              {/* STAGE 1: DOCUMENT SCAN */}
              {currentStage.index === 0 && (
                <>
                  <div className="meta-strip">
                    <span>
                      Title: <strong>{graph.title}</strong>
                    </span>
                    <span>
                      Words: <strong>{wordCount.toLocaleString()}</strong>
                    </span>
                    <span>
                      Sentences: <strong>{sourceDoc?.sentences.length ?? 0}</strong>
                    </span>
                    <span>
                      Characters: <strong>{sourceDoc?.text.length.toLocaleString() ?? 0}</strong>
                    </span>
                  </div>

                  <div className="scan-frame">
                    {!reducedMotion && (
                      <motion.div
                        className="scan-beam"
                        initial={{ top: -48 }}
                        animate={{ top: '100%' }}
                        transition={{ duration: 2.1, ease: 'linear', repeat: Infinity }}
                        aria-hidden="true"
                      />
                    )}
                    <div className="scan-sentence-list">
                      {(sourceDoc?.sentences ?? []).slice(0, 12).map((sent, idx) => (
                        <motion.div
                          key={sent.id}
                          className="scan-sentence"
                          initial={reducedMotion ? false : { opacity: 0.25 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.25, delay: reducedMotion ? 0 : idx * 0.09 }}
                        >
                          <span className="scan-sentence-idx">
                            S{String(sent.index + 1).padStart(2, '0')}
                          </span>
                          <span>{sent.text}</span>
                        </motion.div>
                      ))}
                      {(sourceDoc?.sentences.length ?? 0) > 12 && (
                        <div className="mono-metric" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          + {(sourceDoc?.sentences.length ?? 0) - 12} additional indexed sentences
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* STAGE 2: ENTITY DISCOVERY */}
              {currentStage.index === 1 && (
                isEmptyGraph ? (
                  <p className="choreo-stage-desc">
                    No named entities or domain concepts were extracted from this document.
                  </p>
                ) : (
                  <div className="entity-stage-grid">
                    <div className="highlighted-doc-box">
                      {highlightedSegments.map((seg, i) =>
                        seg.entityId && seg.entityType ? (
                          <span
                            key={`${seg.entityId}-${i}`}
                            className="inline-entity-mark"
                            style={{
                              borderColor: `${getEntityColor(seg.entityType)}88`,
                              backgroundColor: `${getEntityColor(seg.entityType)}22`,
                            }}
                            title={`${seg.label} (${seg.entityType})`}
                          >
                            {seg.text}
                          </span>
                        ) : (
                          <span key={i}>{seg.text}</span>
                        ),
                      )}
                    </div>

                    <div className="discovered-entity-grid">
                      {graph.nodes.map((node, idx) => (
                        <motion.div
                          key={node.id}
                          className="discovered-entity-pill"
                          initial={reducedMotion ? false : { opacity: 0, scale: 0.92 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{
                            duration: 0.22,
                            delay: reducedMotion ? 0 : Math.min(idx * 0.04, 1.2),
                          }}
                        >
                          <span
                            className="entity-dot"
                            style={{ background: getEntityColor(node.type) }}
                          />
                          <span>{node.label}</span>
                          <span className="discovered-entity-type">{node.type}</span>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )
              )}

              {/* STAGE 3: RELATIONSHIP FORMATION */}
              {currentStage.index === 2 && (
                <>
                  <div className="relation-legend">
                    <span>
                      <span className="legend-line direct" />
                      Direct Predicate ({graph.analytics.directEdgeCount})
                    </span>
                    <span>
                      <span className="legend-line cooc" />
                      Sentence Co-occurrence ({graph.analytics.cooccurrenceEdgeCount})
                    </span>
                    <span className="badge-unverified">
                      <ShieldAlert size={11} />
                      All extracted links are unverified
                    </span>
                  </div>

                  {graph.edges.length === 0 ? (
                    <p className="choreo-stage-desc">
                      No relationships were formed between extracted entities in this document.
                    </p>
                  ) : (
                    <div className="relation-grid">
                      {graph.edges.slice(0, 18).map((edge, idx) => (
                        <motion.article
                          key={edge.id}
                          className={`relation-card ${edge.category}`}
                          initial={reducedMotion ? false : { opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            duration: 0.24,
                            delay: reducedMotion ? 0 : Math.min(idx * 0.05, 1.1),
                          }}
                        >
                          <div className="relation-endpoints">
                            <strong>{nodeLabelById.get(edge.source) ?? edge.source}</strong>
                            <span style={{ color: 'var(--text-muted)' }}>
                              {edge.directed ? '→' : '↔'}
                            </span>
                            <strong>{nodeLabelById.get(edge.target) ?? edge.target}</strong>
                          </div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                            <span
                              className={`edge-predicate ${
                                edge.category === 'cooccurrence' ? 'cooc' : ''
                              }`}
                            >
                              {edge.relation}
                            </span>
                            <span className="mono-metric" style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              {Math.round(edge.confidence * 100)}% · {edge.extractionMethod}
                            </span>
                          </div>
                          {edge.evidence[0] && (
                            <p className="relation-quote">“{edge.evidence[0].quote}”</p>
                          )}
                        </motion.article>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* STAGE 4: CLUSTER ASSEMBLY */}
              {currentStage.index === 3 && (
                graph.clusters.length === 0 ? (
                  <p className="choreo-stage-desc">
                    No communities could be assembled because no entities were extracted.
                  </p>
                ) : (
                  <div className="cluster-grid">
                    {graph.clusters.map((cluster, idx) => {
                      const clusterColor = getClusterColor(cluster.id);
                      return (
                        <motion.div
                          key={cluster.id}
                          className="cluster-pod"
                          style={{ borderTop: `2px solid ${clusterColor}` }}
                          initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.28,
                            delay: reducedMotion ? 0 : idx * 0.1,
                          }}
                        >
                          <div className="cluster-pod-head">
                            <span className="cluster-pod-title">
                              <span
                                className="entity-dot"
                                style={{ background: clusterColor }}
                              />
                              {cluster.label}
                            </span>
                            <span className="format-chip">{cluster.size} nodes</span>
                          </div>
                          <div className="cluster-member-list">
                            {cluster.nodeIds.map((nid) => (
                              <span key={nid} className="cluster-member-tag">
                                {nodeLabelById.get(nid) ?? nid}
                              </span>
                            ))}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )
              )}

              {/* STAGE 5 (UNIVERSE CONSTRUCTION) & STAGE 6 (REVEAL) */}
              {(currentStage.index === 4 || currentStage.index === 5) && (
                <>
                  <div className="constellation-viewport">
                    <svg
                      className="constellation-svg"
                      viewBox="0 0 880 350"
                      role="img"
                      aria-label={`Knowledge graph constellation with ${graph.analytics.nodeCount} entities and ${graph.analytics.edgeCount} relationships`}
                    >
                      {/* Cluster Constellation Halos */}
                      {constellation.halos.map((halo) => (
                        <g key={halo.id}>
                          <circle
                            cx={halo.cx}
                            cy={halo.cy}
                            r={halo.r}
                            fill={`${halo.color}0d`}
                            stroke={`${halo.color}38`}
                            strokeWidth={1}
                            strokeDasharray="4 4"
                          />
                          {currentStage.index === 5 && (
                            <text
                              x={halo.cx}
                              y={halo.cy - halo.r - 6}
                              textAnchor="middle"
                              fill={halo.color}
                              fontSize="10"
                              fontFamily="JetBrains Mono, monospace"
                              opacity={0.85}
                            >
                              {halo.label}
                            </text>
                          )}
                        </g>
                      ))}

                      {/* Actual Relationships */}
                      {graph.edges.map((edge, idx) => {
                        const s = constellation.points.get(edge.source);
                        const t = constellation.points.get(edge.target);
                        if (!s || !t) return null;
                        const isDirect = edge.category === 'direct';
                        return (
                          <motion.line
                            key={edge.id}
                            x1={s.x}
                            y1={s.y}
                            x2={t.x}
                            y2={t.y}
                            stroke={isDirect ? '#7dd3fc' : '#64748b'}
                            strokeWidth={isDirect ? 1.4 : 1}
                            strokeDasharray={isDirect ? undefined : '3 4'}
                            initial={
                              reducedMotion || currentStage.index === 5
                                ? { opacity: isDirect ? 0.6 : 0.28 }
                                : { opacity: 0 }
                            }
                            animate={{ opacity: isDirect ? 0.65 : 0.3 }}
                            transition={{
                              duration: 0.35,
                              delay: reducedMotion ? 0 : Math.min(idx * 0.02, 0.8),
                            }}
                          />
                        );
                      })}

                      {/* Actual Entities */}
                      {Array.from(constellation.points.values()).map((pt, idx) => (
                        <motion.g
                          key={pt.id}
                          initial={
                            reducedMotion || currentStage.index === 5
                              ? { opacity: 1, scale: 1 }
                              : { opacity: 0, scale: 0.4 }
                          }
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{
                            duration: 0.35,
                            delay: reducedMotion ? 0 : Math.min(idx * 0.03, 0.9),
                          }}
                        >
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={pt.radius + 4}
                            fill={`${pt.color}22`}
                          />
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={pt.radius}
                            fill={pt.color}
                            stroke="#050811"
                            strokeWidth={1.5}
                          />
                          {(pt.isHub || constellation.points.size <= 12) && (
                            <text
                              x={pt.x}
                              y={pt.y + pt.radius + 13}
                              textAnchor="middle"
                              fill="#edf4ff"
                              fontSize="10.5"
                              fontFamily="Inter, sans-serif"
                            >
                              {pt.label}
                            </text>
                          )}
                        </motion.g>
                      ))}
                    </svg>
                  </div>

                  {currentStage.index === 5 && (
                    <div className="reveal-stats-row">
                      <div className="reveal-stat-box">
                        <span className="metric-label">Entities</span>
                        <span className="metric-value">{graph.analytics.nodeCount}</span>
                      </div>
                      <div className="reveal-stat-box">
                        <span className="metric-label">Relationships</span>
                        <span className="metric-value">{graph.analytics.edgeCount}</span>
                      </div>
                      <div className="reveal-stat-box">
                        <span className="metric-label">Clusters</span>
                        <span className="metric-value">{graph.analytics.clusterCount}</span>
                      </div>
                      <div className="reveal-stat-box">
                        <span className="metric-label">Components</span>
                        <span className="metric-value">{graph.analytics.componentCount}</span>
                      </div>
                      <div className="reveal-stat-box">
                        <span className="metric-label">Density</span>
                        <span className="metric-value">{graph.analytics.density.toFixed(3)}</span>
                      </div>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          </AnimatePresence>

          {/* Footer Navigation */}
          <div className="choreo-footer">
            <div className="choreo-nav-group">
              <button
                type="button"
                className="btn-secondary"
                disabled={stageIndex === 0}
                onClick={() => {
                  setIsPlaying(false);
                  setStageIndex(Math.max(0, stageIndex - 1));
                }}
              >
                <ChevronLeft size={15} />
                Previous
              </button>

              {stageIndex < STAGES.length - 1 && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setIsPlaying(false);
                    setStageIndex(Math.min(STAGES.length - 1, stageIndex + 1));
                  }}
                >
                  Next Stage
                  <ChevronRight size={15} />
                </button>
              )}
            </div>

            <button
              type="button"
              className="btn-primary"
              onClick={skipChoreography}
            >
              {stageIndex === STAGES.length - 1
                ? 'Enter Knowledge Workspace'
                : 'Open Workspace Now'}
              <ArrowRight size={15} />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
