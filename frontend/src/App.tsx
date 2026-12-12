import { useEffect } from 'react';
import { TransformationChoreography } from './components/choreography/TransformationChoreography';
import { LandingExperience } from './components/landing/LandingExperience';
import { WorkspaceShell } from './components/workspace/WorkspaceShell';
import { fetchHealth } from './services/api';
import { useGraphStore } from './store/useGraphStore';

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

  return choreographyActive ? <TransformationChoreography /> : <WorkspaceShell />;
}
