import { Button } from "@shared/components/ui/button";
import { TextareaField, TextField } from "@shared/components/FormInputs";
import { PasswordField } from "@shared/components/FormInputs/PasswordField";
import type { RootState } from "@app/store";
import { useSelector } from "react-redux";
import { validationRules } from "@shared/lib/formValidation";

export const LoginDetailsStep = ({ form, prevStep, reset, disabled, editing = false, allowRemark = false }: any) => {
  const {
    register,
    watch,
    formState: { errors },
  } = form;

  const userType = useSelector((state: RootState) => state.auth.userType);

  return (
    <>
      {/* Responsive grid for inputs */}
      <div className="grid grid-cols-1 @xl/form:grid-cols-2 gap-5 @4xl/form:gap-6 w-full">
        {!editing && (
          <>
            <PasswordField
              label="Password"
              autoComplete="new-password"
              required
              placeholder="Enter your password"
              register={register(
                "password",
                validationRules.password({ minLength: 6, excludeOuterSpaces: true })
              )}
              error={errors.password}
            />

            <PasswordField
              label="Confirm Password"
              autoComplete="confirm-password"
              required
              register={register(
                "confirmPassword",
                validationRules.confirmPassword(() => watch("password"))
              )}
              placeholder="Re-enter password"
              error={errors.confirmPassword}
            />
          </>
        )}

        <TextField
          label="What is your favorite food?"
          required={!editing}
          register={register(
            "favoriteFood",
            validationRules.securityAnswer(
              "Favorite food",
              "favoriteFood",
              form.setValue,
              { optional: editing }
            )
          )}
          placeholder="Enter favorite food"
          error={errors.favoriteFood}
        />

        <TextField
          label="What was your childhood nickname?"
          required={!editing}
          register={register(
            "childhoodNickname",
            validationRules.securityAnswer(
              "Childhood nickname",
              "childhoodNickname",
              form.setValue,
              { optional: editing }
            )
          )}
          placeholder="Enter childhood nickname"
          error={errors.childhoodNickname}
        />

        <TextField
          label="What is your mother's maiden name?"
          required={!editing}
          register={register(
            "motherMaidenName",
            validationRules.securityAnswer(
              "Mother's maiden name",
              "motherMaidenName",
              form.setValue,
              { optional: editing }
            )
          )}
          placeholder="Enter mother's maiden name"
          error={errors.motherMaidenName}
        />

        <TextField
          label="What are your hobbies?"
          required={!editing}
          register={register(
            "hobbies",
            validationRules.securityAnswer(
              "Hobbies",
              "hobbies",
              form.setValue,
              { optional: editing }
            )
          )}
          placeholder="What are your hobbies?"
          error={errors.hobbies}
        />

        {/* Note Section - spans both columns */}
        <p className="col-span-full text-red-500 text-sm sm:text-md italic mt-2">
          {editing ? "Leave an answer blank to keep the saved answer." : "Remember your answers for password recovery."}
        </p>

        {/* Textarea Field - full width */}
        <div className="col-span-full">
          <TextareaField
            disabled={userType !== "admin" || !(editing || allowRemark)}
            label="Remark (Added by Administration Team)"
            placeholder="This field will be filled by the administration team after review"
            register={register(
              "remark",
              validationRules.remarkField(
                "Remark",
                "remark",
                form.setValue,
                { maxLength: 500 }
              )
            )}
            error={errors.remark}
          />
        </div>
      </div>

      {/* Buttons */}
      <div className="mt-8 flex flex-col sm:flex-row justify-between gap-4 w-full">
        <Button
          type="button"
          size="lg"
          onClick={prevStep}
          className="w-full sm:w-auto px-6 py-2 bg-primary rounded-2xl font-bold text-white"
        >
          Previous
        </Button>
        <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto">
          <Button
            size="lg"
            onClick={reset}
            type="button"
            className="w-full sm:w-auto px-6 py-2 bg-red-600 rounded-2xl font-bold text-white"
          >
            Reset
          </Button>
          <Button
            type="submit"
            size="lg"
            disabled={disabled}
            className="w-full sm:w-auto px-6 py-2 bg-green-600 rounded-2xl font-bold text-white"
          >
            Submit
          </Button>
        </div>
      </div>
    </>
  );
};
