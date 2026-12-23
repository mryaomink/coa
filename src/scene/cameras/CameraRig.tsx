import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useAppStore } from '../../stores/useAppStore';
import { useCameraStore } from '../../stores/useCameraStore';
import {
  CAMERA_PRESETS,
  CAMERA_PRESET_ORDER,
} from '../visual/visualTokens';
import {
  clampTargetInPlace,
  constrainCameraPositionInPlace,
} from './cameraBounds';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

/**
 * Smooth, responsive Camera & Interaction Rig:
 * - Natural inertial OrbitControls (tuned damping, rotate, pan & zoom speeds)
 * - Velocity-damped WASD / Arrow horizontal panning (no harsh start/stop)
 * - Smooth exponential guided camera flights to presets, POIs, Tugu 360° & ad slots
 * - Yields immediately whenever the user interacts (mouse, touch, wheel, or keys)
 * - Zero React/Zustand churn per frame (100% Three.js refs inside useFrame)
 */
export function CameraRig() {
  const cameraPreset = useAppStore((s) => s.cameraPreset);
  const cameraTransitionNonce = useAppStore((s) => s.cameraTransitionNonce);
  const guidedRequest = useCameraStore((s) => s.guidedRequest);
  const { camera } = useThree();

  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const desiredPosRef = useRef(new THREE.Vector3());
  const desiredTargetRef = useRef(new THREE.Vector3());
  const introStartPosRef = useRef(new THREE.Vector3());
  const introElapsedRef = useRef(0);
  const isTransitioningRef = useRef(false);
  const isIntroRef = useRef(false);
  const initializedRef = useRef(false);

  // Zero-allocation scratch vectors + velocity state for silky keyboard pan
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const panVelocityRef = useRef(new THREE.Vector3());
  const forwardVecRef = useRef(new THREE.Vector3());
  const rightVecRef = useRef(new THREE.Vector3());
  const wishDirRef = useRef(new THREE.Vector3());
  const upVecRef = useRef(new THREE.Vector3(0, 1, 0));

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset];
    desiredPosRef.current.set(...preset.position);
    desiredTargetRef.current.set(...preset.target);

    if (!initializedRef.current) {
      initializedRef.current = true;
      const reducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (controlsRef.current) {
        controlsRef.current.target.copy(desiredTargetRef.current);
      }

      if (reducedMotion) {
        camera.position.copy(desiredPosRef.current);
        if (controlsRef.current) {
          controlsRef.current.update();
        } else {
          camera.lookAt(desiredTargetRef.current);
        }
        isTransitioningRef.current = false;
        isIntroRef.current = false;
        return;
      }

      // Cinematic establishing pull-back: start slightly further out & higher,
      // then ease into the hero composition (interruptible by any input).
      introStartPosRef.current
        .copy(desiredPosRef.current)
        .sub(desiredTargetRef.current)
        .multiplyScalar(1.32)
        .add(desiredTargetRef.current);
      introStartPosRef.current.y += 5.5;
      constrainCameraPositionInPlace(introStartPosRef.current);
      camera.position.copy(introStartPosRef.current);
      introElapsedRef.current = 0;
      isIntroRef.current = true;
      isTransitioningRef.current = true;
      if (controlsRef.current) {
        controlsRef.current.update();
      } else {
        camera.lookAt(desiredTargetRef.current);
      }
      return;
    }

    panVelocityRef.current.set(0, 0, 0);
    isIntroRef.current = false;
    isTransitioningRef.current = true;
  }, [camera, cameraPreset, cameraTransitionNonce]);

  useEffect(() => {
    if (import.meta.env.DEV) {
      (window as unknown as Record<string, unknown>).__COA_CONTROLS__ = controlsRef.current;
    }
  });

  useEffect(() => {
    if (!guidedRequest) {
      return;
    }
    desiredPosRef.current.set(...guidedRequest.position);
    desiredTargetRef.current.set(...guidedRequest.target);
    constrainCameraPositionInPlace(desiredPosRef.current);
    clampTargetInPlace(desiredTargetRef.current);
    panVelocityRef.current.set(0, 0, 0);
    isIntroRef.current = false;
    isTransitioningRef.current = true;
  }, [guidedRequest]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        isTypingTarget(event.target) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      ) {
        return;
      }
      const key = event.key.toLowerCase();
      if (
        key === 'w' ||
        key === 'a' ||
        key === 's' ||
        key === 'd' ||
        key === 'arrowup' ||
        key === 'arrowdown' ||
        key === 'arrowleft' ||
        key === 'arrowright'
      ) {
        pressedKeysRef.current.add(key);
        isIntroRef.current = false;
        isTransitioningRef.current = false;
        return;
      }

      if (key >= '1' && key <= '4') {
        const idx = Number(key) - 1;
        const presetId = CAMERA_PRESET_ORDER[idx];
        if (presetId) {
          useAppStore.getState().setCameraPreset(presetId);
        }
      } else if (key === 'f') {
        useCameraStore.getState().focusSelectedEntity();
      } else if (key === 'escape') {
        useCameraStore.getState().clearSelection();
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      pressedKeysRef.current.delete(event.key.toLowerCase());
    };

    const onBlur = () => {
      pressedKeysRef.current.clear();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    const safeDelta = Math.min(delta, 0.05);

    // 1. Cinematic ease-in intro (2.8s cubic ease-out) or silky guided flight
    if (isTransitioningRef.current) {
      if (isIntroRef.current) {
        introElapsedRef.current += safeDelta;
        const t = Math.min(introElapsedRef.current / 2.8, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        camera.position.lerpVectors(
          introStartPosRef.current,
          desiredPosRef.current,
          eased,
        );
        if (controls) {
          controls.target.copy(desiredTargetRef.current);
        } else {
          camera.lookAt(desiredTargetRef.current);
        }
        if (t >= 1) {
          camera.position.copy(desiredPosRef.current);
          if (controls) {
            controls.target.copy(desiredTargetRef.current);
          }
          isIntroRef.current = false;
          isTransitioningRef.current = false;
        }
      } else {
        const alpha = 1 - Math.exp(-safeDelta * 4.8);
        camera.position.lerp(desiredPosRef.current, alpha);
        if (controls) {
          controls.target.lerp(desiredTargetRef.current, alpha);
        } else {
          camera.lookAt(desiredTargetRef.current);
        }

        const posDone = camera.position.distanceTo(desiredPosRef.current) < 0.05;
        const targetDone = controls
          ? controls.target.distanceTo(desiredTargetRef.current) < 0.05
          : true;

        if (posDone && targetDone) {
          camera.position.copy(desiredPosRef.current);
          if (controls) {
            controls.target.copy(desiredTargetRef.current);
          }
          isTransitioningRef.current = false;
        }
      }
    }

    // 2. Smooth velocity-damped WASD / Arrow panning
    if (controls) {
      const keys = pressedKeysRef.current;
      let forwardInput = 0;
      let rightInput = 0;
      if (keys.has('w') || keys.has('arrowup')) forwardInput += 1;
      if (keys.has('s') || keys.has('arrowdown')) forwardInput -= 1;
      if (keys.has('d') || keys.has('arrowright')) rightInput += 1;
      if (keys.has('a') || keys.has('arrowleft')) rightInput -= 1;

      wishDirRef.current.set(0, 0, 0);
      if (forwardInput !== 0 || rightInput !== 0) {
        camera.getWorldDirection(forwardVecRef.current);
        forwardVecRef.current.y = 0;
        if (forwardVecRef.current.lengthSq() > 1e-5) {
          forwardVecRef.current.normalize();
        }
        rightVecRef.current
          .crossVectors(forwardVecRef.current, upVecRef.current)
          .normalize();
        wishDirRef.current
          .addScaledVector(forwardVecRef.current, forwardInput)
          .addScaledVector(rightVecRef.current, rightInput)
          .normalize()
          .multiplyScalar(16.0);
      }

      const velAlpha = 1 - Math.exp(-safeDelta * 9.0);
      panVelocityRef.current.lerp(wishDirRef.current, velAlpha);

      if (panVelocityRef.current.lengthSq() > 0.001) {
        camera.position.addScaledVector(panVelocityRef.current, safeDelta);
        controls.target.addScaledVector(panVelocityRef.current, safeDelta);
      }

      clampTargetInPlace(controls.target);
      constrainCameraPositionInPlace(camera.position);
      controls.update();
    } else {
      constrainCameraPositionInPlace(camera.position);
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.05}
      enableRotate
      enablePan
      enableZoom
      zoomToCursor
      screenSpacePanning={false}
      panSpeed={1.05}
      rotateSpeed={0.78}
      zoomSpeed={1.5}
      minDistance={2.8}
      maxDistance={95.0}
      minPolarAngle={0.14}
      maxPolarAngle={Math.PI / 2 - 0.06}
      touches={{
        ONE: THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      }}
      onStart={() => {
        isIntroRef.current = false;
        isTransitioningRef.current = false;
        panVelocityRef.current.set(0, 0, 0);
      }}
    />
  );
}
