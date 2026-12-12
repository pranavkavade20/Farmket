import { apiClient } from './client';
import type { Product } from './products';
import { resolveMediaUrl } from './config';

export interface PostMedia {
  id: number;
  type: 'image' | 'video';
  file: string;
  thumbnail?: string;
  order?: number;
}

export interface PostAuthor {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  profile_picture?: string;
  user_type: string;
  farm_name?: string;
}

export interface Comment {
  id: number;
  post: number;
  user: PostAuthor;
  parent?: number | null;
  content: string;
  created_at: string;
  replies_count?: number;
}

export interface Post {
  id: number;
  farmer: PostAuthor;
  product?: Product | null;
  category?: number | null;
  title?: string;
  description: string;
  location?: string;
  hashtags?: string[];
  visibility?: string;
  status?: string;
  is_pinned?: boolean;
  created_at: string;
  updated_at?: string;
  media: PostMedia[];
  likes_count: number;
  comments_count: number;
  shares_count: number;
  is_liked: boolean;
  is_saved: boolean;
}

export interface FeedResponse {
  count?: number;
  next: string | null;
  previous: string | null;
  results: Post[];
}

export interface CreateOrUpdatePostPayload {
  title?: string;
  description: string;
  location?: string;
  hashtags?: string[];
  product_id?: number | null;
  visibility?: 'public' | 'followers' | 'private';
  status?: 'active' | 'draft' | 'sold' | 'archived';
  is_pinned?: boolean;
  image?: { uri: string; name?: string; type?: string } | null;
}

const normalizePostMedia = (post: Post): Post => {
  if (post.farmer?.profile_picture) {
    post.farmer.profile_picture = resolveMediaUrl(post.farmer.profile_picture) || post.farmer.profile_picture;
  }
  if (post.media && Array.isArray(post.media)) {
    post.media = post.media.map((m) => ({
      ...m,
      file: resolveMediaUrl(m.file) || m.file,
      thumbnail: resolveMediaUrl(m.thumbnail) || m.thumbnail,
    }));
  }
  return post;
};

export const fetchFeed = async (
  pageParam: string = 'posts/feed/',
  search?: string,
  followingOnly?: boolean
): Promise<FeedResponse> => {
  let url = pageParam;
  if (url.startsWith('http')) {
    const parsed = new URL(url);
    url = (parsed.pathname + parsed.search).replace(/^\/?api\//, '');
  } else if (url.startsWith('/api/')) {
    url = url.replace(/^\/?api\//, '');
  }
  if (search && search.trim() && !url.includes('search=')) {
    url += (url.includes('?') ? '&' : '?') + `search=${encodeURIComponent(search.trim())}`;
  }
  if (followingOnly && !url.includes('following_only=')) {
    url += (url.includes('?') ? '&' : '?') + 'following_only=true';
  }
  const response = await apiClient.get<FeedResponse | Post[]>(url);
  if (Array.isArray(response.data)) {
    return {
      next: null,
      previous: null,
      results: response.data.map(normalizePostMedia),
    };
  }
  return {
    ...response.data,
    results: (response.data.results || []).map(normalizePostMedia),
  };
};

export const fetchMyPosts = async (pageParam: string = 'posts/feed/my_posts/'): Promise<FeedResponse> => {
  return fetchFeed(pageParam);
};

export const fetchSavedPosts = async (pageParam: string = 'posts/feed/saved_posts/'): Promise<FeedResponse> => {
  return fetchFeed(pageParam);
};

export const likePost = async (postId: number): Promise<{ liked: boolean; is_liked: boolean }> => {
  const response = await apiClient.post(`posts/feed/${postId}/like/`);
  return response.data;
};

export const unlikePost = async (postId: number): Promise<void> => {
  await apiClient.delete(`posts/feed/${postId}/like/`);
};

export const savePost = async (postId: number): Promise<{ saved: boolean; is_saved: boolean }> => {
  const response = await apiClient.post(`posts/feed/${postId}/save_post/`);
  return response.data;
};

export const unsavePost = async (postId: number): Promise<void> => {
  await apiClient.delete(`posts/feed/${postId}/save_post/`);
};

export const sharePost = async (postId: number, platform = 'mobile'): Promise<void> => {
  await apiClient.post(`posts/feed/${postId}/share/`, { platform });
};

export const fetchComments = async (postId: number): Promise<Comment[]> => {
  const response = await apiClient.get<Comment[] | { results: Comment[] }>(`posts/comments/?post_id=${postId}`);
  const rawList = Array.isArray(response.data) ? response.data : (response.data.results || []);
  return rawList.map((c) => {
    if (c.user?.profile_picture) {
      c.user.profile_picture = resolveMediaUrl(c.user.profile_picture) || c.user.profile_picture;
    }
    return c;
  });
};

export const addComment = async (postId: number, content: string, parent?: number): Promise<Comment> => {
  const response = await apiClient.post<Comment>('posts/comments/', {
    post: postId,
    content,
    parent,
  });
  return response.data;
};

export const createPost = async (payload: CreateOrUpdatePostPayload): Promise<Post> => {
  if (payload.image) {
    const formData = new FormData();
    if (payload.title) formData.append('title', payload.title);
    formData.append('description', payload.description);
    if (payload.location) formData.append('location', payload.location);
    if (payload.hashtags && payload.hashtags.length > 0) {
      formData.append('hashtags', JSON.stringify(payload.hashtags));
    }
    if (payload.product_id) formData.append('product_id', String(payload.product_id));
    if (payload.is_pinned !== undefined) formData.append('is_pinned', String(payload.is_pinned));
    formData.append('media', {
      uri: payload.image.uri,
      name: payload.image.name || 'post.jpg',
      type: payload.image.type || 'image/jpeg',
    } as unknown as Blob);

    const response = await apiClient.post<Post>('posts/feed/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return normalizePostMedia(response.data);
  }

  const response = await apiClient.post<Post>('posts/feed/', {
    title: payload.title || undefined,
    description: payload.description,
    location: payload.location || undefined,
    hashtags: payload.hashtags || undefined,
    product_id: payload.product_id || undefined,
    is_pinned: payload.is_pinned,
  });
  return normalizePostMedia(response.data);
};

export const updatePost = async (
  postId: number,
  payload: Partial<CreateOrUpdatePostPayload>
): Promise<Post> => {
  const response = await apiClient.patch<Post>(`posts/feed/${postId}/`, {
    title: payload.title,
    description: payload.description,
    location: payload.location,
    hashtags: payload.hashtags,
    product_id: payload.product_id,
    is_pinned: payload.is_pinned,
    status: payload.status,
  });
  return normalizePostMedia(response.data);
};

export const deletePost = async (postId: number): Promise<void> => {
  await apiClient.delete(`posts/feed/${postId}/`);
};
