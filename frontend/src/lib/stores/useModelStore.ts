import { create } from 'zustand';
import { API_URL } from '../api';
import { Model } from '../../types';

export interface ModelStore {
  models: Model[];
  loading: boolean;
  submitting: boolean;

  loadModels: () => Promise<void>;
  addOrUpdateModel: (modelData: Partial<Model>) => Promise<any>;
  deleteModel: (modelId: string) => Promise<any>;
  toggleModelActive: (modelId: string) => Promise<any>;
  resetModels: () => Promise<any>;
  syncModels: () => Promise<any>;
  testModel: (provider: string, targetModelId: string) => Promise<any>;
}

export const useModelStore = create<ModelStore>()((set, get) => ({
  models: [],
  loading: false,
  submitting: false,

  loadModels: async () => {
    set({ loading: true });
    try {
      const res = await fetch(`${API_URL}/api/models`);
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          set({ models: data.models });
        }
      }
    } catch (err) {
      console.error('Failed to load models:', err);
    } finally {
      set({ loading: false });
    }
  },

  addOrUpdateModel: async (modelData) => {
    set({ submitting: true });
    try {
      const res = await fetch(`${API_URL}/api/models`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modelData)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        if (data.success) {
          await get().loadModels();
          return { success: true };
        }
        return { success: false, error: data.error };
      }
      return { success: false, error: data.error || data.detail || `HTTP ${res.status}` };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      set({ submitting: false });
    }
  },

  deleteModel: async (modelId) => {
    try {
      const res = await fetch(`${API_URL}/api/models/${modelId}`, {
        method: 'DELETE'
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          await get().loadModels();
          return { success: true };
        }
      }
      return { success: false };
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  toggleModelActive: async (modelId) => {
    try {
      const res = await fetch(`${API_URL}/api/models/${modelId}/toggle`, {
        method: 'POST'
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          set((state) => ({
            models: state.models.map((m) =>
              m.id === modelId ? { ...m, active: data.active } : m
            )
          }));
          return { success: true };
        }
      }
      return { success: false };
    } catch (err) {
      return { success: false, error: err.message };
    }
  },

  resetModels: async () => {
    set({ loading: true });
    try {
      const res = await fetch(`${API_URL}/api/models/reset`, {
        method: 'POST'
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          await get().loadModels();
          return { success: true };
        }
      }
      return { success: false };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      set({ loading: false });
    }
  },

  syncModels: async () => {
    set({ loading: true });
    try {
      const res = await fetch(`${API_URL}/api/models/sync`, {
        method: 'POST'
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          set({ models: data.models || [] });
          return { success: true, models: data.models || [] };
        }
        return { success: false, error: data.error };
      }
      return { success: false, error: 'Network error' };
    } catch (err) {
      return { success: false, error: err.message };
    } finally {
      set({ loading: false });
    }
  },

  testModel: async (provider, targetModelId) => {
    try {
      const res = await fetch(`${API_URL}/api/models/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider, targetModelId })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        return data;
      }
      return { success: false, error: data.error || data.detail || `HTTP ${res.status}` };
    } catch (err) {
      return { success: false, error: err.message };
    }
  }
}));
