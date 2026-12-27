import { useState, type FC } from "react";
import { Button } from "@shared/components/ui/button";
import { TextField } from "@shared/components/FormInputs/TextField";
import { DUMMY } from "@shared/config/common";
import type { UseFormReturn } from "react-hook-form";
import type { FormValues, CityItem } from "@shared/types/CommonType";
import {
  FieldErrorText,
  FileUploadField,
  NumberField,
  SelectField,
  TextareaField,
} from "@shared/components/FormInputs";
import { SearchableSelect } from "@shared/components/FormInputs/SearchableSelect";
import { isValidBirthdate } from "@shared/lib/utils";
import { requiredFields } from "@shared/config/common";
import { createFileValidation, validationRules } from "@shared/lib/formValidation";
import { toast } from "@shared/lib/toast";
import { ApiErrorDialog } from "@shared/components/ApiErrorDialog";

interface PersonalDetailsStepProps {
  form: UseFormReturn<FormValues>;
  dropdownOption?: any;
  cities: CityItem[];
  citiesLoading: boolean;
  nextStep: (skipValidation?: boolean) => Promise<boolean>;
  reset: () => void;
  existingProfilePic?: string;
  checkAvailability?: (identity: Pick<FormValues, "email" | "mobileNo">) => Promise<{
    emailExists: boolean;
    mobileExists: boolean;
    available: boolean;
  } | undefined>;
}

export const PersonalDetailsStep: FC<PersonalDetailsStepProps> = ({
  form,
  dropdownOption,
  cities,
  citiesLoading,
  nextStep,
  reset,
  existingProfilePic,
  checkAvailability,
}) => {
  const [checking, setChecking] = useState(false);
  const [duplicateMessage, setDuplicateMessage] = useState("");
  const {
    control,
    register,
    formState: { errors },
    watch,
  } = form;


  const selectedStateId = watch("stateId");
  const states = Array.isArray(dropdownOption?.data?.states)
    ? dropdownOption.data.states
    : [];

  const handleNext = async () => {
    form.clearErrors("root");
    setChecking(true);
    try {
      const valid = await form.trigger(requiredFields[1]);
      if (!valid) {
        toast.error("Please fill all required fields correctly before proceeding.");
        return;
      }
      if (checkAvailability) {
        const [email, mobileNo] = form.getValues(["email", "mobileNo"]);
        const result = await checkAvailability({ email, mobileNo });
        // The page-level reset is also available while the request is pending.
        if (email !== form.getValues("email") || mobileNo !== form.getValues("mobileNo")) return;

        if (result?.emailExists) form.setError("email", { type: "duplicate", message: "This email is already registered." });
        if (result?.mobileExists) form.setError("mobileNo", { type: "duplicate", message: "This contact number is already registered." });
        if (result?.emailExists || result?.mobileExists) {
          const fields = [result.emailExists && "email address", result.mobileExists && "contact number"]
            .filter(Boolean).join(" and ");
          setDuplicateMessage(`Please change the ${fields} to continue.`);
          return;
        }
        if (result?.available !== true || result.emailExists !== false || result.mobileExists !== false) {
          form.setError("root", { message: "Could not verify the email and contact number. Please try again." });
          return;
        }
      }
    } catch {
      form.setError("root", { message: "Could not verify the email and contact number. Please try again." });
      return;
    } finally {
      setChecking(false);
    }
    await nextStep(true);
  };

  return (
    <div className="p-4 sm:p-8">
      <fieldset disabled={checking} className="grid min-w-0 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
        {/* Title */}
        <SelectField
          label="Title"
          name="title"
          control={control}
          options={DUMMY.titles}
          valueKey="value"
          labelKey="label"
          required
          placeholder="Select title"
        />

        {/* Full Name */}
        <TextField
          label="Full Name"
          required
          register={register(
            "fullName",
            validationRules.trimmedAlphabetic(
              "Full name",
              "fullName",
              form.setValue,
              { required: true, maxLength: 50 }
            )
          )}
          placeholder="Enter full name"
          error={errors.fullName}
        />

        {/* Contact */}
        <NumberField
          label="Contact Number"
          required
          maxLength={10}
          register={register("mobileNo", {
            ...validationRules.mobileNumber,
            onChange: () => {
              if (errors.mobileNo) {
                form.clearErrors("mobileNo");
              }
            },
          })}
          placeholder="Enter 10-digit mobile number"
          error={errors.mobileNo}
        />

        {/* Gender */}
        <SelectField
          label="Gender"
          name="gender"
          control={control}
          options={DUMMY.genders}
          valueKey="id"
          labelKey="label"
          required
          placeholder="Select gender"
        />

        {/* Email */}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          register={register(
            "email",
            validationRules.emailField(
              "Email address",
              "email",
              form.setValue,
              {
                onChange: () => {
                  if (errors.email) {
                    form.clearErrors("email");
                  }
                },
              }
            )
          )}
          placeholder="Enter email address"
          error={errors.email}
        />

        {/* Birthdate & Age */}
        <div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <TextField
              label="Birthdate"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              required
              register={register("dateOfBirth", {
                required: "Birthdate is required",
                validate: {
                  validDate: (value) => {
                    if (!value) return true;
                    return isValidBirthdate(value)
                      || "Enter a valid birthdate no more than 120 years ago";
                  },
                },
              })}
              placeholder="DD/MM/YYYY"
              error={errors.dateOfBirth}
              showError={false}
            />

            <TextField
              label="Age"
              readOnly
              register={register("age", { required: "Age is required" })}
              placeholder="Auto calculated"
              error={errors.age}
              showError={false}
            />
          </div>
          <FieldErrorText
            message={errors.dateOfBirth?.message || errors.age?.message}
            className="whitespace-nowrap"
          />
        </div>

        {/* State */}
        <SearchableSelect
          control={control}
          name="stateId"
          label="State"
          options={states}
          labelKey="state_name"
          valueKey="id"
          required
          onChange={(nextState) => {
            if (String(nextState) !== String(selectedStateId)) form.setValue("cityId", "", { shouldDirty: true });
          }}
          placeholder="Select state"
        />

        {/* City */}
        <SearchableSelect
          control={control}
          name="cityId"
          label="City"
          options={cities}
          labelKey="city_name"
          valueKey="id"
          required
          disabled={!selectedStateId || citiesLoading}
          placeholder="Select city"
        />

        {/* Profile Picture */}
        <FileUploadField
          label="Profile Picture"
          existingUrl={existingProfilePic}
          accept=".jpg,.jpeg,.png"
          selectedFile={watch("profilePic")}
          register={register("profilePic", {
            validate: createFileValidation({
              allowedExtensions: ["jpg", "jpeg", "png"],
              maxSizeMB: 2,
              existingUrl: existingProfilePic,
            }),
          })}
          error={errors.profilePic}
        />

        {/* Address */}
        <div className="col-span-1 sm:col-span-2 md:col-span-3">
          <TextareaField
            label="Address"
            placeholder="Enter address"
            required
            register={register(
              "address",
              validationRules.trimmedRequired(
                "Address",
                "address",
                form.setValue,
                { minLength: 5, maxLength: 500 }
              )
            )}
            error={errors.address}
          />
        </div>
      </fieldset>

      {/* Buttons */}
      <div className="mt-8 flex flex-col sm:flex-row justify-end gap-4">
        <Button
          size="lg"
          type="button"
          className="bg-red-600 rounded-2xl font-bold text-white"
          onClick={reset}
          disabled={checking}
        >
          Reset
        </Button>
        <Button type="button" size="lg" onClick={handleNext} disabled={checking} className="bg-primary rounded-2xl font-bold text-white">
          {checking && checkAvailability ? "Checking..." : "Next"}
        </Button>
      </div>
      {errors.root?.message && <p role="alert" className="mt-3 text-sm text-red-600 text-right">{errors.root.message}</p>}
      <ApiErrorDialog
        title="Registration details already in use"
        message={duplicateMessage}
        actionLabel="Edit details"
        onClose={() => setDuplicateMessage("")}
        restoreFocus={() => form.setFocus(form.getFieldState("mobileNo").error?.type === "duplicate" ? "mobileNo" : "email")}
      />
    </div>
  );
};
