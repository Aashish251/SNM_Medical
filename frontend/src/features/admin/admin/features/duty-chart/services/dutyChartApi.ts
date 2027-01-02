import { baseApi } from "@shared/api/baseApi";

export interface DutyChartEntry {
  id: string;
  chartId: number;
  entryId: number;
  regId?: number | null;
  sewaLocationId: number | null;
  sewaLocation: string;
  title: string;
  department: string;
  date: string;
  year: number;
  name: string;
  contact: string;
  shift: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface DutyChartListResponse {
  success?: boolean;
  message?: string;
  data?: {
    items?: DutyChartEntry[];
    count?: number;
  };
}

export interface CreateEntryPayload extends UpdateEntryPayload {
  department: string;
  date: string;
}

export interface UpdateEntryPayload {
  sewaLocationId: number;
  name: string;
  contact: string;
  shift: string;
  status?: string;
  regId?: number | null;
}

export interface DutyDepartmentOption {
  id?: number;
  label: string;
  value: string;
}

export interface DutyStaffOption {
  id?: number;
  regId?: number;
  label: string;
  value: string;
  contact?: string;
  departmentId?: number | null;
  department?: string;
  isApproved?: boolean;
}

export interface DutyDepartmentsResponse {
  success?: boolean;
  message?: string;
  data?: {
    items?: Array<{ id?: number; label?: string; value?: string; department_name?: string }>;
    count?: number;
  };
}

export interface DutyStaffResponse {
  success?: boolean;
  message?: string;
  data?: {
    items?: Array<{
      id?: number;
      regId?: number;
      reg_id?: number;
      label?: string;
      value?: string;
      contact?: string;
      full_name?: string;
      departmentId?: number | null;
      department_id?: number | null;
      department?: string;
      isApproved?: boolean | number;
      is_approved?: boolean | number | string;
    }>;
    count?: number;
  };
}

export const dutyChartApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDutyEntries: builder.query<DutyChartListResponse, void>({
      query: () => ({
        url: "/api/dutychart/entries",
        method: "GET",
      }),
      providesTags: [{ type: "DutyChart", id: "LIST" }],
    }),

    getDutyDepartments: builder.query<DutyDepartmentOption[], void>({
      query: () => ({
        url: "/api/dutychart/departments",
        method: "GET",
      }),
      transformResponse: (response: DutyDepartmentsResponse) => {
        const rawItems = response?.data?.items || [];
        return rawItems.map((item) => {
          const name = item.department_name || item.label || item.value || "";
          return {
            id: item.id,
            label: name,
            value: name,
          };
        });
      },
      providesTags: [{ type: "DutyChart", id: "DEPARTMENTS" }],
    }),

    getDutyStaff: builder.query<DutyStaffOption[], string | void>({
      query: (department) => ({
        url: "/api/dutychart/staff",
        method: "GET",
        params: department ? { department } : undefined,
      }),
      transformResponse: (response: DutyStaffResponse) => {
        const rawItems = response?.data?.items || [];
        return rawItems
          .filter((item) => {
            if (item.isApproved !== undefined) {
              return item.isApproved === true || item.isApproved === 1;
            }
            if (item.is_approved !== undefined) {
              return item.is_approved === 1 || item.is_approved === "1" || item.is_approved === true;
            }
            return true;
          })
          .map((item) => {
            const resolvedRegId = item.regId ?? item.reg_id ?? item.id;
            return {
              id: resolvedRegId,
              regId: resolvedRegId,
              label: item.label || item.full_name || item.value || "",
              value: item.label || item.full_name || item.value || "",
              contact: item.contact || "",
              departmentId: item.departmentId ?? item.department_id ?? null,
              department: item.department || "",
              isApproved: true,
            };
          });
      },
      providesTags: [{ type: "DutyChart", id: "STAFF" }],
    }),

    createDutyEntry: builder.mutation<DutyChartListResponse, CreateEntryPayload>({
      query: (body) => ({
        url: "/api/dutychart/entries",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "DutyChart", id: "LIST" }],
    }),

    updateDutyEntry: builder.mutation<DutyChartListResponse, { chartId: number; entryId: number; body: UpdateEntryPayload }>({
      query: ({ chartId, entryId, body }) => ({
        url: `/api/dutychart/charts/${chartId}/entries/${entryId}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: [{ type: "DutyChart", id: "LIST" }],
    }),

    deleteDutyEntry: builder.mutation<void, { chartId: number; entryId: number }>({
      query: ({ chartId, entryId }) => ({
        url: `/api/dutychart/charts/${chartId}/entries/${entryId}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "DutyChart", id: "LIST" }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetDutyEntriesQuery,
  useGetDutyDepartmentsQuery,
  useGetDutyStaffQuery,
  useCreateDutyEntryMutation,
  useUpdateDutyEntryMutation,
  useDeleteDutyEntryMutation,
} = dutyChartApi;
