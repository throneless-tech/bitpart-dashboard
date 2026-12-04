import { useFormContext } from "react-hook-form";

import { Input, Text } from "@chakra-ui/react";

import { Field } from "@/app/_components/ui/field";

export const CustomForm = ({ bot }) => {
  const {
    register,
    formState: { errors },
  } = useFormContext();

  return (
    <>
      <Text fontSize="sm" marginBottom={6}>
        This bot was made from the {bot?.template?.name ?? "custom"} template.
        Saving re-sends the template&apos;s current flow to the bot.
      </Text>
      <Field
        errorText={errors?.name?.message}
        helperText="The name people see when they message your bot."
        invalid={!!errors?.name}
        label="Public name"
        marginBottom={6}
        required
        width="320px"
      >
        <Input {...register("name")} />
      </Field>
    </>
  );
};
