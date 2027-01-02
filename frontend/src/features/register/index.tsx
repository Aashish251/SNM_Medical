import { useState } from "react";
import { motion } from "framer-motion";
import { STEPS, requiredFields } from "@shared/config/common";
import { useRegistrationForm } from "./hooks/useRegistrationForm";
import {
  Stepper,
  PersonalDetailsStep,
  ProfessionalDetailsStep,
  LoginDetailsStep,
} from "@widgets/registration-wizard";
import { useRegisterUserMutation } from "./services";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import type { FormValues } from "@shared/types/CommonType";
import { normalizeApiError } from "@shared/api/errors";
import { reportError } from "@shared/lib/monitoring";
import LoadingSpinner from "@shared/components/LoadingSpinner";
import { createRegistrationFormData } from "@entities/registration";
import { ApiErrorDialog } from "@shared/components/ApiErrorDialog";
import { trimFormValues } from "@shared/lib/formValidation";

const Register = () => {
  const [triggerRegisterUser] = useRegisterUserMutation();
  const navigate = useNavigate();
  const [disabled, setDisabled] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const {
    currentStep,
    setCurrentStep,
    nextStep,
    prevStep,
    resetStep,
    dropdownOption,
    dropdownLoading,
    dropdownError,
    retryDropdowns,
    cities,
    citiesLoading,
    form,
  } = useRegistrationForm();

  // Show loading spinner until dropdown data is loaded
  if (dropdownLoading) {
    return <LoadingSpinner />;
  }

  if (!dropdownOption || dropdownError) {
    return (
      <div className="mx-auto max-w-lg pt-32 text-center" role="alert">
        <p>Unable to load the registration options.</p>
        <button type="button" className="underline" onClick={() => void retryDropdowns()}>Retry</button>
      </div>
    );
  }

  const { handleSubmit } = form;

  const onSubmit = async (data: FormValues) => {
    try {
      setDisabled(true);

      const trimmedData = trimFormValues(data);

      // Validate all required fields
      const allRequiredFields: (keyof FormValues)[] = [
        ...requiredFields[1],
        ...requiredFields[2],
        ...requiredFields[3],
      ];
      const missingFields = allRequiredFields.filter((field) => {
        const val = trimmedData[field];
        if (val === undefined || val === null || val === "") return true;
        if (typeof val === "string" && val.trim().length === 0) return true;
        return false;
      });

      if (missingFields.length > 0) {
        setSubmitError(`Missing required fields: ${missingFields.join(", ")}`);
        setDisabled(false);
        return;
      }

      const formData = createRegistrationFormData(trimmedData);

      await triggerRegisterUser(formData).unwrap();
      toast.success("Request received. If you already have an account, sign in or reset your password.");
      setDisabled(false);
      navigate("/login"); // redirect on success
    } catch (error) {
      setDisabled(false);
      reportError(error, { source: "registration" });
      setSubmitError(normalizeApiError(error).message);
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen flex flex-col items-center font-sans pt-[120px] md:pt-[90px] lg:pt-[100px]">
      <ApiErrorDialog message={submitError} onClose={() => setSubmitError("")} />
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <Stepper
          steps={STEPS}
          currentStep={currentStep}
          onStepClick={(stepId) =>
            currentStep >= stepId && setCurrentStep(stepId)
          }
        />

        <div className="text-center mb-8">
          <h2 className="text-3xl font-serif font-bold bg-to-two-right-theme-gradient bg-clip-text text-transparent tracking-wide">
            {STEPS[currentStep - 1].title} Details
          </h2>
        </div>

        <motion.form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (currentStep === 3 && !disabled) void handleSubmit(onSubmit)(event);
          }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="@container/form rounded-2xl border-2 border-gray-200 bg-white p-4 shadow-xl sm:p-6"
        >
          {currentStep === 1 && (
            <PersonalDetailsStep
              form={form}
              dropdownOption={dropdownOption}
              cities={cities}
              citiesLoading={citiesLoading}
              nextStep={nextStep}
              reset={() => resetStep(1)}
            />
          )}

          {currentStep === 2 && (
            <ProfessionalDetailsStep
              form={form}
              dropdownOption={dropdownOption}
              nextStep={nextStep}
              prevStep={prevStep}
              reset={() => resetStep(2)}
            />
          )}

          {currentStep === 3 && (
            <LoginDetailsStep
              form={form}
              prevStep={prevStep}
              disabled={disabled}
              setDisabled={setDisabled}
              reset={() => resetStep(3)}
            />
          )}
        </motion.form>
      </div>
    </div>
  );
};

export default Register;
