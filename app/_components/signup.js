"use client";
import { Trans, useLingui } from "@lingui/react/macro";

// react imports
import React, { useActionState } from "react";

// actions imports
import { register } from "@/app/_actions/register";

// chakra ui imports
import { Container, Field, Input, Text } from "@chakra-ui/react";
import { PasswordInput } from "@/app/_components/ui/password-input";

// components
import { Button } from "@/app/_components/ui/button";

// fonts
import { geistMono } from "../fonts";

import { MIN_PASSWORD_LENGTH } from "@/app/_lib/definitions";

const initialState = {
  error: "",
};

export function SignupForm() {
  const { t } = useLingui();

  const [state, formAction, pending] = useActionState(register, initialState);

  return (
    <form action={formAction}>
      <Container marginInlineStart="auto" marginInlineEnd="auto" maxW="lg">
        {state?.error?.general ? (
          <Text color="red.500" marginBottom={8} role="alert">
            {state.error.general}
          </Text>
        ) : null}
        <Field.Root invalid={state?.error?.email}>
          <Field.Label className={geistMono.className}>
            <Trans>Enter your email address</Trans>
          </Field.Label>
          <Input name="email" placeholder={t`email@mail.org`} size="lg" />
          <Field.HelperText>
            <Trans>
              This field is optional. You may include an email for password
              recovery. Password recovery will not be possible without an email
              address.
            </Trans>
          </Field.HelperText>
          {state?.error?.email ? (
            <Field.ErrorText>{state.error.email}</Field.ErrorText>
          ) : null}
        </Field.Root>
        <Field.Root invalid={state?.error?.username} marginTop={12} required>
          <Field.Label className={geistMono.className}>
            <Trans>Choose a username</Trans>
          </Field.Label>
          <Input name="username" placeholder={t`username.here`} size="lg" />
          {state?.error?.username ? (
            <Field.ErrorText>{state.error.username}</Field.ErrorText>
          ) : null}
        </Field.Root>
        <Field.Root invalid={state?.error?.password} marginTop={4} required>
          <Field.Label className={geistMono.className}>
            <Trans>Choose a password</Trans>
          </Field.Label>
          <PasswordInput
            name="password"
            placeholder={t`AVeryGoodPassword`}
            size="lg"
          />
          <Field.HelperText>
            <Trans>
              At least {MIN_PASSWORD_LENGTH} characters. A few random words
              strung together make a strong password that's easy to remember.
            </Trans>
          </Field.HelperText>
          {state?.error?.password ? (
            <Field.ErrorText>{state.error.password}</Field.ErrorText>
          ) : null}
        </Field.Root>
        <Field.Root
          invalid={state?.error?.passwordConfirm}
          marginTop={4}
          required
        >
          <Field.Label className={geistMono.className}>
            <Trans>Confirm password</Trans>
          </Field.Label>
          <PasswordInput
            name="passwordConfirm"
            placeholder={t`AVeryGoodPassword`}
            size="lg"
          />
          {state?.error?.passwordConfirm ? (
            <Field.ErrorText>{state.error.passwordConfirm}</Field.ErrorText>
          ) : null}
        </Field.Root>
        <Button
          color="white"
          colorPalette="purple"
          disabled={pending}
          marginTop={8}
          type="submit"
          minWidth={120}
        >
          <Trans>Sign up</Trans>
        </Button>
      </Container>
    </form>
  );
}
