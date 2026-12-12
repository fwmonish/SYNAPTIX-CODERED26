import {
  ArrowLeft,
  BookOpen,
  Globe2,
  Network,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { EvidenceExplorer } from '../evidence/EvidenceExplorer';
import { GalaxyMode } from '../galaxy/GalaxyMode';
import { NetworkMode } from '../network/NetworkMode';
import './WorkspaceShell.css';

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
          >
            <ArrowLeft size={14} />
            New Ingestion
          </button>

          <div className="workspace-title-block">
            <span className="workspace-title">{graph.title}</span>
            <span className="workspace-meta">
              {graph.engine.mode} · {graph.analytics.nodeCount} entities ·{' '}
              {graph.analytics.edgeCount} edges · {graph.analytics.clusterCount} clusters
            </span>
          </div>
        </div>

        <div className="workspace-bar-right">
          <div className="view-mode-switch" role="group" aria-label="Graph view mode">
            <button
              type="button"
              className={`view-mode-btn ${viewMode === 'galaxy' ? 'active' : ''}`}
              onClick={() => setViewMode('galaxy')}
            >
              <Globe2 size={14} />
              Galaxy 3D
            </button>
            <button
              type="button"
              className={`view-mode-btn ${viewMode === 'network' ? 'active' : ''}`}
              onClick={() => setViewMode('network')}
            >
              <Network size={14} />
              Network 2D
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
            Evidence &amp; Path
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
          >
            <RotateCcw size={13} />
            Replay Synthesis
          </button>

          <button
            type="button"
            className={`icon-toggle-btn ${reducedMotion ? 'active' : ''}`}
            onClick={() => setReducedMotion(!reducedMotion)}
            aria-pressed={reducedMotion}
          >
            <Sparkles size={13} />
            {reducedMotion ? 'Reduced Motion' : 'Full Motion'}
          </button>
        </div>
      </header>

      {viewMode === 'galaxy' ? <GalaxyMode /> : <NetworkMode />}
      <EvidenceExplorer />
    </div>
  );
}
