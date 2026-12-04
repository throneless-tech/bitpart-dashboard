"use client";
import { Trans } from "@lingui/react/macro";

// chakra ui imports
import {
  Box,
  Center,
  ClientOnly,
  Container,
  Heading,
  Link,
  Skeleton,
  Stack,
  Text,
} from "@chakra-ui/react";

// components imports
import { useColorModeValue } from "@/app/_components/ui/color-mode";

// fonts
import { geistMono } from "../fonts";

export default function NotAuthenticated() {
  // color mode
  const color = useColorModeValue("purple.600", "purple.400");

  return (
    <ClientOnly>
      <Box>
        <Container marginY={10} padding={8}>
          <Center>
            <Stack>
              <Heading as="h1" className={geistMono.className}>
                <Trans>Not authenticated</Trans>
              </Heading>
              <Text as="div">
                <Trans>You are not authorized to view this page.</Trans>
              </Text>
              <Text>
                <Trans>
                  Try{" "}
                  <Link color={color} href="/login" variant="underline">
                    logging in
                  </Link>{" "}
                  or{" "}
                  <Link color={color} href="/" variant="underline">
                    signing up
                  </Link>
                  .
                </Trans>
              </Text>
            </Stack>
          </Center>
        </Container>
      </Box>
    </ClientOnly>
  );
}
