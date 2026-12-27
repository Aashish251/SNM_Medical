import { Input } from "@shared/components/ui/input";
import { FieldErrorText, RequiredMark } from "./FormHelpers";
import type { UseFormRegisterReturn, FieldError } from "react-hook-form";

interface TextFieldProps {
  label: string;
  register: UseFormRegisterReturn;
  placeholder?: string;
  required?: boolean;
  error?: FieldError | null;
  type?: string;
  readOnly?: boolean;
  value?: string | number;
  autoComplete?: string;
  className?: string;
  disabled?: boolean;
  maxLength?: number;
  max?: string | number;
  inputClassName?: string;
  showError?: boolean;
}

export const TextField = ({
  label,
  register,
  placeholder,
  required = false,
  autoComplete,
  value,
  error,
  type = "text",
  readOnly = false,
  disabled = false,
  className = "",
  max,
  maxLength,
  inputClassName = "",
  showError = true,
}: TextFieldProps) => {
  const inputProps = value ? { defaultValue: value } : {};
  return (
    <div className={`space-y-2 ${className}`}>
      <label className="text-sm font-medium text-gray-700">
        {label} {required && <RequiredMark />}
      </label>
      <div className="relative">
        <Input
          type={type}
          max={max}
          maxLength={maxLength}
          className={inputClassName}
          placeholder={placeholder}
          readOnly={readOnly}
          disabled={disabled}
          autoComplete={autoComplete}
          {...register}
          {...inputProps}
        />
      </div>
      {showError && <FieldErrorText message={error?.message} />}
    </div>
  );
};
