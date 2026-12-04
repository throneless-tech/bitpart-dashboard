export const appBaseUrl = (env = process.env) =>
  new URL(env.APP_URL || env.BETTER_AUTH_URL || "http://localhost:3000");
