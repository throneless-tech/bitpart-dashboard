// form validation imports
import * as yup from "yup";
import { t } from "@lingui/core/macro";
import { i18nFor } from "@/app/_i18n/instance";

import { expireTimerSeconds } from "@/app/_lib/expireTimer";

const phoneRegExp =
  /^((\\+[1-9]{1,4}[ \\-]*)|(\\([0-9]{2,3}\\)[ \\-]*)|([0-9]{2,4})[ \\-]*)*?[0-9]{3,4}?[ \\-]*[0-9]{3,4}?$/;

export const botSchema = (i18n = i18nFor()) =>
  yup.object({
    botType: yup.string().required(t(i18n)`Choose a bot type`),
    botName: yup.string().required(t(i18n)`Bot name is required`),
    expireTimer: yup.string().optional(),
    expireTimerCustomValue: yup.string().when("expireTimer", {
      is: "custom",
      then: () =>
        yup
          .string()
          .required(t(i18n)`Enter a time`)
          .test(
            "valid-expire-timer",
            t(i18n)`Enter a whole number greater than 0, up to about 68 years`,
            function () {
              return expireTimerSeconds(this.parent) !== null;
            },
          ),
    }),
    expireTimerCustomUnit: yup.string().optional(),
    // phone: yup.string().matches(phoneRegExp, {
    //   message: "Phone number is not valid",
    //   excludeEmptyString: true,
    // }),
    // countryCode: yup.string().optional(),
    name: yup.string().required(t(i18n)`Name is required`),
    description: yup.string().when("botType", {
      is: "broadcast" || "helpdesk" || "esim" || "vpn",
      then: () => yup.string().required(t(i18n)`Description is required`),
    }),
    about: yup.string().when("botType", {
      is: "broadcast",
      then: () => yup.string().optional(),
    }),
    safetyTips: yup.string().when("botType", {
      is: "broadcast",
      then: () => yup.string().optional(),
    }),
    // adminPhones: yup.array().when("botType", {
    //   is: "broadcast" || "tipline" || "helpdesk" || "esim" || "vpn",
    //   then: () => yup.array()
    //     .of(
    //       yup.object({
    //         code: yup.string(),
    //         number: yup.string(),
    //       })
    //     )
    // }),
    faq: yup.array().when("botType", {
      is: "broadcast",
      then: () =>
        yup
          .array()
          .of(
            yup.object({
              question: yup.string().required(t(i18n)`Question is required`),
              answer: yup.string().required(t(i18n)`Answer is required`),
            }),
          )
          .optional(),
    }),
    privacyPolicy: yup.string().when("botType", {
      is: "esim" || "helpdesk" || "tipline",
      then: () => yup.string().required(t(i18n)`Privacy policy is required`),
    }),
    activationInstructions: yup.string().when("botType", {
      is: "esim" || "vpn",
      then: () => yup.string().optional(),
    }),
    helpInstructions: yup.string().when("botType", {
      is: "esim",
      then: () => yup.string().optional(),
    }),
    locations: yup.array().when("botType", {
      is: "esim" || "vpn",
      then: () =>
        yup
          .array()
          .of(
            yup.object({
              place: yup.string().required(t(i18n)`A location is required`),
            }),
          )
          .optional(),
    }),
    plans: yup.array().when("botType", {
      is: "esim" || "vpn",
      then: () =>
        yup
          .array()
          .of(
            yup.object({
              amount: yup.string().required(t(i18n)`An amount is required`),
              length: yup
                .string()
                .required(t(i18n)`A length of time is required`),
            }),
          )
          .optional(),
    }),
    referral: yup.string().when("botType", {
      is: "helpdesk" || "broadcast",
      then: () =>
        yup
          .string()
          .required(
            t(
              i18n,
            )`A referral or emergency contact person or place is required`,
          ),
    }),
    responseTime: yup
      .string(t(i18n)`Enter a length of time, in hours, days or weeks etc.`)
      .when("botType", {
        is: "helpdesk" || "vpn",
        then: () =>
          yup
            .string(
              t(i18n)`Enter a length of time, in hours, days or weeks etc.`,
            )
            .optional(),
      }),
    storageAccess: yup.string().when("botType", {
      is: "helpdesk",
      then: () => yup.string().optional(),
    }),
    problems: yup.array().when("botType", {
      is: "helpdesk",
      then: () =>
        yup
          .array()
          .of(
            yup.object({
              problem: yup.string().required(t(i18n)`A problem is required`),
              solution: yup.string().required(t(i18n)`A solution is required`),
            }),
          )
          .optional(),
    }),
    maxCodes: yup.number().when("botType", {
      is: "vpn",
      then: () => yup.number(),
    }),
    // vpnName: yup.string().when("botType", {
    //   is: "vpn",
    //   then: () => yup.string().required('Name of the VPN service is required'),
    // }),
  });
