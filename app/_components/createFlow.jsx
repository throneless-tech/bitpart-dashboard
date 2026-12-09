"use client";
import { Trans, useLingui } from "@lingui/react/macro";

// base imports
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

// form validation imports
import { FormProvider, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { botSchema } from "@/app/_lib/forms";

// chakra ui imports
import {
  AbsoluteCenter,
  Box,
  Container,
  Dialog,
  Flex,
  Group,
  Heading,
  Highlight,
  Icon,
  Link,
  Portal,
  Spinner,
  Stack,
  Text,
  VStack,
} from "@chakra-ui/react";

// component imports
import { Alert } from "@/app/_components/ui/alert";
import { Button } from "@/app/_components/ui/button";
import { Checkbox } from "@/app/_components/ui/checkbox";
import { useColorModeValue } from "@/app/_components/ui/color-mode";
import LinkInstructions from "@/app/_components/linkInstructions";
import {
  RadioCardItem,
  RadioCardLabel,
  RadioCardRoot,
} from "@/app/_components/ui/radio-card";
import {
  StepsCompletedContent,
  StepsContent,
  StepsItem,
  StepsList,
  StepsNextTrigger,
  StepsPrevTrigger,
} from "@/app/_components/ui/steps";
const StepsRoot = dynamic(() => import("@/app/_components/ui/steps"), {
  ssr: false,
});

// form imports
import { BasicsForm } from "@/app/_components/forms/basics";
import { BroadcastForm } from "@/app/_components/forms/broadcast";
import { EsimForm } from "@/app/_components/forms/esim";
import { HelpdeskForm } from "@/app/_components/forms/helpdesk";
import { Summary } from "@/app/_components/forms/summary";
import { TiplineForm } from "@/app/_components/forms/tipline";
import { VpnForm } from "@/app/_components/forms/vpn";

// confirmation pages
import { BroadcastConfirmation } from "./confirmation/broadcast";
import { EsimConfirmation } from "./confirmation/esim";
import { HelpdeskConfirmation } from "./confirmation/helpdesk";
import { TiplineConfirmation } from "./confirmation/tipline";
import { VpnConfirmation } from "./confirmation/vpn";

// icons imports
import Bullhorn from "@/app/_icons/bullhorn";
import Chart from "@/app/_icons/chart";
import Helpdesk from "@/app/_icons/helpdesk";
import Info from "@/app/_icons/info";
import Lightbulb from "@/app/_icons/lightbulb";
import Phone from "@/app/_icons/phone";

// actions
import { createBot } from "@/app/_actions/createBot";
import { createPasscode, formatBotName } from "@/app/_actions/formatBot";
import { getUserBots } from "@/app/_actions/getUserBots";
import { parseCSV } from "@/app/_actions/csv";

// constants
import { MAX_BOTS } from "@/app/constants";
import { useSiteLinks } from "@/app/_components/siteLinks";
import LanguageTabs, {
  useTranslationValidation,
} from "@/app/_components/languageTabs";

// fonts
import { funnel, geistMono } from "../fonts";

const frameworks = [
  {
    value: "broadcast",
    title: "Broadcast",
    description:
      "Send messages to many recipients while protecting the privacy of both senders and recipients.",
    icon: <Bullhorn />,
  },
  {
    value: "tipline",
    title: "Tipline",
    description: "Set up an automated system to receive tips.",
    icon: <Lightbulb />,
  },
  {
    value: "helpdesk",
    title: "Helpdesk",
    description: "Set up an automated system to answer questions.",
    icon: <Helpdesk />,
  },
  {
    value: "esim",
    title: "eSIM",
    description: "Distribute eSIMs to people who request codes.",
    icon: <Phone />,
  },
  {
    value: "vpn",
    title: "VPN",
    description: "Distribute VPN codes to people who request them.",
    icon: <Chart />,
  },
];

const valuesToUnregister = [
  "about",
  "activationInstructions",
  // 'adminPhones',
  "csv",
  "description",
  "faq",
  "helpInstructions",
  "locations",
  "maxCodes",
  // 'plans',
  "privacyPolicy",
  "problems",
  "referral",
  "responseTime",
  "safetyTips",
  "storageAccess",
  "vpnName",
];

const BOT_FORMS = {
  broadcast: BroadcastForm,
  esim: EsimForm,
  helpdesk: HelpdeskForm,
  tipline: TiplineForm,
  vpn: VpnForm,
};

export default function CreateBotFlow({ languageSettings, username }) {
  const { i18n, t } = useLingui();

  const links = useSiteLinks();
  const translationValidation = useTranslationValidation();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [open, setOpen] = useState(false);
  const [notAllowed, setNotAllowed] = useState(false);
  const [createdBot, setCreatedBot] = useState(null);
  const [stepCount, setStepCount] = useState(0);
  const [isFetching, setIsFetching] = useState(false);
  const [botPasscode, setBotPasscode] = useState("");
  const [qrLink, setQRLink] = useState("");
  const [templates, setTemplates] = useState([]);

  const step = searchParams.get("step");

  // ensure user has not maxed out the number of bots they can create
  useEffect(() => {
    async function fetchBots() {
      const fetched = await getUserBots(username);
      setTemplates(fetched?.templates ?? []);

      if (
        fetched?.user?.consent_agree === false ||
        fetched?.bots.length >= (fetched?.user?.maxBots ?? MAX_BOTS)
      ) {
        setNotAllowed(true);
      }
    }
    fetchBots();
  }, []);

  useEffect(() => {}, [notAllowed]);

  // update the step count based on prev or next button
  const updateStepCount = (step) => {
    setStepCount((stepCount) => (stepCount += step));
    window.scrollTo(0, 0);
  };

  // update the step count based on prev or next browser step

  const createQueryString = useCallback(
    (name, value) => {
      const params = new URLSearchParams(searchParams);
      params.set(name, value);

      return params.toString();
    },
    [searchParams],
  );

  useEffect(() => {
    if (step) {
      if (step > 4) {
        router.push("/my-bots");
      }
      setStepCount(parseInt(step));
    } else {
      router.push(`create?${createQueryString("step", "0")}`);
    }
  }, [step]);

  const startLanguage = [
    "en",
    ...(languageSettings?.options ?? []).map((o) => o.code),
  ].includes(i18n.locale)
    ? i18n.locale
    : "en";

  const methods = useForm({
    defaultValues: {
      botType: "broadcast",
      languages: [startLanguage],
      defaultLanguage: startLanguage,
    },
    mode: "onBlur",
    resolver: yupResolver(botSchema(i18n)),
  });

  const values = methods.getValues();

  const [botType] = methods.watch(["botType"]);

  const watchAll = methods.watch();

  const formState = methods.formState;

  // set the path that a user takes depending on which bot type they select, and unregister any previously registered but unneeded fields
  const updateBotType = (event) => {
    methods.setValue("botType", event.target.value);
    methods.clearErrors();
    methods.unregister(valuesToUnregister);
  };

  // submit bot creation for bitpart server and prisma db
  const onSubmit = async (data) => {
    if (!(await translationValidation.validateAll())) {
      alert(t`Some fields in another language need fixing.`);
      return;
    }
    setIsFetching(true);
    setOpen(true);
    const passcode = await createPasscode();
    setBotPasscode(passcode);

    try {
      // format bot id for bitpart
      const bitpartId = await formatBotName(data.botName, username);

      const response = await createBot(data, bitpartId, username, passcode);

      let emsData;
      if (
        (data.botType === "esim" || data.botType === "vpn") &&
        data?.csv?.length
      ) {
        try {
          emsData = await parseCSV(
            response.bot.bitpartId,
            response.bot.botType,
            data.csv,
          );
        } catch (err) {
          alert(
            "Failed to upload CSV file. After linking your device to the bot, edit the bot and upload a new CSV file with the correct headers as shown in the file template.",
          );
        }
      }

      // if (emsData?.error) {
      //   throw new Error(emsData.error.message);
      // }

      setQRLink(response.qr);
      console.log(response.qr);

      setCreatedBot(response.bot);
    } catch (error) {
      alert(
        "A server error occurred while trying to create this bot. Please contact an admin for assistance.",
      );
      updateStepCount(-1);
      router.push(`?step=${stepCount - 1}`);
    } finally {
      setIsFetching(false);
      setOpen(false);
    }
  };

  // handle form submission errors
  const onError = (errors, e) => {
    console.log("errors prevented form from submitting: ", errors);
    alert(
      "Errors prevented form from submitting. See console or contact an admin for more information.",
    );
  };

  // color mode
  const color = useColorModeValue("purple.600", "purple.400");
  const colorSteps = useColorModeValue("black", "white");

  useEffect(() => {}, [createdBot, isFetching, stepCount, watchAll]);

  if (notAllowed) {
    return (
      <Box>
        <Container marginTop={8} maxWidth="lg">
          <Text>
            <Trans>
              You either have not consented to the privacy policy, or have
              reached the limit on how many bots a user may create.
            </Trans>
          </Text>
          <Text marginTop={4}>
            <Trans>
              Please{" "}
              <Link color={color} href="/my-bots" variant="underline">
                return to My Bots
              </Link>{" "}
              and either complete the privacy consent form, or delete a bot if
              you would like to create a new one.
            </Trans>
          </Text>
        </Container>
      </Box>
    );
  } else {
    return (
      <Container marginBottom={6} maxW="6xl">
        <Heading
          as="h1"
          className={funnel.className}
          marginBottom={8}
          size="3xl"
        >
          <Trans>Create a new bot</Trans>
        </Heading>
        <FormProvider {...methods}>
          <StepsRoot count={4} linear step={stepCount} variant="subtle">
            <StepsList>
              <Stack direction={["column", "column", "row"]}>
                <StepsItem index={0} title={t`Choose your bot type`} />
                <StepsItem index={1} title={t`Customize your bot`} />
                <StepsItem index={2} title={t`Confirm your data`} />
                <StepsItem index={3} title={t`Connect your bot`} />
                <StepsItem index={4} title={t`Use your bot`} />
              </Stack>
            </StepsList>
            <StepsContent
              index={0}
              marginInlineStart="auto"
              marginInlineEnd="auto"
              maxW={"2xl"}
            >
              <Box borderColor={color} borderWidth={1} margin={8} padding={4}>
                <Box display="inline-block" width={6}>
                  <Info color={color} />
                </Box>
                <Text>
                  <Trans>
                    The Bitpart bot connects to a Signal account to send and
                    receive messages.
                  </Trans>{" "}
                  {links.faq ? (
                    <>
                      (Learn more about{" "}
                      <Link
                        href={`${links.faq}#how-does-bitpart-work`}
                        color={color}
                        textDecoration="underline"
                        target="_blank"
                        variant="underline"
                      >
                        <Trans>how Bitpart works</Trans>
                      </Link>
                      .)
                    </>
                  ) : null}
                </Text>
                <Text marginTop={4}>
                  <Trans>
                    Set up a{" "}
                    <Link
                      href="https://support.signal.org/hc/en-us/articles/360007318691-Register-a-phone-number"
                      color={color}
                      textDecoration="underline"
                      target="_blank"
                      variant="underline"
                    >
                      separate Signal account
                    </Link>
                    . You may need a separate SIM card and device or an online
                    number. Once the bot is activated, the bot responds to all
                    messages sent to that Signal account.{" "}
                    <Link
                      href="https://support.signal.org/hc/en-us/articles/360007318691-Register-a-phone-number"
                      color={color}
                      textDecoration="underline"
                      target="_blank"
                      variant="underline"
                    >
                      Learn more about why
                    </Link>{" "}
                    we don't recommend using your personal account.
                  </Trans>
                </Text>
              </Box>
              <Heading
                as="h2"
                className={geistMono.className}
                marginTop={10}
                size="md"
              >
                <Trans>What kind of bot do you want to create?</Trans>
              </Heading>
              <RadioCardRoot
                align="center"
                defaultValue={botType}
                justify="center"
                marginY={6}
                maxW="4xl"
                onChange={updateBotType}
                orientation="vertical"
              >
                <RadioCardLabel>
                  <Trans>Choose your bot type:</Trans>
                </RadioCardLabel>
                <Stack
                  align="stretch"
                  direction={["column", "row"]}
                  flexWrap="wrap"
                  gap={4}
                  justifyContent="center"
                  marginTop={3}
                >
                  {frameworks.map((item) => (
                    <RadioCardItem
                      label={item.title}
                      description={item.description}
                      icon={
                        <Box fill={color} width={6}>
                          {item.icon}
                        </Box>
                      }
                      indicator={false}
                      key={item.value}
                      maxWidth={300}
                      minWidth={300}
                      width={300}
                      value={item.value}
                      {...methods.register("botType")}
                    />
                  ))}
                </Stack>
              </RadioCardRoot>
              {templates.length ? (
                <Box marginX="auto" maxW="4xl">
                  <Text fontSize="sm" fontWeight="bold">
                    <Trans>Or start from a custom bot made for you:</Trans>
                  </Text>
                  <Stack
                    direction={["column", "row"]}
                    flexWrap="wrap"
                    gap={4}
                    marginTop={3}
                  >
                    {templates.map((template) => (
                      <Box
                        borderRadius="md"
                        borderWidth="1px"
                        key={template.id}
                        padding={4}
                        width={300}
                      >
                        <Text className={geistMono.className} fontWeight="bold">
                          {template.name}
                        </Text>
                        {template.description ? (
                          <Text fontSize="sm" marginTop={1}>
                            {template.description}
                          </Text>
                        ) : null}
                        <Button
                          as="a"
                          color="fg"
                          href={`/create/custom/${template.id}`}
                          marginTop={3}
                          size="sm"
                          variant="outline"
                        >
                          <Trans>Use this</Trans>
                        </Button>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              ) : null}
            </StepsContent>
            <StepsContent
              index={1}
              marginInlineStart="auto"
              marginInlineEnd="auto"
              maxW={"2xl"}
            >
              {/* <Heading
                as="h3"
                marginBottom={4}
                marginTop={10}
                size="md"
              >
                Building {botType} bot
              </Heading> */}
              <BasicsForm />
              <Flex direction="row" gap={2} marginY={8}>
                <Box fill={color} marginTop="6px" width={10}>
                  <Info />
                </Box>
                <Text fontSize="md" fontStyle="italic">
                  <Trans>
                    Anyone who has consented to receive messages from your bot
                    will be able to request to see a menu, which offers them the
                    option to learn about the bot. Fill out these sections below
                    to customize the text.
                  </Trans>
                </Text>
              </Flex>
              {BOT_FORMS[botType] ? (
                <LanguageTabs
                  FormComponent={BOT_FORMS[botType]}
                  settings={languageSettings}
                  validators={translationValidation.validators}
                />
              ) : (
                <Text>
                  <Trans>
                    Something went wrong. Please contact a system administrator:
                    no bot type selected.
                  </Trans>
                </Text>
              )}
            </StepsContent>
            <StepsContent
              index={2}
              marginInlineStart="auto"
              marginInlineEnd="auto"
              maxW={"2xl"}
            >
              <Text marginTop={10}>
                <Trans>Here is your new bot summary:</Trans>
              </Text>
              <Summary data={values} errors={formState.errors} />
              <Flex direction="row" gap={2} marginTop={10}>
                <Box marginTop={1} width={10}>
                  <Info />
                </Box>
                <Text fontStyle="italic">
                  <Trans>
                    Does the above information look correct? If not, go back and
                    update it. If so, click "Submit" to create your bot. You
                    will be able to edit your bot again later if needed.
                  </Trans>
                </Text>
              </Flex>
            </StepsContent>
            <StepsContent
              index={3}
              marginInlineStart="auto"
              marginInlineEnd="auto"
              maxW={"2xl"}
            >
              <Heading
                as="h2"
                className={geistMono.className}
                marginBottom={4}
                marginTop={10}
                size="md"
              >
                <Trans>Connect Bitpart to Signal</Trans>
              </Heading>
              <Alert
                marginTop={4}
                status="warning"
                title={t`Scan this link with the bot's phone, not your own`}
              >
                <Text>
                  <Trans>
                    If you link your personal Signal account, the bot will reply
                    to everyone who messages you.
                  </Trans>{" "}
                  {links.faq ? (
                    <Link
                      color={color}
                      href={`${links.faq}#why-shouldnt-i-use-my-personal-number`}
                      target="_blank"
                      variant="underline"
                    >
                      <Trans>Why?</Trans>
                    </Link>
                  ) : null}
                </Text>
              </Alert>
              <Box marginTop={8}>
                <LinkInstructions color={color} qrLink={qrLink} />
              </Box>
            </StepsContent>
            <StepsCompletedContent
              marginInlineStart="auto"
              marginInlineEnd="auto"
              maxW={"2xl"}
            >
              {botType == "broadcast" ? (
                <>
                  <BroadcastConfirmation
                    color={color}
                    passcode={botPasscode}
                    phone={createdBot?.phone}
                  />
                </>
              ) : botType == "esim" ? (
                <>
                  <EsimConfirmation
                    color={color}
                    passcode={botPasscode}
                    phone={createdBot?.phone}
                  />
                </>
              ) : botType == "helpdesk" ? (
                <>
                  <HelpdeskConfirmation
                    color={color}
                    passcode={botPasscode}
                    phone={createdBot?.phone}
                  />
                </>
              ) : botType == "tipline" ? (
                <>
                  <TiplineConfirmation
                    color={color}
                    passcode={botPasscode}
                    phone={createdBot?.phone}
                  />
                </>
              ) : botType == "vpn" ? (
                <>
                  <VpnConfirmation
                    color={color}
                    passcode={botPasscode}
                    phone={createdBot?.phone}
                  />
                </>
              ) : (
                <>
                  <Text>
                    <Trans>
                      Something went wrong. Please contact a system
                      administrator: no bot type selected.
                    </Trans>
                  </Text>
                </>
              )}
            </StepsCompletedContent>
            <Container maxWidth="2xl" marginY={6} padding={0}>
              <Group>
                <StepsPrevTrigger asChild>
                  <Button
                    color={colorSteps}
                    disabled={stepCount === 0 || stepCount === 3}
                    onClick={() => {
                      // updateStepCount(-1)
                      router.push(`?step=${stepCount - 1}`);
                    }}
                    prev
                    size="sm"
                    variant="outline"
                  >
                    <Trans>Prev</Trans>
                  </Button>
                </StepsPrevTrigger>
                <StepsNextTrigger asChild>
                  <Button
                    color={colorSteps}
                    disabled={
                      isFetching || (stepCount === 1 && !formState.isValid)
                    }
                    onClick={async (e) => {
                      if (
                        stepCount === 1 &&
                        !(await translationValidation.validateAll())
                      ) {
                        alert(t`Some fields in another language need fixing.`);
                        return;
                      }
                      if (stepCount >= 4) {
                        router.push("/my-bots");
                      }
                      if (stepCount === 2) {
                        // updateStepCount(-1);
                        methods.handleSubmit(onSubmit, onError)(e);
                      }
                      // if (!isFetching) {
                      //   updateStepCount(1);
                      //   router.push(`?step=${stepCount + 1}`);
                      // }
                      updateStepCount(1);
                      router.push(`?step=${stepCount + 1}`);
                    }}
                    size="sm"
                    variant="outline"
                  >
                    {stepCount === 2
                      ? "Submit"
                      : stepCount >= 4
                        ? "Go to My Bots"
                        : "Next"}
                  </Button>
                </StepsNextTrigger>
                <Dialog.Root
                  lazyMount
                  open={open}
                  onOpenChange={(e) => setOpen(e.open)}
                  size="full"
                >
                  <Portal>
                    <Dialog.Backdrop />
                    <Dialog.Positioner>
                      <Dialog.Content
                        style={{
                          backgroundColor: "rgba(0, 0, 0, 0.1)",
                          backdropFilter: "blur(5px)",
                        }}
                      >
                        <Dialog.Body>
                          <AbsoluteCenter>
                            <VStack>
                              <Spinner size="xl" />
                              <Text>
                                <Trans>Creating your bot...</Trans>
                              </Text>
                            </VStack>
                          </AbsoluteCenter>
                        </Dialog.Body>
                      </Dialog.Content>
                    </Dialog.Positioner>
                  </Portal>
                </Dialog.Root>
              </Group>
            </Container>
          </StepsRoot>
        </FormProvider>
      </Container>
    );
  }
}
