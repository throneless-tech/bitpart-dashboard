"use client";

import { Box, Container, Heading, Link, Text } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";

import LogoWordmark from "@/app/_icons/logo-wordmark";
import { geistMono } from "@/app/fonts";

export function MaintenanceBanner({ admin = false }) {
  return (
    <Box
      backgroundColor="orange.500"
      color="white"
      fontSize="sm"
      paddingX={4}
      paddingY={2}
      textAlign="center"
    >
      {admin ? (
        <Trans>
          Maintenance mode is on. Only admins can use the dashboard. Turn it off
          in{" "}
          <Link href="/manage" color="white" variant="underline">
            Manage
          </Link>
          .
        </Trans>
      ) : (
        <Trans>
          The dashboard is under maintenance. Only admins can log in right now.
        </Trans>
      )}
    </Box>
  );
}

export default function Maintenance() {
  return (
    <Container maxW="2xl" paddingY={16}>
      <Box color={{ base: "black", _dark: "white" }} width={200}>
        <LogoWordmark color="currentColor" />
      </Box>
      <Heading as="h1" className={geistMono.className} marginTop={12} size="xl">
        <Trans>The Bitpart web dashboard is under maintenance</Trans>
      </Heading>
      <Text fontSize="sm" marginTop={4}>
        <Trans>
          Please check back soon. Your bots keep running as usual in the
          meantime.
        </Trans>
      </Text>
    </Container>
  );
}
