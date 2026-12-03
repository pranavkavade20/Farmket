import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { API_BASE_URL } from '@/config/env';
import {
  executeBaseQueryWithReauth,
  refreshSessionAccessToken,
} from '@/lib/api/tokenRefresh';

const REFRESH_ENDPOINT = `${API_BASE_URL}/accounts/login/refresh/`;

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  credentials: 'include',
  prepareHeaders: (headers) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      headers.set('authorization', `Bearer ${token}`);
    }
    return headers;
  },
});

export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  const requestUrl = typeof args === 'string' ? args : args.url;
  return executeBaseQueryWithReauth(
    args,
    requestUrl,
    (queryArgs) => rawBaseQuery(queryArgs, api, extraOptions),
    () => refreshSessionAccessToken(REFRESH_ENDPOINT)
  );
};

export const apiSlice = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Crop', 'Reservation', 'Post', 'Comment'],
  endpoints: () => ({}),
});
