"use server";

// base imports
import React from "react";
import { auth } from "@/auth";
import { botLanguageSettings } from "@/app/_lib/botLanguages";

// chakra ui imports
import { Box, Container } from "@chakra-ui/react";

// component imports
import EditBotFlow from "@/app/_components/edit";
import Header from "@/app/_components/header";
import NotAuthenticated from "@/app/_components/notAuthenticated";

export default async function Edit({ params }) {
  const { id } = await params;
  const session = await auth();

  if (!session) return <NotAuthenticated />;

  return (
    <Box>
      <Container py={6}>
        <Header session={session} />
      </Container>
      <EditBotFlow
        botId={id}
        languageSettings={botLanguageSettings()}
        username={session?.user?.name}
      />
    </Box>
  );
}
