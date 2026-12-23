import { HudOverlay } from '../components/HudOverlay';
import { SceneErrorBoundary } from '../components/SceneErrorBoundary';
import { SceneCanvas } from '../scene/core/SceneCanvas';
import { useAppStore } from '../stores/useAppStore';
import './App.css';

export function App() {
  const sceneMounted = useAppStore((state) => state.sceneMounted);

  return (
    <main className="coa-shell">
      <div className="coa-stage">
        {sceneMounted ? (
          <SceneErrorBoundary>
            <SceneCanvas />
          </SceneErrorBoundary>
        ) : (
          <div className="scene-fallback">
            <h2>3D Viewport Unmounted</h2>
            <p>
              WebGL canvas cleanly released. Use <strong>Mount 3D</strong> to
              reinitialize.
            </p>
          </div>
        )}
      </div>

      <HudOverlay />
    </main>
  );
}

export default App;
