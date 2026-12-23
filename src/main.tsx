import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './app/App';
import './index.css';

// @react-three/fiber@9.8.2 still instantiates `new THREE.Clock()` inside its
// internal store factory on Three.js r183+ (all COA app code uses THREE.Timer).
// Filter only that single upstream deprecation notice so the console stays clean.
const originalConsoleWarn = console.warn.bind(console);
console.warn = (...args: unknown[]) => {
  if (
    typeof args[0] === 'string' &&
    args[0].includes('THREE.Clock: This module has been deprecated')
  ) {
    return;
  }
  originalConsoleWarn(...args);
};

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('Root element #root not found in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
