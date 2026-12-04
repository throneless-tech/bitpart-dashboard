import { Trans } from "@lingui/react/macro";
// base imports
import React from "react";

// chakra ui imports
import { Box, Link, List, Text } from "@chakra-ui/react";

// fonts
import { geistMono } from "@/app/fonts";
import { useSiteLinks } from "@/app/_components/siteLinks";

export const TiplineConfirmation = (props) => {
  const links = useSiteLinks();
  return (
    <>
      <Text marginTop={12}>
        <Trans>Your tipline bot has now been created!</Trans>
      </Text>
      <Box border={`1px solid ${props?.color}`} margin={4} padding={4}>
        <Text className={geistMono.className} fontWeight={700} marginTop={4}>
          <Trans>What should I do now?</Trans>
        </Text>
        <List.Root as="ol" lineHeight={2} marginInlineStart={4} marginTop={2}>
          <List.Item>
            <Trans>
              Optional: If you would like the tips forwarded to a different
              number than the one to which your bot is connected, send the
              following passcode from that number:{" "}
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
          {links.faq ? (
            <List.Item>
              <Text>
                <Trans>
                  Review the{" "}
                  <Link
                    color={props?.color}
                    href={links.faq}
                    target="_blank"
                    variant="underline"
                  >
                    FAQ
                  </Link>{" "}
                  for more information on next steps.
                </Trans>
              </Text>
            </List.Item>
          ) : null}
        </List.Root>
      </Box>
    </>
  );
};
