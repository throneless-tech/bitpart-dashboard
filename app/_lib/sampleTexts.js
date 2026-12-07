import { t } from "@lingui/core/macro";

// text the bot forms start with, in the language of `i18n`
export const sampleTexts = (i18n) => ({
  broadcast: {
    description: t(
      i18n,
    )`Here you'll receive messages about <ADD TOPIC> from <WHO? (OPTIONAL)>. We use this channel so that we are not in a group, which can potentially compromise everyone in the group. We promise not to spam you, but you can leave at any time. If you reply to this number, we won't receive it. So if you want to contact us, please message <ADD SIGNAL USERNAME / EMAIL> who runs this group.`,
  },
  esim: {
    privacyPolicy: t(
      i18n,
    )`The automated system intentionally does not ask for your phone number or location, to help keep you safe. You will be asked to check if you have a compatible phone, and which mobile networks you can see where you use your phone, in order to give you an eSIM that will work.\n\nWe keep records of which eSIMs are distributed or not, in order to provide you with a valid eSIM. This data may also be associated with the profile information you share on Signal (such as your profile name, username, and/or phone number if it's visible); and with metadata (like timestamps of when you contacted us.)\n\nWe record and store this information <WHERE?>. It is deleted <HOW OFTEN?>`,
  },
  helpdesk: {
    privacyPolicy: t(
      i18n,
    )`The automated system we use for this helpdesk, Bitpart, does not ask you for any personal data.\n\nIf what you need support with is not covered by the FAQ and you need to speak to a member of our team, we may ask intake questions and questions about the issue you are facing in order to support you. You can refuse to answer these at any time, but we may not be able to provide you with support.`,
  },
  tipline: {
    privacyPolicy: t(
      i18n,
    )`This tipline does not ask you for any personal data if you want to share a tip.\n\nPersonal data attached to your tip is any information that is visible on your Signal profile (e.g. your profile name, your phone number or username if visible).\n\nRemember, you can adjust your Signal profile settings such as your profile name and image, to give you more anonymity.\n\nAfter sharing a tip, you will be asked if you would like to be contacted, which you can refuse.\n\nIf you would like to be contacted you have the option to share your Signal username or phone number.\n\nTips are recorded & stored <WHERE?>.\n\nWe delete tips every <TIMEFRAME?>.`,
  },
});
