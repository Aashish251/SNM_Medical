import type { FormValues } from "@shared/types/CommonType";

type ProfileFormDataOptions = {
  id?: string | number;
  includeCredentials?: boolean;
  includeRemark?: boolean;
};

export function createRegistrationFormData(
  data: FormValues,
  options?: { includeRemark?: boolean }
) {
  return createProfileFormData(data, {
    includeCredentials: true,
    includeRemark: options?.includeRemark ?? false,
  });
}

export function createUpdateProfileFormData(
  data: FormValues,
  id: string | number
) {
  return createProfileFormData(data, { id, includeRemark: true });
}

function createProfileFormData(data: FormValues, options: ProfileFormDataOptions) {
  const formData = new FormData();
  const clean = (value: unknown) => String(value ?? "").trim().replace(/\s+/g, " ");

  if (options.id !== undefined) {
    formData.append("id", String(options.id));
  }

  formData.append("fullName", clean(data.fullName));
  formData.append("email", clean(data.email).toLowerCase());
  formData.append("mobileNo", clean(data.mobileNo));
  formData.append("dateOfBirth", clean(data.dateOfBirth));
  formData.append("address", clean(data.address));
  formData.append("stateId", String(data.stateId || ""));
  formData.append("cityId", String(data.cityId || ""));
  formData.append("departmentId", String(data.departmentId || ""));
  formData.append("qualificationId", String(data.qualificationId || ""));
  formData.append("title", data.title || (options.includeCredentials ? "" : "Mr"));
  formData.append("age", String(data.age || 0));
  formData.append("shiftTimeId", data.shiftTimeId || "");
  formData.append("availableDayId", data.availableDayId || "");
  formData.append("gender", data.gender || (options.includeCredentials ? "" : "Male"));
  formData.append("userType", data.userType || "ms");
  formData.append("experience", String(parseFloat(String(data.experience || 0)) || 0));
  formData.append("lastSewa", clean(data.lastSewa));
  formData.append("recommendedBy", clean(data.recommendedBy));
  formData.append("samagamHeldIn", clean(data.samagamHeldIn));
  formData.append("favoriteFood", clean(data.favoriteFood));
  formData.append("childhoodNickname", clean(data.childhoodNickname));
  formData.append("motherMaidenName", clean(data.motherMaidenName));
  formData.append("hobbies", clean(data.hobbies));

  if (options.includeCredentials) {
    formData.append("password", data.password);
    formData.append("confirmPassword", data.confirmPassword || "");
  }

  if (options.includeRemark) {
    formData.append("remark", clean(data.remark));
  }

  appendFileListValue(formData, "profilePic", data.profilePic);
  appendFileListValue(formData, "certificate", data.certificate);

  return formData;
}

function appendFileListValue(
  formData: FormData,
  fieldName: "profilePic" | "certificate",
  value: unknown
) {
  if (value instanceof File) {
    formData.append(fieldName, value);
  } else if (typeof FileList !== "undefined" && value instanceof FileList && value.length > 0) {
    formData.append(fieldName, value[0]);
  } else if (Array.isArray(value) && value.length > 0 && value[0] instanceof File) {
    formData.append(fieldName, value[0]);
  }
}
