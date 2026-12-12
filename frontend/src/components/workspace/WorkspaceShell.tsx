import { lazy, Suspense } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Globe2,
  Loader2,
  Network,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { EvidenceExplorer } from '../evidence/EvidenceExplorer';
import './WorkspaceShell.css';

const NetworkMode = lazy(() =>
  import('../network/NetworkMode').then((m) => ({ default: m.NetworkMode })),
);

const GalaxyMode = lazy(() =>
  import('../galaxy/GalaxyMode').then((m) => ({ default: m.GalaxyMode })),
);

function CanvasLoader({ mode }: { mode: 'galaxy' | 'network' }) {
  return (
    <div className="workspace-loader" role="status" aria-live="polite">
      <Loader2 size={22} className="spin" style={{ color: 'var(--accent-cyan)' }} />
      <span>
        {mode === 'galaxy'
          ? 'Initializing 3D Galaxy Universe…'
          : 'Initializing 2D Network Canvas…'}
      </span>
    </div>
  );
}

export function WorkspaceShell() {
  const graph = useGraphStore((s) => s.graph);
  const viewMode = useGraphStore((s) => s.viewMode);
  const reducedMotion = useGraphStore((s) => s.reducedMotion);
  const evidenceOpen = useGraphStore((s) => s.evidenceOpen);
  const activePath = useGraphStore((s) => s.activePath);
  const setScreen = useGraphStore((s) => s.setScreen);
  const setViewMode = useGraphStore((s) => s.setViewMode);
  const setReducedMotion = useGraphStore((s) => s.setReducedMotion);
  const setEvidenceOpen = useGraphStore((s) => s.setEvidenceOpen);
  const startChoreography = useGraphStore((s) => s.startChoreography);

  return (
    <div className="workspace-root">
      <header className="workspace-bar">
        <div className="workspace-bar-left">
          <button
            type="button"
            className="icon-toggle-btn"
            onClick={() => setScreen('landing')}
            aria-label="Return to ingestion workspace"
          >
            <ArrowLeft size={14} />
            <span className="hide-xs">New Ingestion</span>
          </button>

          <div className="workspace-title-block">
            <span className="workspace-title">{graph.title}</span>
            <span className="workspace-meta">
              {graph.engine.mode === 'backend_spacy'
                ? 'Live NLP Engine'
                : 'Offline Fallback'}{' '}
              · {graph.analytics.nodeCount} entities · {graph.analytics.edgeCount}{' '}
              edges · {graph.analytics.clusterCount} clusters
            </span>
          </div>
        </div>

        <div className="workspace-bar-right">
          <div className="view-mode-switch" role="group" aria-label="Graph view mode">
            <button
              type="button"
              className={`view-mode-btn ${viewMode === 'galaxy' ? 'active' : ''}`}
              onClick={() => setViewMode('galaxy')}
              aria-pressed={viewMode === 'galaxy'}
            >
              <Globe2 size={14} />
              <span>Galaxy 3D</span>
            </button>
            <button
              type="button"
              className={`view-mode-btn ${viewMode === 'network' ? 'active' : ''}`}
              onClick={() => setViewMode('network')}
              aria-pressed={viewMode === 'network'}
            >
              <Network size={14} />
              <span>Network 2D</span>
            </button>
          </div>

          <button
            type="button"
            className={`icon-toggle-btn ${evidenceOpen ? 'active' : ''}`}
            onClick={() => setEvidenceOpen(!evidenceOpen)}
            aria-pressed={evidenceOpen}
            title="Open Evidence Explorer, Source Text, and Shortest Path"
          >
            <BookOpen size={13} />
            <span className="hide-sm">Evidence &amp; Path</span>
            {activePath?.found && (
              <span
                className="entity-dot"
                style={{ background: 'var(--accent-amber)', width: 6, height: 6 }}
              />
            )}
          </button>

          <button
            type="button"
            className="icon-toggle-btn"
            onClick={startChoreography}
            title="Replay 6-stage Text-to-Universe choreography"
            aria-label="Replay synthesis choreography"
          >
            <RotateCcw size={13} />
            <span className="hide-md">Replay Synthesis</span>
          </button>

          <button
            type="button"
            className={`icon-toggle-btn ${reducedMotion ? 'active' : ''}`}
            onClick={() => setReducedMotion(!reducedMotion)}
            aria-pressed={reducedMotion}
            aria-label={reducedMotion ? 'Disable reduced motion' : 'Enable reduced motion'}
          >
            <Sparkles size={13} />
            <span className="hide-md">
              {reducedMotion ? 'Reduced Motion' : 'Full Motion'}
            </span>
          </button>
        </div>
      </header>

      <div className={`workspace-viewport ${evidenceOpen ? 'evidence-open' : ''}`}>
        <ErrorBoundary
          key={viewMode}
          fallbackTitle={
            viewMode === 'galaxy'
              ? 'Galaxy 3D Renderer Interrupted'
              : 'Network 2D Renderer Interrupted'
          }
          onFallbackAction={() =>
            setViewMode(viewMode === 'galaxy' ? 'network' : 'galaxy')
          }
          fallbackActionLabel={
            viewMode === 'galaxy'
              ? 'Switch to Network 2D'
              : 'Switch to Galaxy 3D'
          }
        >
          <Suspense fallback={<CanvasLoader mode={viewMode} />}>
            {viewMode === 'galaxy' ? <GalaxyMode /> : <NetworkMode />}
          </Suspense>
        </ErrorBoundary>

        <EvidenceExplorer />
      </div>
    </div>
  );
}
