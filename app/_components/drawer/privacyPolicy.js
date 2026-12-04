import { Trans } from "@lingui/react/macro";
// base imports
import * as React from "react";

// chakra imports
import { Link, List, Text } from "@chakra-ui/react";

export default function PrivacyPolicyText() {
  return (
    <>
      <Text>
        <Trans>
          The people who will use your chatbot have rights over their data. They
          have:
        </Trans>
      </Text>
      <List.Root marginInlineStart={4}>
        <List.Item>
          <Trans>a right to privacy;</Trans>
        </List.Item>
        <List.Item>
          <Trans>a right to edit and access their own information;</Trans>
        </List.Item>
        <List.Item>
          <Trans>and a right to be forgotten (i.e. to erase their data).</Trans>
        </List.Item>
      </List.Root>
      <Text marginTop={4}>
        <Trans>
          Everyone who uses Bitpart will have access to this data rights policy
          by messaging the bot with "My data." This message contains 2 sections:
          space for your data policy, and information about Bitpart's Privacy
          policy. See below for our recommendations:
        </Trans>
      </Text>
      <List.Root as="ol" marginBottom={8}>
        <List.Item>
          <Text marginTop={4}>
            <Trans>
              <Text as="span" fontWeight={700}>
                Your data policy
                <br />
              </Text>
              If you are part of an organization that has a privacy policy or
              data policy, include a{" "}
              <Text as="span" fontWeight={700}>
                {" "}
                brief{" "}
              </Text>{" "}
              few lines summarising it in{" "}
              <Text as="span" fontWeight={700}>
                {" "}
                plain language{" "}
              </Text>{" "}
              and link to the full policy.
            </Trans>
          </Text>
          <Text marginTop={4}>
            <Trans>
              If you do not have a privacy policy, now is the time to think
              about data for the chatbot you are building.
            </Trans>
          </Text>
          <List.Root as="ol" marginInlineStart={4} marginTop={4}>
            <List.Item>
              <Trans>
                What information is being collected?{" "}
                <Text as="span" fontStyle="italic">
                  (For instance are your recording usernames and phone numbers?
                  What are you doing with the contents of messages?)
                </Text>
              </Trans>
            </List.Item>
            <List.Item>
              <Trans>
                How long will information be stored and used?{" "}
                <Text as="span" fontStyle="italic">
                  (What if someone accesses the information you are collecting,
                  who isn't meant to? It's better to minimise what you have, and
                  one way to do this is to regularly delete data.)
                </Text>
              </Trans>
            </List.Item>
            <List.Item>
              <Trans>
                What happens after this period?{" "}
                <Text as="span" fontStyle="italic">
                  (For instance you may wish to delete data that is more than 6
                  months old; and set reminders so that you actually do so.)
                </Text>
              </Trans>
            </List.Item>
            <List.Item>
              <Trans>
                How is it processed?{" "}
                <Text as="span" fontStyle="italic">
                  (What will you do with the data you collect? How will you be
                  storing it or using it?)
                </Text>
              </Trans>
            </List.Item>
            <List.Item>
              <Trans>
                An explanation of why collecting any personal data is required.
              </Trans>
            </List.Item>
            <List.Item>
              <Trans>
                What is the minimum data needed in order for us to provide the
                service{" "}
                <Text as="span" fontStyle="italic">
                  (Such as helpdesk support or to send an eSIM?)
                </Text>
              </Trans>
            </List.Item>
            <List.Item>
              <Trans>
                How can someone using your bot edit or delete their data?{" "}
                <Text as="span" fontStyle="italic">
                  (For instance this may be asking you to delete it.)
                </Text>
              </Trans>
            </List.Item>
          </List.Root>
          <Text marginTop={4}>
            <Trans>Some top tips:</Trans>
          </Text>
          <List.Root marginInlineStart={4} marginTop={2}>
            <List.Item>
              <Trans>Use simple language</Trans>
            </List.Item>
            <List.Item>
              <Trans>
                Update it regularly and inform the people using your service of
                any changes
              </Trans>
            </List.Item>
            <List.Item>
              <Trans>
                If you have a full privacy policy, we recommend linking to it at
                the end of your message
              </Trans>
            </List.Item>
            <List.Item>
              <Trans>
                If possible, provide a way for people to contact you, like an
                email or phone number
              </Trans>
            </List.Item>
          </List.Root>
        </List.Item>
        <List.Item>
          <Text fontWeight={700} marginTop={4}>
            <Trans>Bitpart's data policy</Trans>
          </Text>
          <List.Root marginInlineStart={4} marginTop={2}>
            <List.Item>
              <Trans>
                This bot or automated messaging system is built using a tool
                called Bitpart.
              </Trans>
            </List.Item>
            <List.Item>
              <Trans>
                Signal offers' end-to-end encryption and it is important you
                know that Bitpart acts as an "end." Bitpart works by relaying
                messages between senders and receivers. In order for that to
                happen, message content is visible to our server momentarily,
                but we{" "}
                <Text as="span" fontWeight={700}>
                  {" "}
                  do not store it
                </Text>
                .
              </Trans>
            </List.Item>
            <List.Item>
              <Trans>
                Bitpart seeks to minimize the amount of personal information
                that is collected from you and works to promptly delete that
                data once it is no longer required. For instance, after you
                finish a conversation{" "}
                <Text as="span" fontStyle="italic">
                  {" "}
                  [after X days]{" "}
                </Text>{" "}
                we will delete your data from our system.
              </Trans>
            </List.Item>
            <List.Item>
              <Trans>
                For our full terms of use and privacy policy, see{" "}
                <Link href="/tos-and-privacy" variant="underline">
                  here
                </Link>
                .
              </Trans>
            </List.Item>
            <List.Item>
              <Trans>
                Contact us at{" "}
                <Link href="mailto:contact@bitp.art" variant="underline">
                  contact@bitp.art
                </Link>{" "}
                with any questions
              </Trans>
            </List.Item>
          </List.Root>
        </List.Item>
      </List.Root>
    </>
  );
}
