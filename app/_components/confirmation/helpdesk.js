import { Trans } from "@lingui/react/macro";
// base imports
import React from "react";

// chakra ui imports
import { Box, Link, List, Text } from "@chakra-ui/react";

// fonts
import { geistMono } from "@/app/fonts";

export const HelpdeskConfirmation = (props) => {
  return (
    <>
      <Text marginTop={12}>
        <Trans>Your helpdesk bot has now been created!</Trans>
      </Text>
      <Box border={`1px solid ${props?.color}`} margin={4} padding={4}>
        <Text className={geistMono.className} fontWeight={700} marginTop={4}>
          <Trans>What should I do now?</Trans>
        </Text>
        <List.Root as="ol" marginInlineStart={4} marginTop={2}>
          <List.Item>
            <Trans>
              Message your bot with the following passcode from a Signal account
              you'd like to use to provide human support:{" "}
              <Text as="span" fontSize="xl">
                {props?.passcode}
              </Text>
            </Trans>
          </List.Item>
          <List.Item>
            <Trans>
              Message your bot with the word "Admin" at any time to enter your
              passcode.
            </Trans>
          </List.Item>
          <List.Item>
            <Trans>
              Test your bot by using a different number to send a Signal message
              to your bot.
            </Trans>
          </List.Item>
          <List.Item>
            <Trans>
              Share your bot's Signal contact information with your target
              audience.
            </Trans>
          </List.Item>
          <List.Item>
            <Text>
              <Trans>
                Go to{" "}
                <Link color={props?.color} href="/my-bots" variant="underline">
                  My Bots
                </Link>{" "}
                to see your bots and create a new one. You will also be able to
                find the passcode there.
              </Trans>
            </Text>
          </List.Item>
        </List.Root>
      </Box>
    </>
  );
};
