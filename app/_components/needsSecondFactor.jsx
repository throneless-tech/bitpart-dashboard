"use client";
import { Trans } from "@lingui/react/macro";

import { Link, Text } from "@chakra-ui/react";

export default function NeedsSecondFactor() {
  return (
    <>
      <Text fontSize="sm">
        <Trans>
          Admin tools need two-step verification. Set up an authenticator app,
          email codes or a passkey first.
        </Trans>
      </Text>
      <Text fontSize="sm" marginTop={4}>
        <Link color="purple.500" href="/settings" variant="underline">
          <Trans>Go to Settings</Trans>
        </Link>
      </Text>
    </>
  );
}
