// separate from admin.js so auth.js can import it without a cycle

export const adminUsernames = (value = process.env.BITPART_ADMINS) =>
  (value ?? "")
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);

export const isAdminUsername = (username) =>
  !!username && adminUsernames().includes(username);

export const isReservedUsername = (username) =>
  typeof username === "string" &&
  adminUsernames().some(
    (name) => name.toLowerCase() === username.trim().toLowerCase(),
  );
