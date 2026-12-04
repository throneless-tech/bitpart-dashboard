"use client";
import { Trans } from "@lingui/react/macro";

// base imports
import { useCallback, useEffect, useState } from "react";

// chakra ui imports
import { Box, Flex, Heading, Spinner, Stack, Text } from "@chakra-ui/react";

// actions
import { deleteBot } from "@/app/_actions/deleteBot";
import { getUserBots } from "@/app/_actions/getUserBots";

// components imports
import BotCard from "@/app/_components/botCard";
import { Button } from "@/app/_components/ui/button";
import PrivacyConsent from "@/app/_components/privacyConsent";
import { useColorModeValue } from "@/app/_components/ui/color-mode";

// constants
import { MAX_BOTS } from "@/app/constants";

// icons
import Info from "@/app/_icons/info";

// fonts
import { geistMono } from "@/app/fonts";

export default function BotsList({ username }) {
  const [isFetching, setIsFetching] = useState(true);
  const [bots, setBots] = useState([]);
  const [consentAgree, setConsentAgree] = useState(false);
  const [maxBots, setMaxBots] = useState(MAX_BOTS);

  // color mode
  const color = useColorModeValue("black", "white");

  const fetchBots = useCallback(async () => {
    try {
      const fetched = await getUserBots(username);
      setBots(fetched.bots);
      setConsentAgree(fetched.user.consent_agree);
      setMaxBots(fetched.user.maxBots ?? MAX_BOTS);
    } catch (error) {
      throw new Error(error.message);
    } finally {
      setIsFetching(false);
    }
  });

  useEffect(() => {
    fetchBots();
  }, []);

  async function handleDelete(id, botBitpartId, username, host) {
    setIsFetching(true);
    try {
      if (
        confirm(
          "Are you sure you want to delete this bot? This action cannot be undone.\n\nAfter deleting this bot, be sure to unlink it from your device. Check the FAQs to learn more.",
        )
      ) {
        await deleteBot(id, botBitpartId, username, host);
      }
      await fetchBots();
      setIsFetching(false);
    } catch (error) {
      // keep showing the list we have
    }
  }

  useEffect(() => {
    if (username) {
      fetchBots(username);
    }
  }, []);

  useEffect(() => {}, [bots, consentAgree, isFetching]);

  if (isFetching) {
    return <Spinner size="lg" />;
  } else {
    return (
      <>
        {!consentAgree ? (
          <Box>
            <PrivacyConsent
              username={username}
              setConsentAgree={setConsentAgree}
            />
          </Box>
        ) : bots && bots.length ? (
          <>
            <Heading
              as="h2"
              className={geistMono.className}
              size="xl"
              textTransform="uppercase"
            >
              <Trans>My bots</Trans>
            </Heading>
            <Stack
              direction={["column", "column", "row"]}
              wrap={"wrap"}
              gap={[4, 4, 8]}
              marginTop={4}
            >
              {bots.map((bot, index) => (
                <BotCard
                  key={`${bot.botType}-${index}`}
                  bot={bot}
                  handleDelete={handleDelete}
                  username={username}
                />
              ))}
            </Stack>
            <Flex direction="row" gap={1} marginTop={8}>
              <Box marginTop={1} width={6}>
                <Info color={color} />
              </Box>
              <Text fontStyle="italic">
                <Trans>
                  You can send the word "Admin" to your bot at any time to enter
                  the passcode and view your bot as an administrator in Signal.
                </Trans>
              </Text>
            </Flex>
          </>
        ) : (
          <Text>
            <Trans>You do not have any bots. Click below to create one.</Trans>
          </Text>
        )}
        <Button
          as="a"
          colorPalette="purple"
          disabled={
            bots?.consent_agree === false || (bots && bots.length >= maxBots)
          }
          href="/create"
          onClick={(e) => {
            if (
              bots?.consent_agree === false ||
              (bots && bots.length >= maxBots)
            ) {
              e.preventDefault();
            }
          }}
          marginTop={10}
        >
          <Trans>Create a new bot</Trans>
        </Button>
        {bots && bots.length >= maxBots ? (
          <Text fontSize="sm" marginTop={2} style={{ fontStyle: "italic" }}>
            <Trans>
              You have reached the limit on how many bots a user may create.
              Please delete a bot if you would like to create a new one.
            </Trans>
          </Text>
        ) : null}
      </>
    );
  }
}
