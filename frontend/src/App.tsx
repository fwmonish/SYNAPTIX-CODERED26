import { lazy, Suspense, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { LandingExperience } from './components/landing/LandingExperience';
import { fetchHealth } from './services/api';
import { useGraphStore } from './store/useGraphStore';

const TransformationChoreography = lazy(() =>
  import('./components/choreography/TransformationChoreography').then((m) => ({
    default: m.TransformationChoreography,
  })),
);

const WorkspaceShell = lazy(() =>
  import('./components/workspace/WorkspaceShell').then((m) => ({
    default: m.WorkspaceShell,
  })),
);

function ViewLoader({ label }: { label: string }) {
  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        background: 'var(--bg-void)',
        color: 'var(--text-secondary)',
        fontSize: 13.5,
      }}
      role="status"
      aria-live="polite"
    >
      <Loader2 size={22} className="spin" style={{ color: 'var(--accent-cyan)' }} />
      <span>{label}</span>
    </div>
  );
}

export default function App() {
  const screen = useGraphStore((s) => s.screen);
  const choreographyActive = useGraphStore((s) => s.choreographyActive);
  const reducedMotion = useGraphStore((s) => s.reducedMotion);
  const setHealth = useGraphStore((s) => s.setHealth);

  useEffect(() => {
    document.documentElement.classList.toggle('reduced-motion', reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    let active = true;
    async function checkBackend() {
      try {
        const health = await fetchHealth();
        if (!active) return;
        setHealth(health, health.status === 'ok');
      } catch {
        if (!active) return;
        setHealth(null, false);
      }
    }
    void checkBackend();
    return () => {
      active = false;
    };
  }, [setHealth]);

  if (screen === 'landing') {
    return <LandingExperience />;
  }

  return (
    <Suspense
      fallback={
        <ViewLoader
          label={
            choreographyActive
              ? 'Preparing Text-to-Universe synthesis…'
              : 'Loading SYNAPTIX Workspace…'
          }
        />
      }
    >
      {choreographyActive ? <TransformationChoreography /> : <WorkspaceShell />}
    </Suspense>
  );
}
