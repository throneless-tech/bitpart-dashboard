"use server";
import { t } from "@lingui/core/macro";
import { traceAction } from "@/app/_lib/otel";
import { errorFields, logger } from "@/app/_lib/logger";
import { recordSignup as countSignup } from "@/app/_lib/events";
import { isReservedUsername } from "@/app/_lib/admin-list";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { signupSchema } from "../_lib/definitions";
import { getI18n } from "@/app/_i18n/server";
import { isPlaceholderEmail } from "@/app/_lib/placeholderEmail";
import {
  accountExists,
  createAccount,
  sendConfirmation,
} from "@/app/_lib/createAccount";
import {
  clientIp,
  recordSignup,
  signupAllowed,
} from "@/app/_lib/signupRateLimit";

export const register = traceAction(
  "action.register",
  async (prevState, formData) => {
    let redirectPath = null;

    const password = formData.get("password");
    const passwordConfirm = formData.get("passwordConfirm");
    const username = formData.get("username");
    // email is optional; normalize a blank field to null so it doesn't collide
    // on the unique constraint or match other email-less accounts
    const email = formData.get("email")?.trim().toLowerCase() || null;

    try {
      // validate form fields
      try {
        await signupSchema(await getI18n()).validate({ username, password });
      } catch (validationError) {
        countSignup({ email, outcome: "invalid" });
        return {
          error: {
            [validationError.path ?? "general"]: validationError.message,
          },
        };
      }

      // If the passwords do not match, return early
      if (password !== passwordConfirm) {
        countSignup({ email, outcome: "invalid" });
        return {
          error: {
            passwordConfirm: t(await getI18n())`Passwords do not match.`,
          },
        };
      }

      if (isReservedUsername(username)) {
        countSignup({ email, outcome: "duplicate" });
        return {
          error: {
            username: t(await getI18n())`This username isn't available.`,
          },
        };
      }

      const ip = clientIp(await headers());

      if (!(await signupAllowed(ip))) {
        countSignup({ email, outcome: "rate_limited" });
        return {
          error: {
            general: t(
              await getI18n(),
            )`Too many accounts have been created from your network recently. Please try again later.`,
          },
        };
      }

      if ((await accountExists(username, email)) || isPlaceholderEmail(email)) {
        countSignup({ email, outcome: "duplicate" });
        return {
          error: {
            username: t(
              await getI18n(),
            )`A user with these credentials already exists.`,
          },
        };
      }

      const user = await createAccount({ username, email, password });

      await recordSignup(ip);
      countSignup({ email, outcome: "ok", userId: user?.id });

      if (email) {
        try {
          await sendConfirmation(email);
        } catch (error) {
          // the account is created either way; they can resend from settings
          logger.warn(errorFields(error), "failed to send confirmation email");
        }
      }

      redirectPath = "/login?message=SignUpSuccess";
    } catch (e) {
      countSignup({ email, outcome: "error" });
      logger.error(errorFields(e), "sign-up failed");

      return {
        error: {
          general: e.message,
        },
      };
    } finally {
      if (redirectPath) {
        return redirect(redirectPath); // eslint-disable-line no-unsafe-finally
      }
    }
  },
);
