import { Trans, useLingui } from "@lingui/react/macro";
// base imports
import { useEffect } from "react";
import { useFieldArray, useFormContext } from "react-hook-form";

// chakra imports
import { Fieldset, Input, Link, Stack, Textarea } from "@chakra-ui/react";
import { Button } from "@/app/_components/ui/button";
import { Field } from "@/app/_components/ui/field";
import {
  NumberInputField,
  NumberInputLabel,
  NumberInputRoot,
} from "@/app/_components/ui/number-input";

// components
import { FileUploader } from "@/app/_components/forms/fileUpload";
import { useColorModeValue } from "@/app/_components/ui/color-mode";

// icons
import { FiDownload } from "react-icons/fi";

export const VpnForm = ({ bot, translationOnly = false }) => {
  const { t } = useLingui();

  // color mode
  const color = useColorModeValue("purple.600", "purple.400");

  const {
    register,
    control,
    formState: { errors },
  } = useFormContext();

  const {
    fields: locationFields,
    append: locationAppend,
    replace: locationReplace,
    remove: locationRemove,
  } = useFieldArray({
    control,
    name: "locations",
  });

  const {
    fields: faqFields,
    append: faqAppend,
    replace: faqReplace,
    remove: faqRemove,
  } = useFieldArray({
    control,
    name: "faq",
  });

  useEffect(() => {
    if (bot?.faq && bot.faq.length) {
      faqReplace(bot.faq);
    }

    if (bot?.locations && bot.locations.length) {
      locationReplace(bot.locations);
    }
  }, [bot]);

  return (
    <>
      {translationOnly ? null : (
        <Field
          errorText={!!errors?.name && errors.name.message}
          helperText={t`This is the name that is visible to your users. It can mirror the bot name, organization name, or be different.`}
          invalid={!!errors?.name}
          label={t`Public name`}
          required
        >
          <Input placeholder={t`VPN Distributor`} {...register("name")} />
        </Field>
      )}
      <Field
        errorText={!!errors?.description && errors.description.message}
        helperText={t`Enter one sentence describing your group or organization, why you distribute VPNs or who the VPN distribution is for. Also include locations where the VPN codes work.`}
        invalid={!!errors?.description}
        label={t`About`}
        marginTop={4}
        required
      >
        <Textarea
          autoresize
          placeholder={t`Start typing...`}
          {...register("description")}
        />
      </Field>
      <Field
        errorText={!!errors?.maxCodes && errors.maxCodes.message}
        helperText={t`What is the maximum number of codes a user can request at a time?`}
        invalid={!!errors?.maxCodes}
        label={t`Max downloads`}
        marginTop={4}
        required
      >
        <NumberInputRoot
          min={1}
          formatOptions={{
            maximumFractionDigits: 0,
          }}
          {...register("maxCodes")}
        >
          <NumberInputLabel />
          <NumberInputField />
        </NumberInputRoot>
      </Field>
      <Field
        errorText={!!errors?.responseTime && errors.responseTime.message}
        helperText={t`How long your users can expect to have to wait for a reply, eg., '24 hours' or '2 days' or '1 week'.`}
        invalid={!!errors?.responseTime}
        label={t`Response time`}
        marginTop={4}
        required
      >
        <Input {...register("responseTime")} maxW={280} />
      </Field>
      <Field
        errorText={
          !!errors?.activationInstructions &&
          errors.activationInstructions.message
        }
        helperText={t`Please add instructions for the steps people should take in order to use their VPN code. The  VPN provider may have instructions you can copy and paste here. If the text is long you could link to a web page, but remember that people in low connectivity settings may be more able to receive a message on Signal than open a web page.`}
        invalid={!!errors?.activationInstructions}
        label={t`Activation instructions`}
        marginTop={4}
      >
        <Textarea autoresize {...register("activationInstructions")} />
      </Field>
      {/* We are currently parsing providers from csv; removing the following field */}
      {/* <Fieldset.Root
        label="VPN locations"
        marginTop={4}
      >
        <Stack>
          <Fieldset.Legend>
            VPN providers
          </Fieldset.Legend>
          <Fieldset.HelperText>
            List the providers who are sharing VPN codes.
          </Fieldset.HelperText>
        </Stack>
        {locationFields.map((f, i) => {
          return (
            <Stack
              alignItems={'center'}
              direction={['column', 'row']}
              justifyContent="flex-start"
              key={f.id}
              marginBottom={4}
              spacing={20}
              width='100%'
            >
              <Field
                invalid={!!errors?.locations}
                errorText={errors.locations?.place && errors.locations?.place.message}
              >
                <Input
                  placeholder='Enter a location'
                  {...register(`locations.${i}.place`)}
                />
              </Field>
              {i >= 0 &&
                <Button
                  onClick={() => locationRemove(i)}
                  height={6}
                  width={1}
                >
                  X
                </Button>
              }
            </Stack>
          );
        })}
        <Button
          onClick={() =>
            locationAppend({
              place: ''
            })
          }
          variant="subtle"
          width={40}
        >
          Add provider
        </Button>
      </Fieldset.Root> */}
      <Fieldset.Root label={t`FAQ`} marginTop={4}>
        <Stack>
          <Fieldset.Legend>
            <Trans>FAQ</Trans>
          </Fieldset.Legend>
          <Fieldset.HelperText>
            <Trans>
              If you need Frequently Asked Questions, we recommend four (4) or
              fewer question/answer combos. Start with your most asked question
              at the top. Keep in mind Bitpart will automatically add an 'other'
              question for a freeform ask from a user.
            </Trans>
          </Fieldset.HelperText>
        </Stack>
        {faqFields.map((f, i) => {
          return (
            <Stack
              alignItems={"center"}
              direction={["column", "row"]}
              justifyContent="flex-start"
              key={f.id}
              marginBottom={4}
              spacing={20}
              width="100%"
            >
              <Stack width="100%">
                <Field invalid={!!errors?.faq} errorText={errors.faq?.question}>
                  <Input
                    placeholder={t`Question`}
                    {...register(`faq.${i}.question`)}
                  />
                </Field>
                <Field invalid={!!errors?.faq} errorText={errors.faq?.answer}>
                  <Input
                    placeholder={t`Answer`}
                    {...register(`faq.${i}.answer`)}
                  />
                </Field>
              </Stack>
              {i >= 0 && (
                <Button
                  onClick={() => faqRemove(i)}
                  color="fg"
                  height={6}
                  noArrow
                  variant="subtle"
                  width={1}
                >
                  X
                </Button>
              )}
            </Stack>
          );
        })}
        <Button
          onClick={() =>
            faqAppend({
              question: "",
              answer: "",
            })
          }
          color="fg"
          noArrow
          variant="subtle"
          width={40}
        >
          <Trans>Add FAQ</Trans>
        </Button>
      </Fieldset.Root>
      <Fieldset.Root marginTop={6}>
        <Stack>
          <Fieldset.Legend>
            <Trans>Upload VPN codes</Trans>
          </Fieldset.Legend>
          <Fieldset.HelperText>
            <Trans>
              Please provide a CSV file of your VPN codes for use. Note that the
              list should only include the provider and the code. You must
              download the following template, save and export as a .csv, and
              upload it here. Do not make any changes to the header row.
            </Trans>
          </Fieldset.HelperText>
          <Link color={color} href="/vpn-template.csv" fontSize="sm">
            <Trans>Download template</Trans>
            <FiDownload />
          </Link>
        </Stack>
        <Fieldset.Content>
          <Field
            invalid={!!errors?.csv}
            errorText={!!errors?.csv && errors.csv.message}
          >
            {translationOnly ? null : (
              <FileUploader register={register("csv")} />
            )}
          </Field>
        </Fieldset.Content>
      </Fieldset.Root>
    </>
  );
};
