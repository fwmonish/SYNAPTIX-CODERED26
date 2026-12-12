import { useEffect, useState } from 'react';
import { OFFLINE_SAMPLE_GRAPH } from './data/sampleGraph';
import { fetchHealth, fetchSampleGraph } from './services/api';
import type { HealthResponse, KnowledgeGraph } from './types/graph';

export default function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [graph, setGraph] = useState<KnowledgeGraph>(OFFLINE_SAMPLE_GRAPH);
  const [modeNote, setModeNote] = useState<string>('Checking backend...');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [h, g] = await Promise.all([fetchHealth(), fetchSampleGraph()]);
        if (!active) return;
        setHealth(h);
        setGraph(g);
        setModeNote(`Connected (${h.spacyModel}, NetworkX ${h.networkxVersion})`);
      } catch {
        if (!active) return;
        setGraph(OFFLINE_SAMPLE_GRAPH);
        setModeNote('Offline fallback dataset active');
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <main style={{ maxWidth: 880, margin: '48px auto', padding: '0 24px' }}>
      <h1 style={{ letterSpacing: '0.18em', fontSize: 20 }}>SYNAPTIX — PHASE 1 FOUNDATION</h1>
      <p style={{ color: '#8ea1bf', fontSize: 14 }}>
        Canonical schema, FastAPI + spaCy + NetworkX engine, and offline sample contract ready.
      </p>
      <section
        style={{
          marginTop: 24,
          padding: 20,
          borderRadius: 12,
          border: '1px solid #1c2b42',
          background: '#0c1220',
        }}
      >
        <div>
          <strong>Status:</strong> {modeNote}
        </div>
        <div style={{ marginTop: 8 }}>
          <strong>Active Graph:</strong> {graph.title} ({graph.analytics.nodeCount} entities,{' '}
          {graph.analytics.edgeCount} relationships, {graph.analytics.clusterCount} clusters)
        </div>
        {health && (
          <div style={{ marginTop: 8, color: '#6be0a4', fontSize: 13 }}>
            Health: {health.status} · spaCy loaded: {String(health.spacyLoaded)}
          </div>
        )}
      </section>
    </main>
  );
}
