"use client";
import { Trans } from "@lingui/react/macro";

import { useState } from "react";

import { Field, Input, Stack, Text } from "@chakra-ui/react";

import { adminCreateUser } from "@/app/_actions/admin";
import { Button } from "@/app/_components/ui/button";
import { Checkbox } from "@/app/_components/ui/checkbox";
import {
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
} from "@/app/_components/ui/dialog";
import { PasswordInput } from "@/app/_components/ui/password-input";
import { MIN_PASSWORD_LENGTH } from "@/app/_lib/definitions";
import { geistMono } from "@/app/fonts";

export default function AddUserDialog({ onClose }) {
  const [values, setValues] = useState({
    username: "",
    email: "",
    emailConfirmed: false,
    passwordMode: "set",
    password: "",
    passwordConfirm: "",
  });
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);

  const hasEmail = !!values.email.trim();
  const set = (name, value) =>
    setValues((current) => ({ ...current, [name]: value }));
  const errors = result?.error ?? {};

  const submit = async () => {
    setPending(true);
    try {
      const outcome = await adminCreateUser({
        ...values,
        emailConfirmed: hasEmail && values.emailConfirmed,
        passwordMode: hasEmail ? values.passwordMode : "set",
      });
      setResult(outcome);
    } finally {
      setPending(false);
    }
  };

  return (
    <DialogRoot onOpenChange={(e) => !e.open && onClose()} open size="md">
      <DialogContent>
        <DialogHeader>
          <DialogTitle className={geistMono.className}>
            <Trans>Add user</Trans>
          </DialogTitle>
        </DialogHeader>
        <DialogCloseTrigger />
        <DialogBody>
          {result?.success ? (
            <Text color="green.600" fontSize="sm">
              {result.success}
            </Text>
          ) : (
            <>
              <Field.Root invalid={!!errors.username} required>
                <Field.Label>
                  <Trans>Username</Trans>
                </Field.Label>
                <Input
                  onChange={(e) => set("username", e.target.value)}
                  size="sm"
                  value={values.username}
                />
                <Field.HelperText>
                  <Trans>Usernames can&apos;t be changed later.</Trans>
                </Field.HelperText>
                {errors.username ? (
                  <Field.ErrorText>{errors.username}</Field.ErrorText>
                ) : null}
              </Field.Root>

              <Field.Root invalid={!!errors.email} marginTop={4}>
                <Field.Label>
                  <Trans>Email (optional)</Trans>
                </Field.Label>
                <Input
                  onChange={(e) => set("email", e.target.value)}
                  size="sm"
                  type="email"
                  value={values.email}
                />
                {errors.email ? (
                  <Field.ErrorText>{errors.email}</Field.ErrorText>
                ) : null}
              </Field.Root>
              {hasEmail ? (
                <Checkbox
                  checked={values.emailConfirmed}
                  marginTop={3}
                  onCheckedChange={(e) => set("emailConfirmed", !!e.checked)}
                >
                  <Trans>Mark the email as confirmed</Trans>
                </Checkbox>
              ) : null}

              <Text fontSize="sm" fontWeight="bold" marginTop={6}>
                <Trans>Password</Trans>
              </Text>
              <Stack direction="row" marginTop={2}>
                <Button
                  color={
                    values.passwordMode === "set" || !hasEmail ? "white" : "fg"
                  }
                  colorPalette={
                    values.passwordMode === "set" || !hasEmail
                      ? "purple"
                      : undefined
                  }
                  onClick={() => set("passwordMode", "set")}
                  size="xs"
                  variant={
                    values.passwordMode === "set" || !hasEmail
                      ? "solid"
                      : "outline"
                  }
                >
                  <Trans>Set it now</Trans>
                </Button>
                <Button
                  color={
                    values.passwordMode === "link" && hasEmail ? "white" : "fg"
                  }
                  colorPalette={
                    values.passwordMode === "link" && hasEmail
                      ? "purple"
                      : undefined
                  }
                  disabled={!hasEmail}
                  onClick={() => set("passwordMode", "link")}
                  size="xs"
                  variant={
                    values.passwordMode === "link" && hasEmail
                      ? "solid"
                      : "outline"
                  }
                >
                  <Trans>Email a reset link</Trans>
                </Button>
              </Stack>
              {values.passwordMode === "link" && hasEmail ? (
                <Text color="fg.muted" fontSize="sm" marginTop={2}>
                  <Trans>
                    They&apos;ll choose their own password from the link.
                  </Trans>
                </Text>
              ) : (
                <>
                  <Field.Root
                    invalid={!!errors.password}
                    marginTop={3}
                    required
                  >
                    <Field.Label>
                      <Trans>Password</Trans>
                    </Field.Label>
                    <PasswordInput
                      autoComplete="new-password"
                      onChange={(e) => set("password", e.target.value)}
                      size="sm"
                      value={values.password}
                    />
                    <Field.HelperText>
                      <Trans>At least {MIN_PASSWORD_LENGTH} characters.</Trans>
                    </Field.HelperText>
                    {errors.password ? (
                      <Field.ErrorText>{errors.password}</Field.ErrorText>
                    ) : null}
                  </Field.Root>
                  <Field.Root
                    invalid={!!errors.passwordConfirm}
                    marginTop={3}
                    required
                  >
                    <Field.Label>
                      <Trans>Confirm password</Trans>
                    </Field.Label>
                    <PasswordInput
                      autoComplete="new-password"
                      onChange={(e) => set("passwordConfirm", e.target.value)}
                      size="sm"
                      value={values.passwordConfirm}
                    />
                    {errors.passwordConfirm ? (
                      <Field.ErrorText>
                        {errors.passwordConfirm}
                      </Field.ErrorText>
                    ) : null}
                  </Field.Root>
                </>
              )}
              {errors.general ? (
                <Text color="red.500" fontSize="sm" marginTop={3}>
                  {errors.general}
                </Text>
              ) : null}
            </>
          )}
        </DialogBody>
        <DialogFooter>
          {result?.success ? (
            <Button color="fg" onClick={onClose} size="sm" variant="outline">
              <Trans>Close</Trans>
            </Button>
          ) : (
            <Button
              color="white"
              colorPalette="purple"
              disabled={pending || !values.username.trim()}
              onClick={submit}
              size="sm"
            >
              <Trans>Create user</Trans>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </DialogRoot>
  );
}
