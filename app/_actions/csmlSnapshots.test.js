import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

import { formatCsml } from "./formatBot";
import { escapeSpecials } from "@/app/_utils/escapeSpecials";

const fixture = (botType) => ({
  botType,
  botName: "Acme Bot",
  name: 'Acme "Helpers" \\ Co',
  description: 'We help with "things" & stuff.\nSecond line \\ backslash.',
  about: "About us: we're friendly.",
  safetyTips: 'Stay safe — don\'t share "secrets".',
  privacyPolicy: "We keep data for 30 days.\nAsk us to delete it.",
  referral: "Call the hotline at +1 555 0100.",
  responseTime: "Within 2 days",
  storageAccess: "Only staff can see messages.",
  activationInstructions: 'Open Settings → "Mobile data" → Add eSIM.',
  helpInstructions: "Reply HELP for help.",
  maxCodes: "3",
  vpnName: "SafeVPN",
  faq: [
    { question: 'What is "Acme"?', answer: "A \\ helpful bot." },
    { question: "How do I join?", answer: 'Say "join".' },
  ],
  problems: [
    { problem: "It won't connect", solution: 'Restart and say "hi".' },
    { problem: "No reply", solution: "Wait a minute." },
  ],
  locations: [{ place: "Kenya" }, { place: 'Côte d"Ivoire' }],
  plans: [{ amount: "1GB", length: "7 days" }],
});

const empty = (botType) => ({ ...fixture(botType), faq: [], problems: [] });

describe("csml output before i18n", () => {
  for (const botType of ["broadcast", "esim", "helpdesk", "tipline", "vpn"]) {
    it(`${botType} with every field`, async () => {
      const csml = await formatCsml(escapeSpecials(fixture(botType)), "AB12CD");
      await expect(csml).toMatchFileSnapshot(
        `./__snapshots__/csml/${botType}.csml`,
      );
    });

    it(`${botType} without faq or problems`, async () => {
      const csml = await formatCsml(escapeSpecials(empty(botType)), "AB12CD");
      await expect(csml).toMatchFileSnapshot(
        `./__snapshots__/csml/${botType}.empty.csml`,
      );
    });
  }
});

describe("csml in another language", () => {
  it("translates text and keeps English keywords working", async () => {
    const csml = await formatCsml(
      escapeSpecials(fixture("tipline")),
      "AB12CD",
      "ar-XB",
    );

    expect(csml).not.toContain("Incorrect passcode.");
    expect(csml).toMatch(
      /event\.to_lowercase\(\) == "delete" \|\| event\.to_lowercase\(\) == "[^"]+"/,
    );
    expect(csml).toContain('passcode.contains("AB12CD")');
  });

  it("also accepts the default language's word for 'language'", async () => {
    const csml = await formatCsml(
      escapeSpecials(fixture("tipline")),
      "AB12CD",
      "en",
      "es",
    );

    expect(csml).toContain(
      '(event.to_lowercase() == "language" || event.to_lowercase() == "idioma")',
    );
    expect(csml).not.toContain('event.to_lowercase() == "borrar"');
  });
});
