import { create } from 'zustand';

interface ModulesState {
  modules: Record<string, boolean>;
  loaded: boolean;
  setModules: (modules: Record<string, boolean>) => void;
  isModuleEnabled: (name: string) => boolean;
}

export const useModulesStore = create<ModulesState>((set, get) => ({
  modules: {},
  loaded: false,
  setModules: (modules) => set({ modules, loaded: true }),
  isModuleEnabled: (name) => {
    const { modules } = get();
    return modules[name] !== false;
  },
}));
