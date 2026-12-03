"use client";

import { Link, Text } from "@chakra-ui/react";

export default function NeedsSecondFactor() {
  return (
    <>
      <Text fontSize="sm">
        Admin tools need two-step verification. Set up an authenticator app,
        email codes or a passkey first.
      </Text>
      <Text fontSize="sm" marginTop={4}>
        <Link color="purple.500" href="/settings" variant="underline">
          Go to Settings
        </Link>
      </Text>
    </>
  );
}
