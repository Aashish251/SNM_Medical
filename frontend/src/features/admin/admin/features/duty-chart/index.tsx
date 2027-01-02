import { useCallback, useEffect, useMemo } from "react";
import { toast } from "sonner";
import { EntityListPage } from "@admin/components/entity-list";
import { normalizeApiError } from "@shared/api/errors";
import {
  useGetDutyEntriesQuery,
  useCreateDutyEntryMutation,
  useUpdateDutyEntryMutation,
  useDeleteDutyEntryMutation,
} from "./services/dutyChartApi";
import { createDutyChartConfig } from "./config";
import { useDutyDepartmentOptions, useDutyStaffOptions } from "./data/records";
import type { DutyChartEntry } from "./services/dutyChartApi";

export function DutyChart() {
  const { data: response, isLoading, isError, error } = useGetDutyEntriesQuery();
  const departmentOptions = useDutyDepartmentOptions();
  const staffOptions = useDutyStaffOptions();
  const [createEntry] = useCreateDutyEntryMutation();
  const [updateEntry] = useUpdateDutyEntryMutation();
  const [deleteEntry] = useDeleteDutyEntryMutation();

  const entries = useMemo(() => {
    const rawItems = Array.isArray(response?.data)
      ? response.data
      : Array.isArray(response?.data?.items)
        ? response.data.items
        : [];
    const list = rawItems as DutyChartEntry[];
    if (staffOptions.length > 0) {
      const approvedRegIds = new Set(
        staffOptions.map((s) => Number(s.regId ?? s.id)).filter((id) => !Number.isNaN(id))
      );
      const approvedContacts = new Set(
        staffOptions
          .map((s) => s.contact?.replace(/\D/g, "").slice(-10))
          .filter(Boolean)
      );
      return list.filter((e) => {
        if (e.regId != null && !Number.isNaN(Number(e.regId))) {
          return approvedRegIds.has(Number(e.regId));
        }
        const c = e.contact ? e.contact.replace(/\D/g, "").slice(-10) : "";
        return Boolean(c && approvedContacts.has(c));
      });
    }
    return list;
  }, [response, staffOptions]);

  useEffect(() => {
    if (isError && error) {
      toast.error(normalizeApiError(error).message);
    }
  }, [error, isError]);

  /** Look up the contact number for the selected staff name */
  const resolveContact = useCallback(
    (staffName: string, formContact?: string) => {
      if (formContact) return formContact;
      const match = staffOptions.find((s) => s.value === staffName);
      return match?.contact || "";
    },
    [staffOptions]
  );

  const handleCreate = async (values: Record<string, string>) => {
    await createEntry({
      department: values.department,
      sewaLocationId: Number(values.sewaLocationId),
      date: values.date,
      name: values.name,
      contact: resolveContact(values.name, values.contact),
      shift: values.shift,
      status: values.status || "assigned",
      regId: values.regId ? Number(values.regId) : undefined,
    }).unwrap();
    toast.success("Duty entry created successfully");
  };

  const handleUpdate = async (row: DutyChartEntry, values: Record<string, string>) => {
    await updateEntry({
      chartId: row.chartId,
      entryId: row.entryId,
      body: {
        sewaLocationId: Number(values.sewaLocationId),
        name: values.name,
        contact: resolveContact(values.name, values.contact),
        shift: values.shift,
        status: values.status,
        regId: values.regId ? Number(values.regId) : row.regId,
      },
    }).unwrap();
    toast.success("Duty entry updated successfully");
  };

  const handleDelete = async (row: DutyChartEntry) => {
    try {
      await deleteEntry({
        chartId: row.chartId,
        entryId: row.entryId,
      }).unwrap();
      toast.success("Duty entry deleted successfully");
    } catch (err) {
      toast.error(normalizeApiError(err).message);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  const config = createDutyChartConfig(
    entries,
    {
      onCreate: handleCreate,
      onUpdate: handleUpdate,
      onDelete: handleDelete,
    },
    departmentOptions,
    staffOptions
  );

  return <EntityListPage config={config} />;
}

export default DutyChart;
