import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Loader2, Printer } from "lucide-react";
import { Button } from "@admin/components/ui/button";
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
import { SelectDropdown } from "@admin/components/select-dropdown";
import { normalizeApiError } from "@shared/api/errors";
import { validationRules, trimFormValues } from "@admin/lib/form-validation";
import { patientGenderOptions } from "../data/data";
import { mapApiPatientToPatient, type Patient } from "../data/schema";
import { printPrescription } from "../printPrescription";
import {
  useGetPatientByIdQuery,
  useSavePatientRegistrationMutation,
  useUpdatePatientMutation,
} from "../services/patientsApi";

type PatientForm = {
  patientName: string;
  mobileNumber: string;
  email: string;
  address: string;
  guardianName: string;
  age: number | string;
  gender: string;
  disease: string;
};

type PatientActionDialogProps = {
  currentRow?: Patient;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function PatientsActionDialog({
  currentRow,
  open,
  onOpenChange,
}: PatientActionDialogProps) {
  const isEdit = !!currentRow;
  const patientId = currentRow?.id;
  const saving = useRef(false);

  const {
    data: detailResponse,
    isLoading: isLoadingDetails,
    isFetching: isFetchingDetails,
    isError: isDetailsError,
    error: detailsError,
  } = useGetPatientByIdQuery(patientId!, {
    skip: !open || !isEdit || !patientId,
  });

  const [savePatient, { isLoading: isSaving }] =
    useSavePatientRegistrationMutation();
  const [updatePatient, { isLoading: isUpdating }] =
    useUpdatePatientMutation();

  const form = useForm<PatientForm>({
    defaultValues: {
      patientName: "",
      mobileNumber: "",
      email: "",
      address: "",
      guardianName: "",
      age: "",
      gender: "Male",
      disease: "",
    },
  });

  useEffect(() => {
    if (open) {
      if (isEdit) {
        const fetchedItem = detailResponse?.data;
        if (fetchedItem) {
          const mapped = mapApiPatientToPatient(fetchedItem);
          form.reset({
            patientName: mapped.patientName,
            mobileNumber: mapped.mobileNumber,
            email: mapped.email,
            address: mapped.address,
            guardianName: mapped.guardianName,
            age: mapped.age ?? "",
            gender: mapped.gender ?? "",
            disease: mapped.disease,
          });
        } else if (currentRow) {
          form.reset({
            patientName: currentRow.patientName,
            mobileNumber: currentRow.mobileNumber,
            email: currentRow.email,
            address: currentRow.address,
            guardianName: currentRow.guardianName,
            age: currentRow.age ?? "",
            gender: currentRow.gender ?? "",
            disease: currentRow.disease,
          });
        }
      } else {
        form.reset({
          patientName: "",
          mobileNumber: "",
          email: "",
          address: "",
          guardianName: "",
          age: "",
          gender: "Male",
          disease: "",
        });
      }
    }
  }, [open, isEdit, detailResponse, currentRow, form]);

  useEffect(() => {
    if (open && isEdit && isDetailsError && detailsError) {
      toast.error(normalizeApiError(detailsError).message);
    }
  }, [open, isEdit, isDetailsError, detailsError]);

  const onSubmit = async (rawValues: PatientForm, shouldPrint: boolean) => {
    if (saving.current) return;
    saving.current = true;
    let printWindow: Window | null = null;
    try {
      const values = trimFormValues(rawValues);
      const fetchedItem = detailResponse?.data;
      const currentYear = new Date().getFullYear();
      const randomSuffix = Math.floor(100 + Math.random() * 900);

      if (isEdit) {
        if (patientId == null || !(fetchedItem?.date || currentRow?.registrationDate) || !(fetchedItem?.regnNo || currentRow?.regnNo)) {
          toast.error("This record needs its original registration number and visit date before it can be updated.");
          return;
        }
        const res = await updatePatient({
          id: patientId,
          regnNo: fetchedItem?.regnNo || currentRow?.regnNo,
          date: fetchedItem?.date || currentRow?.registrationDate,
          patientName: values.patientName,
          mobileNumber: values.mobileNumber,
          email: values.email,
          address: values.address,
          guardianName: values.guardianName,
          age: values.age === "" ? null : Number(values.age),
          gender: values.gender,
          disease: values.disease,
        }).unwrap();
        toast.success(res.message || "Patient updated successfully");
      } else {
        // Reserve the window during the user's action, before waiting for the new registration number.
        if (shouldPrint) printWindow = window.open("", "_blank");
        const res = await savePatient({
          regnNo: `OPD-${currentYear}-${randomSuffix}`,
          date: new Date().toISOString().split("T")[0],
          patientName: values.patientName,
          mobileNumber: values.mobileNumber,
          email: values.email,
          address: values.address,
          guardianName: values.guardianName,
          age: values.age === "" ? null : Number(values.age),
          gender: values.gender,
          disease: values.disease,
        }).unwrap();
        toast.success(res.message || "Patient created successfully");
        if (shouldPrint) {
          try {
            if (!res.data || !printPrescription(mapApiPatientToPatient(res.data), printWindow)) {
              throw new Error("Print window or saved patient unavailable");
            }
          } catch {
            printWindow?.close();
            toast.info("Patient saved. Select the patient in the list to print their prescription.");
          }
        }
      }
      form.reset();
      onOpenChange(false);
    } catch (err) {
      printWindow?.close();
      toast.error(normalizeApiError(err).message);
    } finally {
      saving.current = false;
    }
  };

  const isBusyLoadingDetails = isEdit && (isLoadingDetails || isFetchingDetails);
  const isSubmitting = isSaving || isUpdating;

  return (
    <Dialog
      open={open}
      onOpenChange={(state) => {
        if (!isSubmitting) {
          form.reset();
          onOpenChange(state);
        }
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader className="text-start">
          <DialogTitle>{isEdit ? "Edit Patient" : "Add New Patient"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update patient details here."
              : "Register new patient record here."}{" "}
            Click save when you&apos;re done.
          </DialogDescription>
        </DialogHeader>

        {isBusyLoadingDetails ? (
          <div className="flex h-64 items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span>Fetching patient details...</span>
          </div>
        ) : (
          <div className="min-w-0 py-1 sm:max-h-[min(26.25rem,50dvh)] sm:overflow-y-auto sm:pe-3">
            <Form {...form}>
              <form
                id="patient-form"
                onSubmit={(event) => {
                  const submitter = (event.nativeEvent as SubmitEvent).submitter;
                  const shouldPrint = !isEdit && submitter instanceof HTMLButtonElement && submitter.value === "print";
                  void form.handleSubmit((values) => onSubmit(values, shouldPrint))(event);
                }}
                className="space-y-4 px-0.5"
              >
                <FormField
                  control={form.control}
                  name="patientName"
                  rules={validationRules.required("Patient Name")}
                  render={({ field }) => (
                    <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                      <FormLabel className="sm:col-span-2 sm:text-end">Patient Name</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="John Doe"
                          className="min-w-0 sm:col-span-4"
                          autoComplete="off"
                          disabled={isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="sm:col-span-4 sm:col-start-3" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="mobileNumber"
                  rules={validationRules.mobileNumber}
                  render={({ field }) => (
                    <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                      <FormLabel className="sm:col-span-2 sm:text-end">Mobile Number</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="+91 9876543210"
                          className="min-w-0 sm:col-span-4"
                          disabled={isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="sm:col-span-4 sm:col-start-3" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  rules={validationRules.requiredEmail("Email")}
                  render={({ field }) => (
                    <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                      <FormLabel className="sm:col-span-2 sm:text-end">Email</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="john@example.com"
                          className="min-w-0 sm:col-span-4"
                          disabled={isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="sm:col-span-4 sm:col-start-3" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="guardianName"
                  rules={validationRules.required("Father / Spouse Name")}
                  render={({ field }) => (
                    <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                      <FormLabel className="sm:col-span-2 sm:text-end">Father/Spouse</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Robert Doe"
                          className="min-w-0 sm:col-span-4"
                          disabled={isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="sm:col-span-4 sm:col-start-3" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="age"
                  rules={{
                    ...validationRules.required("Age"),
                    ...validationRules.age,
                  }}
                  render={({ field }) => (
                    <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                      <FormLabel className="sm:col-span-2 sm:text-end">Age</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          placeholder="30"
                          className="min-w-0 sm:col-span-4"
                          disabled={isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="sm:col-span-4 sm:col-start-3" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="gender"
                  rules={validationRules.required("Gender")}
                  render={({ field }) => (
                    <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                      <FormLabel className="sm:col-span-2 sm:text-end">Gender</FormLabel>
                      <SelectDropdown
                        defaultValue={field.value}
                        onValueChange={field.onChange}
                        placeholder="Select gender"
                        className="min-w-0 sm:col-span-4"
                        disabled={isSubmitting}
                        items={patientGenderOptions.map(({ label, value }) => ({
                          label,
                          value,
                        }))}
                      />
                      <FormMessage className="sm:col-span-4 sm:col-start-3" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="address"
                  rules={validationRules.required("Address")}
                  render={({ field }) => (
                    <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                      <FormLabel className="sm:col-span-2 sm:text-end">Address</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="123 Main St, New Delhi"
                          className="min-w-0 sm:col-span-4"
                          disabled={isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="sm:col-span-4 sm:col-start-3" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="disease"
                  rules={validationRules.required("Disease / Reason")}
                  render={({ field }) => (
                    <FormItem className="grid grid-cols-1 items-center sm:grid-cols-6 space-y-0 gap-x-4 gap-y-1">
                      <FormLabel className="sm:col-span-2 sm:text-end">Disease</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Fever & Flu"
                          className="min-w-0 sm:col-span-4"
                          disabled={isSubmitting}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage className="sm:col-span-4 sm:col-start-3" />
                    </FormItem>
                  )}
                />
              </form>
            </Form>
          </div>
        )}

        <DialogFooter>
          <Button
            type="submit"
            form="patient-form"
            disabled={isBusyLoadingDetails || isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="me-2 h-4 w-4 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              "Save changes"
            )}
          </Button>
          {!isEdit && (
            <Button type="submit" form="patient-form" value="print" disabled={isSubmitting}>
              <Printer size={16} /> Save &amp; Print
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
