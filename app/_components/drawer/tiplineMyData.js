import { Trans } from "@lingui/react/macro";
// base imports
import React from "react";

// chakra imports
import { Link, List, Text } from "@chakra-ui/react";

export default function TiplineMyDataText() {
  return (
    <>
      <Text>
        <Trans>This tipline does not ask you for any personal data.</Trans>
      </Text>
      <Text marginTop={4}>
        <Trans>The tips you share is recorded & stored [WHERE?]</Trans>
      </Text>
      <Text marginTop={4}>
        <Trans>
          Personal data attached to your tip is any information that is visible
          on your Signal profile (e.g. your profile name, your phone number if
          you choose to share or username if visible). Remember, you can adjust
          your Signal profile settings to give you more anonymity.
        </Trans>
      </Text>
      <Text marginTop={4}>
        <Trans>We delete tips every [TIMEFRAME?]</Trans>
      </Text>
      <Text marginTop={4}>
        <Trans>
          If you would like your data deleted from our systems, please contact
          [ADD CONTACT METHOD].
        </Trans>
      </Text>
    </>
  );
}
