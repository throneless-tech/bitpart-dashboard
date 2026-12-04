import { object, string } from "yup";
import { t } from "@lingui/core/macro";
import { i18nFor } from "@/app/_i18n/instance";

// minimum length for new passwords (sign-up, reset and change). older
// accounts may have shorter passwords, so logging in doesn't enforce it.
export const MIN_PASSWORD_LENGTH = 15;

export const passwordLengthMessage = (i18n = i18nFor()) => {
  const length = MIN_PASSWORD_LENGTH;
  return t(i18n)`Password must contain at least ${length} characters`;
};

export const PASSWORD_LENGTH_MESSAGE = `Password must contain at least ${MIN_PASSWORD_LENGTH} characters`;

export const loginSchema = (i18n = i18nFor()) =>
  object({
    username: string().required(t(i18n)`Enter your username`),
    password: string().required(t(i18n)`Enter your password`),
  });

export const signupSchema = (i18n = i18nFor()) =>
  object({
    username: string().required(t(i18n)`Enter your username`),
    password: string()
      .min(MIN_PASSWORD_LENGTH, passwordLengthMessage(i18n))
      .required(t(i18n)`Enter your password`),
  });
