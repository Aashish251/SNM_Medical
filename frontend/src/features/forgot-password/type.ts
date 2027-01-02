export type SecurityQuestions = {
  email: string;
  mobileNo: string;
  favoriteFood: string;
  childhoodNickname: string;
  motherMaidenName: string;
  hobbies: string;
};

export type ResetPassword = {
  newPassword: string;
  confirmPassword: string;
};

export type ForgotPasswordRequest = SecurityQuestions;
export type ResetPasswordRequest = ResetPassword & { resetToken: string };

export interface ForgotPasswordResponse {
  success: boolean;
  data?: { resetToken: string };
  message?: string;
}

export interface ResetPasswordResponse {
  success: boolean;
  message?: string;
}
