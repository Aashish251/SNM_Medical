import { useEffect, useState } from "react";
import { normalizeApiError } from "@shared/api/errors";
import { useForm } from "react-hook-form";
import { Button } from "@admin/components/ui/button";
import { validationRules } from "@admin/lib/form-validation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@admin/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@admin/components/ui/form";
import { Input } from "@admin/components/ui/input";
import { useGetMasterRecordsQuery } from "../../master/services/masterDataApi";
import { useSamagamReportTitle } from "../../reports-common/useSamagamReportTitle";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@admin/components/ui/select";
import { SearchableSelect } from "@admin/components/entity-list";
import { shiftOptions, dutyStatusOptions, useDutyStaffOptions } from "../data/records";
import type {
  DutyChartEntry,
  DutyDepartmentOption,
  DutyStaffOption,
} from "../services/dutyChartApi";

interface DutyChartDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "add" | "edit";
  currentRow?: DutyChartEntry;
  departmentOptions: DutyDepartmentOption[];
  staffOptions?: DutyStaffOption[];
  onSubmit: (values: Record<string, string>) => void | Promise<void>;
}

interface FormValues {
  date: string;
  shift: string;
  department: string;
  sewaLocationId: string;
  name: string;
  contact: string;
  status?: string;
  regId?: number | null;
}

export function DutyChartDialog({
  open,
  onOpenChange,
  mode,
  currentRow,
  departmentOptions,
  onSubmit,
}: DutyChartDialogProps) {
  const [selectedDepartment, setSelectedDepartment] = useState<string>("");
  const publication = useSamagamReportTitle(!open || mode !== "add");
  const title = mode === "edit" ? currentRow?.title ?? "" : publication.title.trim();
  const locations = useGetMasterRecordsQuery(
    { module: "sewalocation", search: "" },
    { skip: !open, refetchOnMountOrArgChange: true }
  );
  const locationOptions = (locations.data?.data?.items ?? [])
    .filter((item) => item.value.trim())
    .map((item) => ({ label: item.value.trim(), value: String(item.id) }));
  const locationsUnavailable = locations.isLoading || locations.isError || !locationOptions.length;

  // Fetch staff options from the API filtered by selected department
  const staffForDepartment = useDutyStaffOptions(selectedDepartment || undefined);

  const form = useForm<FormValues>({
    defaultValues: {
      date: "",
      shift: "",
      department: "",
      sewaLocationId: "",
      name: "",
      contact: "",
      status: "assigned",
      regId: null,
    },
  });

  // Reset form when dialog opens or currentRow changes
  useEffect(() => {
    if (open) {
      if (mode === "edit" && currentRow) {
        setSelectedDepartment(currentRow.department || "");
        form.reset({
          date: currentRow.date ? String(currentRow.date).slice(0, 10) : "",
          shift: currentRow.shift || "",
          department: currentRow.department || "",
          sewaLocationId: String(currentRow.sewaLocationId ?? ""),
          name: currentRow.name || "",
          contact: currentRow.contact || "",
          status: currentRow.status || "assigned",
          regId: currentRow.regId ?? null,
        });
      } else {
        setSelectedDepartment("");
        form.reset({
          date: new Date().toISOString().slice(0, 10),
          shift: shiftOptions[0]?.value || "Morning (8.00 AM to 4.00 PM)",
          department: "",
          sewaLocationId: "",
          name: "",
          contact: "",
          status: "assigned",
          regId: null,
        });
      }
    }
  }, [open, mode, currentRow, form]);

  // When Department changes, update form and reset staff/contact
  const handleDepartmentChange = (deptValue: string) => {
    setSelectedDepartment(deptValue);
    form.setValue("department", deptValue, { shouldValidate: true });

    // Always reset staff and contact when department changes
    form.setValue("name", "", { shouldValidate: true });
    form.setValue("contact", "", { shouldValidate: true });
    form.setValue("regId", null);
  };

  // When Staff Name changes, auto-populate Contact Number and regId
  const handleStaffChange = (id: string) => {
    const staff = staffForDepartment.find(option => String(option.regId ?? option.id) === id);
    form.setValue("name", staff?.label ?? "", { shouldValidate: true });
    form.setValue("regId", staff?.regId ?? staff?.id ?? null);
    form.setValue("contact", (staff?.contact ?? "").replace(/\D/g, "").slice(-10), { shouldValidate: true });
  };

  const handleFormSubmit = async (values: FormValues) => {
    if (mode === "add" && !title) return;
    // Contact number validation: strictly 10 numeric digits
    const cleanContact = values.contact.replace(/\D/g, "");
    if (cleanContact.length !== 10) {
      form.setError("contact", {
        type: "manual",
        message: "Contact number must be exactly 10 digits.",
      });
      return;
    }

    // Verify staff is approved from staff list
    const matchedStaff = staffForDepartment.find(
      (s) =>
        values.regId != null ? String(s.regId ?? s.id) === String(values.regId) :
          s.label === values.name && String(s.contact).replace(/\D/g, "").slice(-10) === cleanContact
    );
    if (staffForDepartment.length > 0 && !matchedStaff) {
      form.setError("name", {
        type: "manual",
        message: "Only approved staff members can be assigned duties.",
      });
      return;
    }

    const resolvedRegId = matchedStaff?.regId ?? matchedStaff?.id ?? values.regId;
    const payload: Record<string, string> = {
      date: values.date,
      shift: values.shift,
      department: values.department,
      sewaLocationId: values.sewaLocationId,
      name: values.name,
      contact: cleanContact,
      status: mode === "add" ? "assigned" : values.status || "assigned",
      ...(resolvedRegId != null ? { regId: String(resolvedRegId) } : {}),
    };

    try {
      await onSubmit(payload);
      onOpenChange(false);
    } catch (error) {
      form.setError("root", { message: normalizeApiError(error).message });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg w-[calc(100%-2rem)] max-h-[85vh] p-0 flex flex-col gap-0 rounded-xl overflow-hidden shadow-2xl border bg-background">
        <DialogHeader className="p-6 pb-4 border-b text-start">
          <DialogTitle>
            {mode === "edit" ? "Edit Duty" : "Add Duty"}
          </DialogTitle>
          <DialogDescription>
            {mode === "edit"
              ? "Update the staff member, contact number, Seva Location, shift or status."
              : "Create a new duty assignment record."}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            id="duty-dialog-form"
            onSubmit={(event) => void form.handleSubmit(handleFormSubmit)(event)}
            className="flex-1 overflow-y-auto p-6 space-y-4 max-h-[calc(85vh-135px)]"
          >
            {/* Samagam Title */}
            <div className="grid gap-2">
              <dl>
                <dt className="text-sm font-medium">Samagam Title</dt>
                {title && <dd className="mt-1 break-words font-semibold">{title}</dd>}
              </dl>
              {mode === "add" && !title && (
                <p role="status" className="text-sm text-muted-foreground">
                  {publication.ready ? "Select and publish the current Samagam in Other → Website Content." : publication.notice}
                </p>
              )}
            </div>

            <FormField
              control={form.control}
              name="sewaLocationId"
              rules={{
                required: "Seva Location is required",
                validate: (value) => locationOptions.some((option) => option.value === value)
                  || "Select an available Seva Location.",
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Seva Location</FormLabel>
                  <FormControl>
                    <SearchableSelect
                      options={locationOptions}
                      value={field.value}
                      onChange={field.onChange}
                      disabled={locationsUnavailable}
                      placeholder={locations.isLoading ? "Loading locations..." : "Select Seva Location"}
                    />
                  </FormControl>
                  {locations.isError ? (
                    <p role="alert" className="text-sm text-destructive">
                      Could not load Seva Locations.{" "}
                      <button type="button" className="underline" onClick={() => void locations.refetch()}>Retry</button>
                    </p>
                  ) : !locations.isLoading && !locationOptions.length ? (
                    <p role="status" className="text-sm text-muted-foreground">
                      Add a location under Master → Seva Location before assigning duty.
                    </p>
                  ) : null}
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Department with text-based search */}
            <FormField
              control={form.control}
              name="department"
              rules={validationRules.required("Department")}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Department</FormLabel>
                  <FormControl>
                    <SearchableSelect
                      disabled={mode === "edit"}
                      options={departmentOptions}
                      value={field.value}
                      placeholder="Type to search department..."
                      onChange={handleDepartmentChange}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Date and Shift in the same row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="date"
                rules={validationRules.required("Date")}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Date</FormLabel>
                    <FormControl>
                      <Input type="date" readOnly={mode === "edit"} {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="shift"
                rules={validationRules.required("Shift")}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Shift</FormLabel>
                    <FormControl>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select Shift" />
                        </SelectTrigger>
                        <SelectContent>
                          {shiftOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Staff names are filtered by department. */}
            <FormField
              control={form.control}
              name="name"
              rules={validationRules.required("Staff Name")}
              render={() => (
                <FormItem>
                  <FormLabel>Staff Name</FormLabel>
                  <FormControl>
                    <SearchableSelect
                      options={staffForDepartment.map(staff => ({ ...staff, value: String(staff.regId ?? staff.id) }))}
                      value={String(form.watch("regId") ?? "")}
                      placeholder={
                        !selectedDepartment
                          ? "Select Department first"
                          : staffForDepartment.length === 0
                          ? "No approved staff found in this department"
                          : "Type to search staff name..."
                      }
                      disabled={
                        !selectedDepartment || staffForDepartment.length === 0
                      }
                      onChange={handleStaffChange}
                    />
                  </FormControl>
                  {selectedDepartment && staffForDepartment.length === 0 && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                      No approved staff members are available under {selectedDepartment}.
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Contact Number (Numeric only, exactly 10 digits, auto-populated) */}
            <FormField
              control={form.control}
              name="contact"
              rules={{
                ...validationRules.required("Contact Number"),
                pattern: {
                  value: /^\d{10}$/,
                  message: "Contact number must be exactly 10 digits.",
                },
              }}
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Contact Number</FormLabel>
                  <FormControl>
                    <Input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      placeholder="10-digit mobile number"
                      value={field.value}
                      onChange={(e) => {
                        // Accept only numeric values, restricted to exactly 10 digits
                        const numericVal = e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 10);
                        field.onChange(numericVal);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* In Edit mode, allow editing status if needed, but in Add mode, Status is completely removed */}
            {mode === "edit" && (
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <FormControl>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select Status" />
                        </SelectTrigger>
                        <SelectContent>
                          {dutyStatusOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </form>
        </Form>

        {form.formState.errors.root?.message && (
          <p role="alert" className="px-6 py-2 text-sm text-destructive">{form.formState.errors.root.message}</p>
        )}
        <DialogFooter className="p-4 sm:p-6 border-t bg-muted/20 flex flex-col-reverse sm:flex-row gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" form="duty-dialog-form" disabled={locationsUnavailable || form.formState.isSubmitting || (mode === "add" && !title)}>
            {mode === "edit" ? "Update Duty" : "Add Duty"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

