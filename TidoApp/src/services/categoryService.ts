import api from '@/src/constants/api';

export interface Category {
  id: number;
  name: string;
  slug: string;
  iconCode?: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

const categoryService = {
  getAll: async (): Promise<Category[]> => {
    const res = await api.get('/categories');
    const raw = res.data;
    // Handle both: interceptor-unwrapped (Category[]) or non-unwrapped ({ data: Category[] })
    if (Array.isArray(raw)) return raw;
    if (raw && Array.isArray(raw.data)) return raw.data;
    return [];
  },

  getById: async (id: number): Promise<Category> => {
    const res = await api.get(`/categories/${id}`);
    return res.data;
  },
};

export default categoryService;
