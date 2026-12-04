"use client";
import { Trans, useLingui } from "@lingui/react/macro";

// base imports
import { useEffect } from "react";
import { useFieldArray, useFormContext } from "react-hook-form";

// chakra imports
import {
  Fieldset,
  Input,
  Separator,
  Stack,
  Text,
  Textarea,
} from "@chakra-ui/react";

// components imports
import { Button } from "@/app/_components/ui/button";
import { Field } from "@/app/_components/ui/field";

// components imports
import { useColorModeValue } from "@/app/_components/ui/color-mode";

export const BroadcastForm = ({ bot, translationOnly = false }) => {
  const { t } = useLingui();

  const {
    control,
    formState: { errors },
    register,
  } = useFormContext();

  const {
    fields: faqFields,
    append: faqAppend,
    replace: faqReplace,
    remove: faqRemove,
  } = useFieldArray({
    control,
    name: "faq",
  });

  useEffect(() => {
    if (bot?.faq && bot.faq.length) {
      faqReplace(bot.faq);
    }
  }, [bot]);

  // color mode
  const color = useColorModeValue("black", "white");

  return (
    <>
      {translationOnly ? null : (
        <Field
          errorText={!!errors?.name && errors.name.message}
          helperText={t`Name your channel. This is the name that is visible to your users. It can mirror the bot name, organization name, or be different.`}
          invalid={!!errors?.name}
          label={t`Public name`}
          required
        >
          <Input placeholder={t`Broadcast channel`} {...register("name")} />
        </Field>
      )}
      <Field
        errorText={!!errors?.description && errors.description.message}
        helperText={t`Offer a short description of why you set up this broadcast channel, who manages it, and why messages will be sent.`}
        invalid={!!errors?.description}
        label={t`About`}
        marginTop={4}
        required
      >
        <Textarea
          autoresize
          defaultValue={
            bot
              ? bot.description
              : "Here you'll receive messages about <ADD TOPIC> from <WHO? (OPTIONAL)>. We use this channel so that we are not in a group, which can potentially compromise everyone in the group. We promise not to spam you, but you can leave at any time. If you reply to this number, we won't receive it. So if you want to contact us, please message <ADD SIGNAL USERNAME / EMAIL> who runs this group."
          }
          {...register("description")}
        />
      </Field>
      <Field
        errorText={!!errors?.referral && errors.referral.message}
        helperText={t`Add a phone number, Signal username, or email that a person should contact if they need assistance with an issue not covered in the menu or FAQ.`}
        invalid={!!errors?.referral}
        label={t`Contact`}
        marginTop={4}
        required
      >
        <Input {...register("referral")} />
      </Field>
      <Field
        errorText={!!errors?.safetyTips && errors.safetyTips.message}
        helperText={t`Include safety tips for the recipients, such as what to do in an emergency or best practices for digital security hygiene.`}
        info="safetyTips"
        invalid={!!errors?.safetyTips}
        label={t`Safety tips`}
        marginTop={4}
      >
        <Textarea autoresize {...register("safetyTips")} />
      </Field>
      <Fieldset.Root label={t`FAQ`} marginTop={4}>
        <Stack>
          <Fieldset.Legend>
            <Trans>FAQ</Trans>
          </Fieldset.Legend>
          <Fieldset.HelperText>
            <Trans>
              If your channel needs Frequently Asked Questions, we recommend
              four (4) or fewer question/answer combos. Start with your most
              asked question at the top. Keep in mind Bitpart will automatically
              add an 'other' question for a freeform ask from a user.
            </Trans>
          </Fieldset.HelperText>
        </Stack>
        {faqFields.map((f, i) => {
          return (
            <Stack
              alignItems={"center"}
              direction={["column", "row"]}
              justifyContent="flex-start"
              key={f.id}
              marginBottom={4}
              spacing={20}
              width="100%"
            >
              <Stack width="100%">
                <Field invalid={!!errors?.faq} errorText={errors.faq?.question}>
                  <Input
                    placeholder={t`Question`}
                    {...register(`faq.${i}.question`)}
                  />
                </Field>
                <Field invalid={!!errors?.faq} errorText={errors.faq?.answer}>
                  <Input
                    placeholder={t`Answer`}
                    {...register(`faq.${i}.answer`)}
                  />
                </Field>
              </Stack>
              {i >= 0 && (
                <Button
                  onClick={() => faqRemove(i)}
                  color={color}
                  height={6}
                  noArrow
                  variant="subtle"
                  width={1}
                >
                  X
                </Button>
              )}
            </Stack>
          );
        })}
        <Button
          onClick={() =>
            faqAppend({
              question: "",
              answer: "",
            })
          }
          color={color}
          noArrow
          variant="subtle"
          width={40}
        >
          <Trans>Add FAQ</Trans>
        </Button>
      </Fieldset.Root>
    </>
  );
};
