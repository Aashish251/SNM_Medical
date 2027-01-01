import { baseApi } from "@shared/api/baseApi";
import type { SearchResponse } from "@shared/types/CommonType";

export type MasterSearchPayload = {
  searchKey?: string;
  departmentId?: string | number | null;
  qualificationId?: string | number | null;
  sewaLocationId?: string | number | null;
  cityId?: string | number | null;
  stateId?: string | number | null;
  isPresent?: string | number | boolean | null;
  passEntry?: string | number | boolean | null;
  limit: number;
  page: number;
  sortBy?: string | null;
  sortOrder?: "ASC" | "DESC";
};

type ChangeStatusPayload = {
  regId: number;
};

type SearchRow = Omit<SearchResponse["data"][number], "isApproved"> & {
  isApproved?: unknown;
  isapproved?: unknown;
  approved?: unknown;
};

type SearchApiResponse = Omit<SearchResponse, "data"> & { data: SearchRow[] };

export function normalizeSearchResponse(response: SearchApiResponse): SearchResponse {
  return {
    ...response,
    data: response.data.map((row) => {
      const flag = row.isApproved ?? row.isapproved ?? row.approved;
      const approved = flag === true || flag === 1 ||
        (typeof flag === "string" && ["1", "yes", "true"].includes(flag.trim().toLowerCase()));
      return { ...row, isApproved: approved ? 1 : 0 };
    }),
  };
}

// Pages and sort orders can share the last known statistics for the same filters.
// Keep the full payload as RTK Query's cache key so rows stay page-specific.
export function masterSearchFilterKey(payload: MasterSearchPayload) {
  return JSON.stringify([
    payload.searchKey, payload.departmentId, payload.qualificationId,
    payload.sewaLocationId, payload.cityId, payload.stateId,
    payload.isPresent, payload.passEntry,
  ]);
}

type CachedSearchResponse = SearchResponse & { filterKey: string };

type ChangeUsersRolePayload = Record<string, unknown> & {
  regId: string;
};

export const MasterSearchApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    masterSearch: builder.query<CachedSearchResponse, MasterSearchPayload>({
      query: (payload) => ({
        url: "/api/search/master",
        method: "POST",
        body: payload,
      }),
      providesTags: [{ type: "MasterSearch", id: "LIST" }],
      transformResponse: (response: SearchApiResponse, _meta, payload) => ({
        ...normalizeSearchResponse(response),
        filterKey: masterSearchFilterKey(payload),
      }),
    }),

    getChangeStatus: builder.mutation<unknown, ChangeStatusPayload>({
      query: ({ regId }) => ({
        url: `/api/search/approve/${regId}`,
        method: "POST",
      }),
      invalidatesTags: [{ type: "MasterSearch", id: "LIST" }],
    }),

    exportSearch: builder.mutation<Blob, MasterSearchPayload>({
      query: (payload) => ({
        url: "/api/search/export",
        method: "POST",
        body: payload,
        responseHandler: async (response) => response.blob(),
        cache: "no-cache",
      }),
    }),

    getChangeUsersRole: builder.mutation<unknown, ChangeUsersRolePayload>({
      query: (body) => ({
        url: "/api/user/update-role",
        method: "PUT",
        body,
      }),
      invalidatesTags: [{ type: "MasterSearch", id: "LIST" }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useMasterSearchQuery,
  useExportSearchMutation,
  useGetChangeStatusMutation,
  useGetChangeUsersRoleMutation,
} = MasterSearchApi;

export default MasterSearchApi;
