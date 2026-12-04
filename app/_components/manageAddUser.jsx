"use client";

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
          <DialogTitle className={geistMono.className}>Add user</DialogTitle>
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
                <Field.Label>Username</Field.Label>
                <Input
                  onChange={(e) => set("username", e.target.value)}
                  size="sm"
                  value={values.username}
                />
                <Field.HelperText>
                  Usernames can&apos;t be changed later.
                </Field.HelperText>
                {errors.username ? (
                  <Field.ErrorText>{errors.username}</Field.ErrorText>
                ) : null}
              </Field.Root>

              <Field.Root invalid={!!errors.email} marginTop={4}>
                <Field.Label>Email (optional)</Field.Label>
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
                  Mark the email as confirmed
                </Checkbox>
              ) : null}

              <Text fontSize="sm" fontWeight="bold" marginTop={6}>
                Password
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
                  Set it now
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
                  Email a reset link
                </Button>
              </Stack>
              {values.passwordMode === "link" && hasEmail ? (
                <Text color="fg.muted" fontSize="sm" marginTop={2}>
                  They&apos;ll choose their own password from the link.
                </Text>
              ) : (
                <>
                  <Field.Root
                    invalid={!!errors.password}
                    marginTop={3}
                    required
                  >
                    <Field.Label>Password</Field.Label>
                    <PasswordInput
                      autoComplete="new-password"
                      onChange={(e) => set("password", e.target.value)}
                      size="sm"
                      value={values.password}
                    />
                    <Field.HelperText>
                      At least {MIN_PASSWORD_LENGTH} characters.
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
                    <Field.Label>Confirm password</Field.Label>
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
              Close
            </Button>
          ) : (
            <Button
              color="white"
              colorPalette="purple"
              disabled={pending || !values.username.trim()}
              onClick={submit}
              size="sm"
            >
              Create user
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </DialogRoot>
  );
}
