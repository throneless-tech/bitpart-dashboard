"use client";
import { Trans, useLingui } from "@lingui/react/macro";

import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import {
  Box,
  Container,
  Heading,
  Input,
  Spinner,
  Text,
} from "@chakra-ui/react";

import { createBot } from "@/app/_actions/createBot";
import { createPasscode, formatBotName } from "@/app/_actions/formatBot";
import { BasicsForm } from "@/app/_components/forms/basics";
import Footer from "@/app/_components/footer";
import Header from "@/app/_components/header";
import LinkInstructions from "@/app/_components/linkInstructions";
import { Button } from "@/app/_components/ui/button";
import { Field } from "@/app/_components/ui/field";
import { botSchema } from "@/app/_lib/forms";
import { geistMono } from "@/app/fonts";

export default function CustomCreate({ session, template }) {
  const { i18n, t } = useLingui();

  const username = session?.user?.name;
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [created, setCreated] = useState(null);

  const methods = useForm({
    defaultValues: {
      botType: "custom",
      templateId: template.id,
      expireTimer: "0",
    },
    mode: "onBlur",
    resolver: yupResolver(botSchema(i18n)),
  });
  const { errors } = methods.formState;

  const onSubmit = async (data) => {
    setPending(true);
    setError(null);

    try {
      const passcode = await createPasscode();
      const bitpartId = await formatBotName(data.botName, username);
      const response = await createBot(
        { ...data, botType: "custom", templateId: template.id },
        bitpartId,
        username,
        passcode,
      );

      console.log(response.qr);
      setCreated({ ...response, passcode });
    } catch (err) {
      setError(err?.message || "The bot couldn't be created.");
    } finally {
      setPending(false);
    }
  };

  return (
    <Box paddingBottom={16}>
      <Container py={6}>
        <Header session={session} />
      </Container>
      <Container maxW="2xl" py={6}>
        <Heading as="h1" className={geistMono.className} size="xl">
          {template.name}
        </Heading>
        {template.description ? (
          <Text fontSize="sm" marginTop={2}>
            {template.description}
          </Text>
        ) : null}

        {created ? (
          <Box marginTop={8}>
            <Heading
              as="h2"
              className={geistMono.className}
              marginBottom={4}
              size="md"
            >
              <Trans>Connect Bitpart to Signal</Trans>
            </Heading>
            <LinkInstructions color="purple.500" qrLink={created.qr} />
            <Text fontSize="sm" marginTop={6}>
              <Trans>
                Your bot&apos;s admin code is{" "}
                <Text
                  as="span"
                  className={geistMono.className}
                  fontWeight="bold"
                >
                  {created.passcode}
                </Text>
                . You can also find it in My Bots.
              </Trans>
            </Text>
            <Button
              as="a"
              color="fg"
              href="/my-bots"
              marginTop={6}
              size="sm"
              variant="outline"
            >
              <Trans>Go to My Bots</Trans>
            </Button>
          </Box>
        ) : (
          <FormProvider {...methods}>
            <form onSubmit={methods.handleSubmit(onSubmit)}>
              <BasicsForm />
              <Field
                errorText={errors?.name?.message}
                helperText={t`The name people see when they message your bot.`}
                invalid={!!errors?.name}
                label={t`Public name`}
                marginBottom={6}
                required
                width="320px"
              >
                <Input {...methods.register("name")} />
              </Field>
              {error ? (
                <Text color="red.500" fontSize="sm" marginBottom={4}>
                  {error}
                </Text>
              ) : null}
              <Button
                color="white"
                colorPalette="purple"
                disabled={pending}
                type="submit"
              >
                <Trans>Create bot</Trans>
              </Button>
              {pending ? <Spinner marginInlineStart={3} /> : null}
            </form>
          </FormProvider>
        )}
      </Container>
      <Footer color="purple.500" />
    </Box>
  );
}
