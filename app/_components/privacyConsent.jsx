"use client";
import { Trans } from "@lingui/react/macro";

// base imports
import { useState } from "react";

// chakra ui imports
import { Box, Button, Dialog, Portal, Link, Text } from "@chakra-ui/react";

// components imports
import { useColorModeValue } from "@/app/_components/ui/color-mode";
import { useSiteLinks } from "@/app/_components/siteLinks";
import { updateUserConsent } from "../_actions/getUser";

export default function PrivacyConsent({ setConsentAgree, username }) {
  const [open, setOpen] = useState(true);

  // color mode
  const color = useColorModeValue("purple.600", "purple.400");
  const links = useSiteLinks();

  // submit form
  async function updateConsent() {
    try {
      const updated = await updateUserConsent(username);
      setOpen(false);
      setConsentAgree(true);
    } catch (error) {
      throw new Error(error.message);
    }
  }

  return (
    <Dialog.Root
      lazyMount
      open={open}
      onOpenChange={(e) => setOpen(e.open)}
      size="cover"
    >
      <Dialog.Trigger asChild>
        <Button variant="outline" size="sm">
          <Trans>Agree to Terms of Use and Privacy Policy here</Trans>
        </Button>
      </Dialog.Trigger>
      <Portal>
        <Dialog.Backdrop />
        <Dialog.Positioner>
          <Dialog.Content>
            <Dialog.Header>
              <Dialog.Title>
                <Trans>Consent to Terms of Use and Privacy Policy</Trans>
              </Dialog.Title>
            </Dialog.Header>
            <Dialog.Body>
              <Text marginTop={4}>
                <Trans>
                  In order to use Bitpart, we require active consent to our
                  Terms of Use and Privacy Policy.
                </Trans>
              </Text>
              {links.terms ? (
                <Text marginTop={4}>
                  <Trans>
                    You can read the{" "}
                    <Link
                      color={color}
                      href={links.terms}
                      target="_blank"
                      variant="underline"
                    >
                      Terms of Use and Privacy Policy
                    </Link>{" "}
                    here.
                  </Trans>
                </Text>
              ) : null}
              <Text marginTop={4}>
                <Trans>
                  In addition, we store login and logout information through
                  cookies, which includes your username. This is necessary for
                  us to deliver login and logout functionality.
                </Trans>
              </Text>
              <Text fontWeight={700} marginTop={12}>
                <Trans>
                  Do you agree to the Terms of Use and Privacy Policy?
                </Trans>
              </Text>
            </Dialog.Body>
            <Dialog.Footer>
              <Dialog.ActionTrigger asChild>
                <Button variant="outline">
                  <Trans>No, take me back</Trans>
                </Button>
              </Dialog.ActionTrigger>
              <form action={updateConsent}>
                <Button type="submit">
                  <Trans>Yes, I agree</Trans>
                </Button>
              </form>
            </Dialog.Footer>
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
