import { useLingui } from "@lingui/react/macro";
// base imports
import { useFormContext } from "react-hook-form";

// chakra imports
import { Heading, Input, Stack, Textarea } from "@chakra-ui/react";
import { Field } from "@/app/_components/ui/field";

export const TiplineForm = ({ bot, samples }) => {
  const { t } = useLingui();

  const {
    formState: { errors },
    register,
  } = useFormContext();

  return (
    <>
      <Field
        errorText={!!errors?.name && errors.name.message}
        helperText={t`Name your tipline. This is the name that is visible to your users. It can mirror the bot name, organization name, or be different.`}
        invalid={!!errors?.name}
        label={t`Public name`}
        required
      >
        <Input {...register("name")} />
      </Field>
      <Field
        errorText={!!errors?.privacyPolicy && errors.privacyPolicy.message}
        helperText={t`Anyone interacting or using your bot will be able to send the bot 'My data' to access this information. Customize the above text to reflect your organization's data rights policy.`}
        info="privacyPolicy"
        invalid={!!errors?.privacyPolicy}
        label={t`Data rights`}
        marginTop={4}
        required
      >
        <Textarea
          autoresize
          defaultValue={bot ? bot.privacyPolicy : samples?.privacyPolicy}
          {...register("privacyPolicy")}
        />
      </Field>
    </>
  );
};
