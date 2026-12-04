"use client";

// base imports
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

// chakra ui imports
import {
  Box,
  Code,
  Container,
  Heading,
  HStack,
  Link,
  Text,
} from "@chakra-ui/react";

// icons
import { FaArrowLeftLong } from "react-icons/fa6";

function Search() {
  const search = useSearchParams();
  const error = search.get("error");

  return <>{error}</>;
}

export default function AuthErrorPage() {
  return (
    <Box className="flex h-screen w-full flex-col items-center justify-center">
      <Container marginY={12} maxWidth="lg">
        <Heading as="h1">Something went wrong</Heading>
        <Box>
          <Text marginTop={6}>
            There was a problem when trying to authenticate. Please contact us
            if this error persists. Unique error code:{" "}
            <Code className="rounded-sm bg-slate-100 p-1 text-xs">
              <Suspense>
                <Search />
              </Suspense>
            </Code>
          </Text>
          <Text as="div" marginTop={2}>
            <HStack alignItems="flex-start">
              <Box as="span" _rtl={{ transform: "scaleX(-1)" }} marginTop="2px">
                <FaArrowLeftLong />
              </Box>
              <Link href="/login" variant="underline">
                Return to login
              </Link>
            </HStack>
          </Text>
        </Box>
      </Container>
    </Box>
  );
}
