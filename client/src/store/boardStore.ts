import { create } from 'zustand';

export const useBoardStore = create((set) => ({
  currentBoard: null,
  filters: {
    search: '',
    assignee_id: '',
    application_id: '',
    priority: '',
    hideClosed: false,
  },

  setCurrentBoard: (board) => set({ currentBoard: board }),

  setFilter: (key, value) =>
    set((state) => ({
      filters: { ...state.filters, [key]: value },
    })),

  clearFilters: () =>
    set({
      filters: {
        search: '',
        assignee_id: '',
        application_id: '',
        priority: '',
        hideClosed: false,
      },
    }),
}));
