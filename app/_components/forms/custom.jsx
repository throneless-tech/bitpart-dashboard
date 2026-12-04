import { Trans, useLingui } from "@lingui/react/macro";
import { useFormContext } from "react-hook-form";

import { Input, Text } from "@chakra-ui/react";

import { Field } from "@/app/_components/ui/field";

export const CustomForm = ({ bot }) => {
  const { t } = useLingui();

  const {
    register,
    formState: { errors },
  } = useFormContext();

  return (
    <>
      <Text fontSize="sm" marginBottom={6}>
        <Trans>This bot was made from the</Trans>{" "}
        {bot?.template?.name ?? "custom"}{" "}
        <Trans>
          template. Saving re-sends the template&apos;s current flow to the bot.
        </Trans>
      </Text>
      <Field
        errorText={errors?.name?.message}
        helperText={t`The name people see when they message your bot.`}
        invalid={!!errors?.name}
        label={t`Public name`}
        marginBottom={6}
        required
        width="320px"
      >
        <Input {...register("name")} />
      </Field>
    </>
  );
};
