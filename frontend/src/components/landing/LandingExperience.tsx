import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowRight, Compass, Sparkles } from 'lucide-react';
import { OFFLINE_SAMPLE_GRAPH } from '../../data/sampleGraph';
import { fetchSampleGraph } from '../../services/api';
import { useGraphStore } from '../../store/useGraphStore';
import { IngestionWorkspace } from './IngestionWorkspace';
import './LandingExperience.css';

export function LandingExperience() {
  const health = useGraphStore((s) => s.health);
  const backendOnline = useGraphStore((s) => s.backendOnline);
  const hasVisitedWorkspace = useGraphStore((s) => s.hasVisitedWorkspace);
  const activeGraphTitle = useGraphStore((s) => s.graph.title);
  const isLoading = useGraphStore((s) => s.isLoading);
  const reducedMotion = useGraphStore((s) => s.reducedMotion);
  const setReducedMotion = useGraphStore((s) => s.setReducedMotion);
  const setLoading = useGraphStore((s) => s.setLoading);
  const setError = useGraphStore((s) => s.setError);
  const loadGraph = useGraphStore((s) => s.loadGraph);
  const setScreen = useGraphStore((s) => s.setScreen);

  async function handleQuickExplore() {
    setError(null);
    setLoading(true);
    try {
      const graph = await fetchSampleGraph('computing_pioneers');
      loadGraph(graph, { runChoreography: true });
      setScreen('workspace');
    } catch {
      loadGraph(OFFLINE_SAMPLE_GRAPH, { runChoreography: true });
      setScreen('workspace');
    } finally {
      setLoading(false);
    }
  }

  const motionProps = reducedMotion
    ? {}
    : {
        initial: { opacity: 0, y: 18 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.52, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <div className="landing-root">
      <div className="landing-grid-overlay" aria-hidden="true" />

      <header className="landing-nav">
        <div className="brand-lockup">
          <span className="brand-orb" aria-hidden="true" />
          <span className="brand-name">SYNAPTIX</span>
          <span className="brand-tag">CODERED &apos;26</span>
        </div>

        <div className="nav-actions">
          {hasVisitedWorkspace && (
            <button
              type="button"
              className="icon-toggle-btn active"
              onClick={() => setScreen('workspace')}
              title={`Return to "${activeGraphTitle}"`}
            >
              <span>Return to Active Graph</span>
              <ArrowRight size={13} />
            </button>
          )}

          <div className="status-pill" title="Backend NLP & Graph Engine Status">
            <span
              className={`status-dot ${backendOnline ? 'online' : 'offline'}`}
              aria-hidden="true"
            />
            <span>
              {backendOnline && health
                ? `${health.spacyModel} · nx ${health.networkxVersion}`
                : 'Offline fallback ready'}
            </span>
          </div>

          <button
            type="button"
            className={`icon-toggle-btn ${reducedMotion ? 'active' : ''}`}
            onClick={() => setReducedMotion(!reducedMotion)}
            aria-pressed={reducedMotion}
          >
            <Sparkles size={13} />
            {reducedMotion ? 'Motion: Reduced' : 'Motion: Full'}
          </button>
        </div>
      </header>

      <main className="landing-main">
        <motion.section className="hero-column" {...motionProps}>
          <div className="hero-eyebrow">
            <span>Evidence-Backed Knowledge Cartography</span>
          </div>

          <h1 className="hero-title">
            Turn Unstructured Text into an{' '}
            <span className="hero-title-accent">Explorable Universe.</span>
          </h1>

          <p className="hero-subtitle">
            SYNAPTIX extracts deduplicated entities, dependency relationships, and
            modularity communities from raw documents—preserving every sentence quote
            and character offset for verifiable graph exploration.
          </p>

          <div className="hero-cta-row">
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                const el = document.getElementById('ingest-text-area');
                if (el) {
                  el.focus();
                } else {
                  document
                    .getElementById('ingestion-workspace')
                    ?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
                }
              }}
            >
              Begin Ingestion
              <ArrowDownRight size={16} />
            </button>

            <button
              type="button"
              className="btn-secondary"
              disabled={isLoading}
              onClick={() => void handleQuickExplore()}
            >
              <Compass size={16} />
              {backendOnline ? 'Explore Computing Pioneers' : 'Launch Offline Sample'}
            </button>
          </div>

          <div className="pillar-list">
            <div className="pillar-item">
              <span className="pillar-index">01</span>
              <div>
                <div className="pillar-title">One Canonical Knowledge Graph</div>
                <p className="pillar-desc">
                  Galaxy Mode (3D) and Network Mode (2D) project the exact same
                  deduplicated nodes, edges, clusters, and NetworkX centrality metrics.
                </p>
              </div>
            </div>

            <div className="pillar-item">
              <span className="pillar-index">02</span>
              <div>
                <div className="pillar-title">Traceable Source Evidence</div>
                <p className="pillar-desc">
                  Every relationship distinguishes direct syntactic predicates from
                  sentence co-occurrence, retaining source quotes and unverified status.
                </p>
              </div>
            </div>

            <div className="pillar-item">
              <span className="pillar-index">03</span>
              <div>
                <div className="pillar-title">Multi-Format Document Ingestion</div>
                <p className="pillar-desc">
                  Ingest pasted text, Markdown, plain text, or PDF briefings directly
                  into the deterministic spaCy + NetworkX intelligence pipeline.
                </p>
              </div>
            </div>
          </div>
        </motion.section>

        <motion.div
          {...(reducedMotion
            ? {}
            : {
                initial: { opacity: 0, y: 22 },
                animate: { opacity: 1, y: 0 },
                transition: {
                  duration: 0.58,
                  delay: 0.08,
                  ease: [0.22, 1, 0.36, 1] as const,
                },
              })}
        >
          <IngestionWorkspace />
        </motion.div>
      </main>
    </div>
  );
}
