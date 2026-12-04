"use client";
import { Trans } from "@lingui/react/macro";

import { useActionState } from "react";

// chakra ui imports
import { Link, Text } from "@chakra-ui/react";

// actions
import { verifyEmail } from "@/app/_actions/account";

// components
import { Button } from "@/app/_components/ui/button";
import { useColorModeValue } from "@/app/_components/ui/color-mode";

// confirming takes a button press rather than happening on page load, so
// email link scanners that open links automatically can't use up the token
export function VerifyEmailForm({ loggedIn, token }) {
  const [state, formAction, pending] = useActionState(
    async () => verifyEmail(token),
    null,
  );
  const color = useColorModeValue("purple.600", "purple.400");

  const next = loggedIn ? (
    <Link color={color} href="/settings" variant="underline">
      <Trans>Go to your settings</Trans>
    </Link>
  ) : (
    <Link color={color} href="/login" variant="underline">
      <Trans>Login</Trans>
    </Link>
  );

  if (state?.email) {
    return (
      <>
        <Text>
          <Trans>
            Thanks, {state.email} is now confirmed for your account.
          </Trans>
        </Text>
        <Text marginTop={4}>{next}</Text>
      </>
    );
  }

  if (!token || state?.error) {
    return (
      <>
        <Text>
          {state?.error ?? "This confirmation link is incomplete."}{" "}
          <Trans>You can request a new link from your settings page.</Trans>
        </Text>
        <Text marginTop={4}>{next}</Text>
      </>
    );
  }

  return (
    <form action={formAction}>
      <Text>
        <Trans>Press the button below to confirm your email address.</Trans>
      </Text>
      <Button
        color="white"
        colorPalette="purple"
        disabled={pending}
        marginTop={8}
        type="submit"
      >
        <Trans>Confirm email address</Trans>
      </Button>
    </form>
  );
}
