import { create } from 'zustand';

interface BagsState {
  activeBagId: number | null;
  detailBagId: number | null;
  refreshKey: number;
  setActiveBag: (id: number | null) => void;
  openBag: (id: number) => void;
  closeDetail: () => void;
  refresh: () => void;
}

const useBagsStore = create<BagsState>()((set) => ({
  activeBagId: null,
  detailBagId: null,
  refreshKey: 0,
  setActiveBag: (id) =>
    set((state) => ({
      activeBagId: id,
      detailBagId: id != null ? id : state.detailBagId,
    })),
  openBag: (id) => set({ activeBagId: id, detailBagId: id }),
  closeDetail: () => set({ detailBagId: null }),
  refresh: () => set((state) => ({ refreshKey: state.refreshKey + 1 })),
}));

export default useBagsStore;
