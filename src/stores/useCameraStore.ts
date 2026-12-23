import { create } from 'zustand';
import { AD_SLOT_BY_ID } from '../scene/advertising/adSlotCatalog';
import {
  POI_BY_ID,
  computeAdSlotCameraPose,
  type CameraPose,
  type SelectableEntityKind,
} from '../scene/city/poiCatalog';
import { useAdvertisingStore } from './useAdvertisingStore';

export interface SelectedCityEntity {
  kind: SelectableEntityKind;
  id: string;
  label: string;
  subtitle?: string;
}

export interface GuidedCameraRequest extends CameraPose {
  nonce: number;
  reason: string;
}

/**
 * Durable camera intent & semantic selection store.
 * NEVER stores per-frame camera transforms, angles, or animation ticks —
 * those stay strictly inside Three.js refs in CameraRig.tsx.
 */
export interface CameraIntentState {
  selectedEntity: SelectedCityEntity | null;
  guidedRequest: GuidedCameraRequest | null;
  explorerOpen: boolean;
  autoFocusOnSelect: boolean;
  setExplorerOpen: (open: boolean) => void;
  setAutoFocusOnSelect: (enabled: boolean) => void;
  flyToPose: (pose: CameraPose, reason: string) => void;
  selectCityItem: (id: string, flyCamera?: boolean) => void;
  selectAdSlotEntity: (slotId: string, flyCamera?: boolean) => void;
  focusSelectedEntity: () => void;
  clearSelection: () => void;
}

export function createCameraStore() {
  return create<CameraIntentState>((set, get) => ({
    selectedEntity: null,
    guidedRequest: null,
    explorerOpen: false,
    autoFocusOnSelect: true,

    setExplorerOpen: (open) => set({ explorerOpen: open }),

    setAutoFocusOnSelect: (enabled) => set({ autoFocusOnSelect: enabled }),

    flyToPose: (pose, reason) =>
      set((state) => ({
        guidedRequest: {
          ...pose,
          nonce: (state.guidedRequest?.nonce ?? 0) + 1,
          reason,
        },
      })),

    selectCityItem: (id, flyCamera) => {
      const poi = POI_BY_ID.get(id);
      if (!poi) {
        return;
      }
      const shouldFly = flyCamera ?? get().autoFocusOnSelect;
      // Clear ad slot selection so 3D highlight & UI stay unambiguously synchronized
      useAdvertisingStore.getState().selectSlot(null, false);
      set((state) => ({
        selectedEntity: {
          kind: poi.kind,
          id: poi.id,
          label: poi.name,
          subtitle: poi.subtitle,
        },
        guidedRequest: shouldFly
          ? {
              ...poi.cameraPose,
              nonce: (state.guidedRequest?.nonce ?? 0) + 1,
              reason: poi.id,
            }
          : state.guidedRequest,
      }));
    },

    selectAdSlotEntity: (slotId, flyCamera) => {
      const slot = AD_SLOT_BY_ID.get(slotId);
      if (!slot) {
        return;
      }
      const shouldFly = flyCamera ?? get().autoFocusOnSelect;
      const pose = computeAdSlotCameraPose(slot);
      set((state) => ({
        selectedEntity: {
          kind: 'ad_slot',
          id: slot.slotId,
          label: slot.displayName,
          subtitle: `${slot.formatLabel} · ${slot.dimensionsMeters.width}×${slot.dimensionsMeters.height}m`,
        },
        guidedRequest: shouldFly
          ? {
              ...pose,
              nonce: (state.guidedRequest?.nonce ?? 0) + 1,
              reason: slot.slotId,
            }
          : state.guidedRequest,
      }));
    },

    focusSelectedEntity: () => {
      const current = get().selectedEntity;
      if (!current) {
        return;
      }
      if (current.kind === 'ad_slot') {
        const slot = AD_SLOT_BY_ID.get(current.id);
        if (slot) {
          get().flyToPose(computeAdSlotCameraPose(slot), slot.slotId);
        }
        return;
      }
      const poi = POI_BY_ID.get(current.id);
      if (poi) {
        get().flyToPose(poi.cameraPose, poi.id);
      }
    },

    clearSelection: () => {
      useAdvertisingStore.getState().selectSlot(null, false);
      set({ selectedEntity: null });
    },
  }));
}

export const useCameraStore = createCameraStore();
