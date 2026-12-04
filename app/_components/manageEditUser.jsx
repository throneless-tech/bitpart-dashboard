"use client";
import { Trans, useLingui } from "@lingui/react/macro";

import { useEffect, useState } from "react";

import {
  Badge,
  Box,
  Input,
  Separator,
  Spinner,
  Stack,
  Text,
} from "@chakra-ui/react";

import {
  adminChangeEmail,
  adminEndSessions,
  adminGetUser,
  adminRemoveEmail,
  adminRemovePasskeys,
  adminResetMfa,
  adminSendResetLink,
  adminSetBotLimit,
  adminSetEmailConfirmed,
  adminSetPassword,
  adminSetTemplateGrants,
} from "@/app/_actions/admin";
import { Button } from "@/app/_components/ui/button";
import { Checkbox } from "@/app/_components/ui/checkbox";
import {
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogHeader,
  DialogRoot,
  DialogTitle,
} from "@/app/_components/ui/dialog";
import { PasswordInput } from "@/app/_components/ui/password-input";
import { MAX_BOTS } from "@/app/constants";
import { MIN_PASSWORD_LENGTH } from "@/app/_lib/definitions";
import { geistMono } from "@/app/fonts";

const Section = ({ children, title }) => (
  <Box marginTop={6}>
    <Text className={geistMono.className} fontSize="sm" fontWeight="bold">
      {title}
    </Text>
    <Separator marginBottom={3} marginTop={1} />
    {children}
  </Box>
);

const Result = ({ result }) =>
  result?.success ? (
    <Text color="green.600" fontSize="sm" marginTop={2}>
      {result.success}
    </Text>
  ) : result?.error ? (
    <Text color="red.500" fontSize="sm" marginTop={2}>
      {result.error}
    </Text>
  ) : null;

const ActionButton = (props) => (
  <Button color="fg" size="sm" variant="outline" {...props} />
);

export default function EditUserDialog({ onClose, userId }) {
  const { t } = useLingui();

  const [data, setData] = useState(null);
  const [result, setResult] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [pending, setPending] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [limit, setLimit] = useState("");
  const [grants, setGrants] = useState([]);

  const load = async () => {
    const loaded = await adminGetUser(userId);
    setData(loaded);
    setLimit(loaded.user?.maxBots ?? "");
    setGrants(loaded.grantedTemplateIds ?? []);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const run = async (action) => {
    setPending(true);
    setConfirming(null);
    try {
      setResult(await action());
      await load();
    } finally {
      setPending(false);
    }
  };

  const confirm = (text, action) => setConfirming({ text, action });

  const user = data?.user;
  const emailCodesNote = user?.emailCodes
    ? " This turns their email sign-in codes off."
    : "";

  return (
    <DialogRoot
      onOpenChange={(e) => !e.open && onClose()}
      open
      scrollBehavior="inside"
      size="lg"
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className={geistMono.className}>
            {user?.username ?? "User"}
          </DialogTitle>
        </DialogHeader>
        <DialogCloseTrigger />
        <DialogBody paddingBottom={6}>
          {!data ? (
            <Spinner />
          ) : data.error ? (
            <Text fontSize="sm">{data.error}</Text>
          ) : (
            <>
              <Text color="fg.muted" fontSize="sm">
                <Trans>
                  Usernames can&apos;t be changed: they&apos;re part of each
                  bot&apos;s id.
                </Trans>
              </Text>

              {confirming ? (
                <Box
                  borderRadius="md"
                  borderWidth="1px"
                  marginTop={4}
                  padding={4}
                >
                  <Text fontSize="sm">{confirming.text}</Text>
                  <Stack direction="row" marginTop={3}>
                    <Button
                      color="white"
                      colorPalette="red"
                      disabled={pending}
                      onClick={() => run(confirming.action)}
                      size="sm"
                    >
                      <Trans>Yes, do it</Trans>
                    </Button>
                    <ActionButton onClick={() => setConfirming(null)}>
                      <Trans>Cancel</Trans>
                    </ActionButton>
                  </Stack>
                </Box>
              ) : null}
              <Result result={result} />

              <Section title={t`Email`}>
                <Stack alignItems="center" direction="row" gap={2}>
                  <Text fontSize="sm">{user.email ?? "No email address"}</Text>
                  {user.email ? (
                    <Badge
                      colorPalette={
                        user.emailState === "confirmed" ? "green" : "yellow"
                      }
                    >
                      {user.emailState}
                    </Badge>
                  ) : null}
                </Stack>
                <Stack direction="row" marginTop={3}>
                  <Input
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t`New email address`}
                    size="sm"
                    value={email}
                  />
                  <ActionButton
                    disabled={pending || !email.trim()}
                    onClick={() =>
                      confirm(
                        `Change their email to ${email.trim()}? It will be unconfirmed and we'll send a confirmation link.${emailCodesNote}`,
                        async () => {
                          const changed = await adminChangeEmail(userId, email);
                          if (changed.success) setEmail("");
                          return changed;
                        },
                      )
                    }
                  >
                    <Trans>Change</Trans>
                  </ActionButton>
                </Stack>
                {user.email ? (
                  <Stack direction="row" marginTop={3} wrap="wrap">
                    <ActionButton
                      disabled={pending}
                      onClick={() =>
                        user.emailState === "confirmed"
                          ? confirm(
                              `Mark their email as unconfirmed?${emailCodesNote}`,
                              () => adminSetEmailConfirmed(userId, false),
                            )
                          : run(() => adminSetEmailConfirmed(userId, true))
                      }
                    >
                      {user.emailState === "confirmed"
                        ? "Mark unconfirmed"
                        : "Mark confirmed"}
                    </ActionButton>
                    <ActionButton
                      disabled={pending}
                      onClick={() =>
                        confirm(
                          `Remove their email address? They won't be able to reset their password.${emailCodesNote}`,
                          () => adminRemoveEmail(userId),
                        )
                      }
                    >
                      <Trans>Remove email</Trans>
                    </ActionButton>
                  </Stack>
                ) : null}
              </Section>

              <Section title={t`Two-step verification`}>
                <Text fontSize="sm">
                  {
                    {
                      none: "None",
                      totp: "Authenticator app",
                      email: "Email codes",
                      both: "Authenticator app and email codes",
                    }[user.mfa]
                  }
                </Text>
                <ActionButton
                  disabled={pending}
                  marginTop={3}
                  onClick={() =>
                    confirm(
                      "Turn off their authenticator app and email codes, and delete their backup codes? Passkeys aren't changed.",
                      () => adminResetMfa(userId),
                    )
                  }
                >
                  <Trans>Reset two-step verification</Trans>
                </ActionButton>
              </Section>

              <Section title={t`Passkeys`}>
                {data.passkeys.length ? (
                  <Stack gap={2}>
                    {data.passkeys.map((passkey) => (
                      <Stack
                        alignItems="center"
                        direction="row"
                        key={passkey.id}
                      >
                        <Text fontSize="sm">{passkey.name || "Passkey"}</Text>
                        <Text color="fg.muted" fontSize="sm">
                          {passkey.createdAt
                            ? new Date(passkey.createdAt).toLocaleDateString()
                            : ""}
                        </Text>
                        <Button
                          color="fg"
                          disabled={pending}
                          onClick={() =>
                            confirm(
                              `Remove the passkey "${passkey.name || "Passkey"}"?`,
                              () => adminRemovePasskeys(userId, passkey.id),
                            )
                          }
                          size="xs"
                          variant="outline"
                        >
                          <Trans>Remove</Trans>
                        </Button>
                      </Stack>
                    ))}
                    <ActionButton
                      disabled={pending}
                      onClick={() =>
                        confirm("Remove all of their passkeys?", () =>
                          adminRemovePasskeys(userId),
                        )
                      }
                      width="fit-content"
                    >
                      <Trans>Remove all passkeys</Trans>
                    </ActionButton>
                  </Stack>
                ) : (
                  <Text fontSize="sm">
                    <Trans>No passkeys.</Trans>
                  </Text>
                )}
              </Section>

              <Section title={t`Password and sessions`}>
                <Stack direction="row">
                  <PasswordInput
                    autoComplete="new-password"
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={`New password (at least ${MIN_PASSWORD_LENGTH} characters)`}
                    size="sm"
                    value={password}
                  />
                  <ActionButton
                    disabled={pending || password.length < MIN_PASSWORD_LENGTH}
                    onClick={() =>
                      confirm(
                        "Set this password? They'll be logged out everywhere and emailed about it.",
                        async () => {
                          const set = await adminSetPassword(userId, password);
                          if (set.success) setPassword("");
                          return set;
                        },
                      )
                    }
                  >
                    <Trans>Set password</Trans>
                  </ActionButton>
                </Stack>
                <Stack direction="row" marginTop={3} wrap="wrap">
                  <ActionButton
                    disabled={pending || !user.email}
                    onClick={() => run(() => adminSendResetLink(userId))}
                  >
                    <Trans>Send password reset link</Trans>
                  </ActionButton>
                  <ActionButton
                    disabled={pending}
                    onClick={() =>
                      confirm("Log them out everywhere?", () =>
                        adminEndSessions(userId),
                      )
                    }
                  >
                    <Trans>End all sessions</Trans>
                  </ActionButton>
                </Stack>
              </Section>

              <Section title={t`Bot limit`}>
                <Stack direction="row">
                  <Input
                    min={0}
                    onChange={(e) => setLimit(e.target.value)}
                    placeholder={`Default (${MAX_BOTS})`}
                    size="sm"
                    step={1}
                    type="number"
                    value={limit}
                    width="40"
                  />
                  <ActionButton
                    disabled={pending}
                    onClick={() => run(() => adminSetBotLimit(userId, limit))}
                  >
                    <Trans>Save limit</Trans>
                  </ActionButton>
                </Stack>
                <Text color="fg.muted" fontSize="sm" marginTop={2}>
                  <Trans>
                    They have {user.bots} bots. Leave blank for the default.
                  </Trans>
                </Text>
              </Section>

              <Section title={t`Custom bot templates`}>
                {data.templates.length ? (
                  <>
                    <Stack gap={2}>
                      {data.templates.map((template) => (
                        <Checkbox
                          checked={grants.includes(template.id)}
                          key={template.id}
                          onCheckedChange={(e) =>
                            setGrants((current) =>
                              e.checked
                                ? [...current, template.id]
                                : current.filter((id) => id !== template.id),
                            )
                          }
                        >
                          {template.name}
                        </Checkbox>
                      ))}
                    </Stack>
                    <ActionButton
                      disabled={pending}
                      marginTop={3}
                      onClick={() =>
                        run(() => adminSetTemplateGrants(userId, grants))
                      }
                    >
                      <Trans>Save templates</Trans>
                    </ActionButton>
                  </>
                ) : (
                  <Text fontSize="sm">
                    <Trans>No templates yet.</Trans>
                  </Text>
                )}
              </Section>
            </>
          )}
        </DialogBody>
      </DialogContent>
    </DialogRoot>
  );
}
