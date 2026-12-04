"use client";
import { Trans, useLingui } from "@lingui/react/macro";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";

// chakra ui imports
import { Badge, Box, Code, Field, Input, Stack, Text } from "@chakra-ui/react";

// actions
import {
  confirmTotpSetup,
  deletePasskey,
  disableEmailCodes,
  disableTotp,
  enableEmailCodes,
  regenerateBackupCodes,
  renamePasskey,
  startTotpSetup,
} from "@/app/_actions/security";
import { authClient } from "@/app/_lib/authClient";

// components
import { Button } from "@/app/_components/ui/button";

// fonts
import { geistMono } from "@/app/fonts";

const Message = ({ state }) =>
  state?.success ? (
    <Text color="green.600" fontSize="sm" marginTop={4}>
      {state.success}
    </Text>
  ) : state?.error?.general ? (
    <Text color="red.500" fontSize="sm" marginTop={4}>
      {state.error.general}
    </Text>
  ) : null;

const Label = ({ children }) => (
  <Text className={geistMono.className} fontSize="sm" fontWeight="bold">
    {children}
  </Text>
);

const OnOff = ({ on }) => (
  <Badge colorPalette={on ? "green" : "gray"}>{on ? "On" : "Off"}</Badge>
);

// a password field and a button, for the actions that need the password
const PasswordForm = ({
  action,
  children,
  label,
  pending,
  state,
  username,
}) => (
  <form action={action}>
    <input name="username" type="hidden" value={username} />
    {children}
    <Field.Root
      invalid={!!state?.error?.currentPassword}
      marginTop={4}
      required
    >
      <Field.Label className={geistMono.className}>
        <Trans>Current password</Trans>
      </Field.Label>
      <Input
        autoComplete="current-password"
        name="currentPassword"
        size="lg"
        type="password"
      />
      {state?.error?.currentPassword ? (
        <Field.ErrorText>{state.error.currentPassword}</Field.ErrorText>
      ) : null}
    </Field.Root>
    <Button
      color="fg"
      disabled={pending}
      marginTop={4}
      size="sm"
      type="submit"
      variant="outline"
    >
      {label}
    </Button>
    <Message state={state} />
  </form>
);

// shown once, straight after they're made
const BackupCodes = ({ codes }) =>
  codes?.length ? (
    <Box borderWidth="1px" borderRadius="md" marginTop={4} padding={4}>
      <Text fontSize="sm" fontWeight="bold">
        <Trans>Your backup codes</Trans>
      </Text>
      <Text fontSize="sm" marginTop={2}>
        <Trans>
          Save these somewhere safe. Each one works once, if you can't use your
          other sign-in method. You won't be able to see them again.
        </Trans>
      </Text>
      <Stack
        className={geistMono.className}
        direction="row"
        gap={4}
        marginTop={4}
        wrap="wrap"
      >
        {codes.map((code) => (
          <Code key={code}>{code}</Code>
        ))}
      </Stack>
    </Box>
  ) : null;

const withRefresh = (router, action) => async (prevState, formData) => {
  const result = await action(prevState, formData);
  if (result?.success) router.refresh();
  return result;
};

function Totp({ security, username }) {
  const { t } = useLingui();

  const router = useRouter();
  const [startState, startAction, startPending] = useActionState(
    startTotpSetup,
    {},
  );
  const [confirmState, confirmAction, confirmPending] = useActionState(
    withRefresh(router, confirmTotpSetup),
    {},
  );
  const [offState, offAction, offPending] = useActionState(
    withRefresh(router, disableTotp),
    {},
  );

  if (confirmState?.success) {
    return (
      <>
        <Message state={confirmState} />
        <BackupCodes codes={startState?.backupCodes} />
      </>
    );
  }

  if (security.totp) {
    return (
      <PasswordForm
        action={offAction}
        label={t`Turn off authenticator app`}
        pending={offPending}
        state={offState}
        username={username}
      />
    );
  }

  if (startState?.totp) {
    return (
      <form action={confirmAction}>
        <input name="username" type="hidden" value={username} />
        <Text fontSize="sm" marginTop={4}>
          <Trans>
            Scan this QR code with your authenticator app, or enter the key by
            hand. Then enter the 6-digit code it shows.
          </Trans>
        </Text>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt={t`QR code for your authenticator app`}
          src={startState.totp.qr}
          style={{ marginTop: 16, width: 200 }}
        />
        <Code className={geistMono.className} marginTop={2}>
          {startState.totp.secret}
        </Code>
        <Field.Root
          invalid={!!confirmState?.error?.code}
          marginTop={4}
          required
        >
          <Field.Label className={geistMono.className}>
            <Trans>Code</Trans>
          </Field.Label>
          <Input
            autoComplete="one-time-code"
            inputMode="numeric"
            name="code"
            size="lg"
          />
          {confirmState?.error?.code ? (
            <Field.ErrorText>{confirmState.error.code}</Field.ErrorText>
          ) : null}
        </Field.Root>
        <Button
          color="white"
          colorPalette="purple"
          disabled={confirmPending}
          marginTop={4}
          size="sm"
          type="submit"
        >
          <Trans>Turn on</Trans>
        </Button>
        <Message state={confirmState} />
      </form>
    );
  }

  return (
    <PasswordForm
      action={startAction}
      label={t`Set up authenticator app`}
      pending={startPending}
      state={startState}
      username={username}
    />
  );
}

function EmailCodes({ security, username }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(
    withRefresh(router, (prevState, formData) =>
      (formData.get("mode") === "off" ? disableEmailCodes : enableEmailCodes)(
        prevState,
        formData,
      ),
    ),
    {},
  );

  if (!security.emailCodes && !security.canUseEmailCodes) {
    return (
      <Text color="fg.muted" fontSize="sm" marginTop={2}>
        <Trans>
          Add and confirm an email address above to use email sign-in codes.
        </Trans>
      </Text>
    );
  }

  return (
    <>
      <PasswordForm
        action={action}
        label={
          security.emailCodes ? "Turn off email codes" : "Turn on email codes"
        }
        pending={pending}
        state={state}
        username={username}
      >
        <input
          name="mode"
          type="hidden"
          value={security.emailCodes ? "off" : "on"}
        />
      </PasswordForm>
      <BackupCodes codes={state?.backupCodes} />
    </>
  );
}

function Backup({ security, username }) {
  const { t } = useLingui();

  const router = useRouter();
  const [state, action, pending] = useActionState(
    withRefresh(router, regenerateBackupCodes),
    {},
  );

  if (!security.hasBackupCodes) {
    return (
      <Text color="fg.muted" fontSize="sm" marginTop={2}>
        <Trans>
          You'll get backup codes when you turn on an authenticator app or email
          codes.
        </Trans>
      </Text>
    );
  }

  return (
    <>
      <Text fontSize="sm" marginTop={2}>
        <Trans>{security.backupCodesRemaining} unused backup codes left.</Trans>
      </Text>
      <PasswordForm
        action={action}
        label={t`Make new backup codes`}
        pending={pending}
        state={state}
        username={username}
      />
      <BackupCodes codes={state?.backupCodes} />
    </>
  );
}

function Passkey({ passkey, username }) {
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [notice, setNotice] = useState(null);
  const [state, action, pending] = useActionState(
    withRefresh(router, renamePasskey),
    {},
  );

  const remove = async () => {
    const result = await deletePasskey(username, passkey.id);
    setNotice(result?.error ? { error: { general: result.error } } : result);
    if (result?.success) router.refresh();
  };

  return (
    <Box marginTop={4}>
      <Stack alignItems="center" direction="row" wrap="wrap">
        <Text fontSize="sm">{passkey.name || "Passkey"}</Text>
        {passkey.createdAt ? (
          <Text color="fg.muted" fontSize="sm">
            <Trans>
              added {new Date(passkey.createdAt).toLocaleDateString()}
            </Trans>
          </Text>
        ) : null}
        <Button
          color="fg"
          onClick={() => setRenaming(!renaming)}
          size="xs"
          variant="outline"
        >
          <Trans>Rename</Trans>
        </Button>
        <Button color="fg" onClick={remove} size="xs" variant="outline">
          <Trans>Remove</Trans>
        </Button>
      </Stack>
      {renaming && !state?.success ? (
        <form action={action}>
          <input name="username" type="hidden" value={username} />
          <input name="id" type="hidden" value={passkey.id} />
          <Stack direction="row" marginTop={2}>
            <Input
              defaultValue={passkey.name ?? ""}
              maxLength={100}
              name="name"
              size="sm"
            />
            <Button
              color="fg"
              disabled={pending}
              size="sm"
              type="submit"
              variant="outline"
            >
              <Trans>Save</Trans>
            </Button>
          </Stack>
        </form>
      ) : null}
      <Message
        state={
          state?.error?.name ? { error: { general: state.error.name } } : state
        }
      />
      <Message state={notice} />
    </Box>
  );
}

function Passkeys({ security, username }) {
  const { t } = useLingui();

  const router = useRouter();
  const [name, setName] = useState("");
  const [notice, setNotice] = useState(null);

  const add = async () => {
    const { error } = await authClient.passkey.addPasskey({
      name: name.trim() || undefined,
    });
    if (error) {
      setNotice({
        error: {
          general:
            error.code === "SESSION_NOT_FRESH" || error.status === 403
              ? "For your security, log out and log in again, then add the passkey within 10 minutes."
              : error.message || "Couldn't add the passkey.",
        },
      });
    } else {
      setName("");
      setNotice({ success: "Passkey added." });
      router.refresh();
    }
  };

  return (
    <>
      <Text fontSize="sm" marginTop={2}>
        <Trans>
          Log in with your device's fingerprint, face or screen lock instead of
          your password. Logging in with a passkey doesn't ask for a code.
        </Trans>
      </Text>
      {security.passkeys.map((passkey) => (
        <Passkey key={passkey.id} passkey={passkey} username={username} />
      ))}
      <Field.Root marginTop={6}>
        <Field.Label className={geistMono.className}>
          <Trans>Passkey name</Trans>
        </Field.Label>
        <Input
          maxLength={100}
          onChange={(e) => setName(e.target.value)}
          placeholder={t`e.g. My laptop`}
          size="lg"
          value={name}
        />
      </Field.Root>
      <Button
        color="fg"
        marginTop={4}
        onClick={add}
        size="sm"
        variant="outline"
      >
        <Trans>Add a passkey</Trans>
      </Button>
      <Message state={notice} />
    </>
  );
}

export default function SecuritySettings({ account }) {
  const { security, username } = account;

  return (
    <>
      <Text fontSize="sm">
        <Trans>
          Ask for a code as well as your password when you log in. You can use
          an authenticator app, codes sent to your email, or both.
        </Trans>
      </Text>

      <Box marginTop={6}>
        <Stack alignItems="center" direction="row">
          <Label>
            <Trans>Authenticator app</Trans>
          </Label>
          <OnOff on={security.totp} />
        </Stack>
        <Totp security={security} username={username} />
      </Box>

      <Box marginTop={8}>
        <Stack alignItems="center" direction="row">
          <Label>
            <Trans>Email codes</Trans>
          </Label>
          <OnOff on={security.emailCodes} />
        </Stack>
        <EmailCodes security={security} username={username} />
      </Box>

      <Box marginTop={8}>
        <Label>
          <Trans>Backup codes</Trans>
        </Label>
        <Backup security={security} username={username} />
      </Box>

      <Box marginTop={8}>
        <Label>
          <Trans>Passkeys</Trans>
        </Label>
        <Passkeys security={security} username={username} />
      </Box>
    </>
  );
}
