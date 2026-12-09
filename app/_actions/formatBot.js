"use server";
import { errorFields, logger } from "@/app/_lib/logger";

// base imports
import fs from "node:fs/promises";
import {
  KEYWORD_CONTEXT,
  localizeCsml,
  markRtl,
} from "@/app/_lib/csmlStrings.mjs";
import { localeDir } from "@/app/_i18n/locales";
import { csmlTranslator } from "@/app/_lib/csmlCatalog.mjs";
import {
  FAQ_INTRO,
  FAQ_OTHER,
  NO_FAQ,
  PROBLEMS_INTRO,
} from "@/app/_lib/csmlFormatStrings.mjs";
import { prisma } from "@/lib/prisma";
import { renderTemplate } from "@/app/_lib/templateCsml";

const schema = [
  "about",
  "activationInstructions",
  // 'adminPhones',
  "botType",
  "botName",
  "countryCode",
  "csv",
  "description",
  "faq",
  "helpInstructions",
  "locations",
  "maxCodes",
  "name",
  "phone",
  // 'plans',
  "problems",
  "privacyPolicy",
  "referral",
  "responseTime",
  "safetyTips",
  "storageAccess",
  "vpnName",
];

export const createPasscode = async () => {
  const array = new Uint32Array(4);
  const bytes = crypto.getRandomValues(array);
  const result = Buffer.from(bytes).toString("hex", 0, 6).toUpperCase();

  return result;
};

// format the name of the bot for bitpart bot id
export const formatBotName = async (botName, username) => {
  let formattedBotName = botName.replace(/\s/g, "_");
  formattedBotName = `${formattedBotName}_${username}`;

  return formattedBotName;
};

// format the csml string for bitpart
export const formatCsml = async (
  data,
  passcode,
  language = "en",
  defaultLanguage = language,
) => {
  if (data.botType === "custom") {
    const template = data.templateId
      ? await prisma.botTemplate.findUnique({
          where: { id: data.templateId },
          select: { csml: true },
        })
      : null;

    if (!template) {
      throw new Error("This bot's template no longer exists.");
    }

    return renderTemplate(template.csml, passcode);
  }

  const file = `./csml/${data.botType}.csml`;
  let csml = "";
  let formattedCsml = "";

  const template = await fs.readFile(file, "utf8", (err, data) => {
    if (err) {
      logger.error(errorFields(err), "failed to read csml template");
      return;
    }
    return data;
  });

  const translate = csmlTranslator(language);
  const tr = (id) => translate("formatBot", id) ?? id;

  const fromDefault = csmlTranslator(defaultLanguage);
  csml = localizeCsml(template, data.botType, translate, (word) =>
    word === "language"
      ? [fromDefault(KEYWORD_CONTEXT, word)?.toLowerCase()]
      : [],
  );

  schema.map((field) => {
    // fill in csml template with data
    if (csml.includes(`[${field}]`)) {
      let length = 0;

      if (typeof data[field] == "object") {
        length = data[field].length;

        // handle location fields differently for esim and vpn
        if (data.botType === "esim") {
          if (field === "locations") {
            // fields specific to esim locations
            let places = "";

            data[field].map((f, i) => {
              places = places + `\n${i + 1}. ${f.place}`;
            });

            csml = csml.replace(`[${field}]`, places);
            csml = csml.replace(`[${field}.length]`, length + 1);
          }
        } else if (data.botType === "vpn") {
          if (field === "locations") {
            // fields specific to vpn locations
            let places = "";

            data[field].map((f, i) => {
              if (i === data[field].length - 1) {
                places = places + `${f.place}`;
              } else {
                places = places + `${f.place}, `;
              }
            });

            csml = csml.replace(`[${field}]`, places);
            csml = csml.replace(`[${field}.length]`, length + 1);
          }
        }

        if (field === "faq") {
          // fields specific to FAQ
          let questions = "";
          let answers = "";

          if (data[field].length) {
            questions = tr(FAQ_INTRO);

            data[field].map((f, i) => {
              if (f.question.length) {
                questions = questions + `${i + 1}. ${f.question}\n`;
              }

              if (f.answer.length) {
                answers =
                  answers +
                  `if (event == ${i + 1}) {
                say "${f.answer}"
                goto check_if_solved_step
              } else `;
              }
            });

            questions =
              questions + `${data[field].length + 1}. ${tr(FAQ_OTHER)}`;

            csml = csml.replaceAll(`[${field}.length]`, length + 1);
            csml = csml.replace(`[${field}.answers]`, answers);
          } else {
            questions = tr(NO_FAQ);
            csml = csml.replace("[faq.answers]", "");
          }

          csml = csml.replace(`[${field}]`, questions);
        } else if (field === "problems") {
          // fields specific to problem and solutions
          let problems = "";
          let solutions = "";

          if (data[field].length) {
            problems = tr(PROBLEMS_INTRO);

            data[field].map((f, i) => {
              if (f.problem.length) {
                problems = problems + `${i + 1}. ${f.problem}\n`;
              }

              if (f.solution.length) {
                solutions =
                  solutions +
                  `if (event == ${i + 1}) {
                say "${f.solution}"
                goto check_if_solved_step
              } else `;
              }
            });

            csml = csml.replaceAll(`[${field}.length]`, length + 1);
            csml = csml.replaceAll(`[${field}.solutions]`, solutions);
          } else {
            problems = tr(NO_FAQ);
            csml = csml.replace("[problems.solutions]", "");
          }

          csml = csml.replaceAll(`[${field}]`, problems);
        }
      } else {
        csml = csml.replaceAll(`[${field}]`, data[field]);
      }

      csml = csml.replaceAll(`[passcode]`, passcode);

      formattedCsml = csml;
    }
  });

  return localeDir(language) === "rtl" ? markRtl(formattedCsml) : formattedCsml;
};

// format the json string to create a bot, to send to bitpart
export const formatCreateBotData = async (data, formattedCsml) => {
  const formattedPhone = await formatPhone(data.phone, data.countryCode);

  const jsonCreateBot = {
    message_type: "CreateBot",
    data: {
      id: formattedPhone,
      name: data.botName,
      flows: [
        {
          id: "Default",
          name: "Default",
          content: formattedCsml,
          commands: [],
        },
      ],
      default_flow: "Default",
    },
  };

  const jsonStringCreateBot = JSON.stringify(jsonCreateBot);

  return jsonStringCreateBot;
};

// format the bot phone correctly for bitpart
export const formatPhone = async (phone, countryCode) => {
  let formattedPhone = `${countryCode} ${phone}`;
  // formattedPhone = formattedPhone.replace(/^(\+)|\D/g, "$1");
  formattedPhone = `+${formattedPhone}`;

  return formattedPhone;
};
