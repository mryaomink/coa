import { create } from 'zustand';
import type { BlockId, BlockLodState } from '../scene/city/districtManifest';

export interface CityStreamingState {
  streamingEnabled: boolean;
  blockStates: Record<BlockId, BlockLodState>;
  setStreamingEnabled: (enabled: boolean) => void;
  setBlockStates: (next: Record<BlockId, BlockLodState>) => void;
}

export const INITIAL_BLOCK_STATES: Record<BlockId, BlockLodState> = {
  block_barabai_01: 'high',
  block_barabai_02_east: 'lod_proxy',
  block_barabai_03_south: 'lod_proxy',
};

export function createCityStore() {
  return create<CityStreamingState>((set) => ({
    streamingEnabled: true,
    blockStates: { ...INITIAL_BLOCK_STATES },

    setStreamingEnabled: (enabled) =>
      set((state) => ({
        streamingEnabled: enabled,
        blockStates: enabled
          ? state.blockStates
          : {
              block_barabai_01: 'high',
              block_barabai_02_east: 'high',
              block_barabai_03_south: 'high',
            },
      })),

    setBlockStates: (next) => set({ blockStates: next }),
  }));
}

export const useCityStore = createCityStore();
