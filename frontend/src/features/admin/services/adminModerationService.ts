import api from '@/lib/api';
import type { Category, PaginatedResponse, Post } from '@/types';

export interface AdminCommentModerationItem {
  id: number;
  post: number;
  post_title: string;
  user: {
    id: number;
    username: string;
    email?: string;
    full_name?: string;
  };
  parent: number | null;
  content: string;
  created_at: string;
  updated_at: string;
  replies_count: number;
}

export interface AdminReviewModerationItem {
  id: number;
  product: number;
  product_name: string;
  product_slug: string;
  farmer_username: string;
  buyer: number;
  buyer_username: string;
  buyer_email: string;
  rating: number;
  comment: string;
  created_at: string;
}

export const adminModerationService = {
  getCategories: async (params?: {
    search?: string;
    is_active?: string;
    page?: number;
  }): Promise<PaginatedResponse<Category>> => {
    const res = await api.get<PaginatedResponse<Category>>('/products/categories/', { params });
    return res.data;
  },

  createCategory: async (payload: {
    name: string;
    description?: string;
    is_active?: boolean;
    image?: File | null;
  }): Promise<Category> => {
    if (payload.image) {
      const formData = new FormData();
      formData.append('name', payload.name);
      if (payload.description !== undefined) formData.append('description', payload.description);
      if (payload.is_active !== undefined) formData.append('is_active', String(payload.is_active));
      formData.append('image', payload.image);
      const res = await api.post<Category>('/products/categories/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    }
    const res = await api.post<Category>('/products/categories/', {
      name: payload.name,
      description: payload.description ?? '',
      is_active: payload.is_active ?? true,
    });
    return res.data;
  },

  updateCategory: async (
    slug: string,
    payload: { name?: string; description?: string; image?: File | null }
  ): Promise<Category> => {
    if (payload.image) {
      const formData = new FormData();
      if (payload.name !== undefined) formData.append('name', payload.name);
      if (payload.description !== undefined) formData.append('description', payload.description);
      formData.append('image', payload.image);
      const res = await api.patch<Category>(`/products/categories/${slug}/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    }
    const res = await api.patch<Category>(`/products/categories/${slug}/`, {
      ...(payload.name !== undefined ? { name: payload.name } : {}),
      ...(payload.description !== undefined ? { description: payload.description } : {}),
    });
    return res.data;
  },

  deactivateCategory: async (slug: string, reason?: string): Promise<Category> => {
    const res = await api.post<Category>(`/products/categories/${slug}/deactivate/`, {
      reason: reason ?? '',
    });
    return res.data;
  },

  activateCategory: async (slug: string, reason?: string): Promise<Category> => {
    const res = await api.post<Category>(`/products/categories/${slug}/activate/`, {
      reason: reason ?? '',
    });
    return res.data;
  },

  getModerationPosts: async (params?: {
    status?: string;
    visibility?: string;
    search?: string;
    page?: number;
  }): Promise<PaginatedResponse<Post>> => {
    const res = await api.get<PaginatedResponse<Post>>('/posts/feed/moderation-queue/', { params });
    return res.data;
  },

  moderatePost: async (
    postId: number,
    action: 'archive' | 'restore',
    reason: string
  ): Promise<{ post: Post; audit_log_id: number }> => {
    const res = await api.post<{ post: Post; audit_log_id: number }>(
      `/posts/feed/${postId}/moderate/`,
      { action, reason }
    );
    return res.data;
  },

  getModerationComments: async (params?: {
    post?: number;
    search?: string;
    page?: number;
  }): Promise<PaginatedResponse<AdminCommentModerationItem>> => {
    const res = await api.get<PaginatedResponse<AdminCommentModerationItem>>(
      '/posts/comments/moderation-queue/',
      { params }
    );
    return res.data;
  },

  removeComment: async (
    commentId: number,
    reason: string
  ): Promise<{ detail: string; audit_log_id: number }> => {
    const res = await api.post<{ detail: string; audit_log_id: number }>(
      `/posts/comments/${commentId}/remove/`,
      { reason }
    );
    return res.data;
  },

  getModerationReviews: async (params?: {
    rating?: string;
    search?: string;
    page?: number;
  }): Promise<PaginatedResponse<AdminReviewModerationItem>> => {
    const res = await api.get<PaginatedResponse<AdminReviewModerationItem>>(
      '/products/admin/reviews/',
      { params }
    );
    return res.data;
  },

  removeReview: async (
    reviewId: number,
    reason: string
  ): Promise<{ detail: string; audit_log_id: number }> => {
    const res = await api.post<{ detail: string; audit_log_id: number }>(
      `/products/admin/reviews/${reviewId}/remove/`,
      { reason }
    );
    return res.data;
  },

  listMandiBenchmarks: async (params?: {
    search?: string;
    unit?: string;
  }): Promise<{ count?: number; results?: MandiBenchmarkItem[] } | MandiBenchmarkItem[]> => {
    const res = await api.get('/products/mandi-benchmarks/', { params });
    return res.data;
  },

  createMandiBenchmark: async (payload: {
    commodity_name: string;
    market_name: string;
    state?: string;
    unit: string;
    min_price: string | number;
    modal_price: string | number;
    max_price: string | number;
    reference_date: string;
    source_label?: string;
  }): Promise<MandiBenchmarkItem> => {
    const res = await api.post<MandiBenchmarkItem>('/products/mandi-benchmarks/', payload);
    return res.data;
  },

  importMandiCsv: async (csv_content: string): Promise<{
    imported: number;
    updated: number;
    errors: string[];
  }> => {
    const res = await api.post<{ imported: number; updated: number; errors: string[] }>(
      '/products/mandi-benchmarks/import-csv/',
      { csv_content }
    );
    return res.data;
  },
};

export interface MandiBenchmarkItem {
  id: number;
  commodity_name: string;
  market_name: string;
  state: string;
  unit: string;
  min_price: string;
  modal_price: string;
  max_price: string;
  reference_date: string;
  source_label: string;
  is_active: boolean;
}
