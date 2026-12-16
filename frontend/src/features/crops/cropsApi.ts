import { apiSlice } from '@/app/api/apiSlice';
import type {
  CropGrowth,
  CropReservation,
  CropWeatherAdvisoryResponse,
} from '@/types/crops';

export interface CropPlanningSummaryResponse {
  as_of_ist_date: string;
  summary: {
    total_batches: number;
    active_batches: number;
    harvested_batches: number;
    overdue_batches: number;
    upcoming_7d_batches: number;
    cutoff_locked_batches: number;
    total_expected_yield: number;
    total_reserved_yield: number;
    avg_harvest_variance_days: number | null;
  };
  timeline: Array<{
    id: number;
    product_id: number | null;
    product_name: string;
    category_name: string | null;
    unit: string;
    stage: string;
    progress: number;
    sowing_date: string | null;
    expected_harvest_date: string | null;
    actual_harvest_date: string | null;
    prebook_cutoff_days: number;
    prebook_closes_on: string | null;
    is_prebook_cutoff_reached: boolean;
    schedule_status: 'completed' | 'overdue' | 'due_soon' | 'on_track';
    days_until_harvest: number | null;
    harvest_delay_days: number | null;
    expected_quantity: number;
    available_quantity: number;
    reserved_quantity: number;
  }>;
}

export const cropsApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getCrops: builder.query<CropGrowth[], void>({
      query: () => '/crops/',
      transformResponse: (response: { results: CropGrowth[] } | CropGrowth[]) =>
        Array.isArray(response) ? response : response.results,
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({ type: 'Crop' as const, id })),
              { type: 'Crop', id: 'LIST' },
            ]
          : [{ type: 'Crop', id: 'LIST' }],
    }),
    getUpcomingHarvests: builder.query<CropGrowth[], void>({
      query: () => '/crops/upcoming/',
      transformResponse: (response: { results: CropGrowth[] } | CropGrowth[]) =>
        Array.isArray(response) ? response : response.results,
      providesTags: [{ type: 'Crop', id: 'LIST' }],
    }),
    getCropDetails: builder.query<CropGrowth, number>({
      query: (id) => `/crops/${id}/`,
      providesTags: (_result, _error, id) => [{ type: 'Crop', id }],
    }),
    getCropPlanningSummary: builder.query<CropPlanningSummaryResponse, void>({
      query: () => '/crops/planning-summary/',
      providesTags: [{ type: 'Crop', id: 'LIST' }],
    }),
    getCropWeatherAdvisory: builder.query<
      CropWeatherAdvisoryResponse,
      { cropId: number; refresh?: boolean }
    >({
      query: ({ cropId, refresh }) =>
        refresh
          ? `/crops/${cropId}/weather-advisory/?refresh=true`
          : `/crops/${cropId}/weather-advisory/`,
      serializeQueryArgs: ({ queryArgs }) => `crop-weather-${queryArgs.cropId}`,
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        if (!arg.refresh) return;
        try {
          const { data } = await queryFulfilled;
          dispatch(
            cropsApi.util.upsertQueryData(
              'getCropWeatherAdvisory',
              { cropId: arg.cropId },
              data
            )
          );
        } catch {
          // Handled cleanly by component error state
        }
      },
      providesTags: (_result, _error, { cropId }) => [
        { type: 'Crop', id: `WEATHER_${cropId}` },
      ],
    }),
    createCrop: builder.mutation<CropGrowth, Partial<CropGrowth>>({
      query: (initialCrop) => ({
        url: '/crops/',
        method: 'POST',
        body: initialCrop,
      }),
      invalidatesTags: [{ type: 'Crop', id: 'LIST' }],
    }),
    updateCropStage: builder.mutation<CropGrowth, { id: number; stage: string; remarks?: string }>({
      query: ({ id, ...patch }) => ({
        url: `/crops/${id}/update_stage/`,
        method: 'POST',
        body: patch,
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Crop', id }, { type: 'Crop', id: 'LIST' }],
    }),
    reserveCrop: builder.mutation<CropReservation, { id: number; quantity: number; expected_delivery_date?: string }>({
      query: ({ id, ...patch }) => ({
        url: `/crops/${id}/reserve/`,
        method: 'POST',
        body: patch,
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Crop', id }, { type: 'Crop', id: 'LIST' }, { type: 'Reservation', id: 'LIST' }],
    }),
    followCrop: builder.mutation<void, number>({
      query: (id) => ({
        url: `/crops/${id}/follow/`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, id) => [{ type: 'Crop', id }],
    }),
    unfollowCrop: builder.mutation<void, number>({
      query: (id) => ({
        url: `/crops/${id}/unfollow/`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, id) => [{ type: 'Crop', id }],
    }),
    getReservations: builder.query<CropReservation[], void>({
      query: () => '/crops/reservations/',
      transformResponse: (response: { results: CropReservation[] } | CropReservation[]) =>
        Array.isArray(response) ? response : response.results,
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({ type: 'Reservation' as const, id })),
              { type: 'Reservation', id: 'LIST' },
            ]
          : [{ type: 'Reservation', id: 'LIST' }],
    }),
    approveReservation: builder.mutation<void, number>({
      query: (id) => ({
        url: `/crops/reservations/${id}/approve/`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, id) => [{ type: 'Reservation', id }, { type: 'Crop', id: 'LIST' }],
    }),
    rejectReservation: builder.mutation<void, number>({
      query: (id) => ({
        url: `/crops/reservations/${id}/reject/`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, id) => [{ type: 'Reservation', id }, { type: 'Crop', id: 'LIST' }],
    }),
    cancelReservation: builder.mutation<{ status: string; message: string }, number>({
      query: (id) => ({
        url: `/crops/reservations/${id}/cancel/`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, id) => [{ type: 'Reservation', id }, { type: 'Crop', id: 'LIST' }],
    }),
  }),
});

export const {
  useGetCropsQuery,
  useGetUpcomingHarvestsQuery,
  useGetCropDetailsQuery,
  useGetCropPlanningSummaryQuery,
  useGetCropWeatherAdvisoryQuery,
  useLazyGetCropWeatherAdvisoryQuery,
  useCreateCropMutation,
  useUpdateCropStageMutation,
  useReserveCropMutation,
  useFollowCropMutation,
  useUnfollowCropMutation,
  useGetReservationsQuery,
  useApproveReservationMutation,
  useRejectReservationMutation,
  useCancelReservationMutation,
} = cropsApi;
