export const PASSCODE_TAG = "[passcode]";

export const renderTemplate = (csml, passcode) =>
  String(csml ?? "")
    .split(PASSCODE_TAG)
    .join(passcode);
