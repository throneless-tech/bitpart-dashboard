"use client";

import { Box, Container, Heading, Link, Text } from "@chakra-ui/react";
import { Trans } from "@lingui/react/macro";

import LogoWordmark from "@/app/_icons/logo-wordmark";
import { useColorModeValue } from "@/app/_components/ui/color-mode";
import { geistMono } from "@/app/fonts";

export function MaintenanceBanner() {
  return (
    <Box
      backgroundColor="orange.500"
      color="white"
      fontSize="sm"
      paddingX={4}
      paddingY={2}
      textAlign="center"
    >
      <Trans>
        Maintenance mode is on. Only admins can use the dashboard. Turn it off
        in{" "}
        <Link href="/manage" color="white" variant="underline">
          Manage
        </Link>
        .
      </Trans>
    </Box>
  );
}

export default function Maintenance() {
  const color = useColorModeValue("black", "white");

  return (
    <Container maxW="2xl" paddingY={16}>
      <Box width={200}>
        <LogoWordmark color={color} />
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
