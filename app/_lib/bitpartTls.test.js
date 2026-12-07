import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { bitpartSocketOptions } from "./bitpart";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bitpart-tls-"));
const file = (name) => {
  const p = path.join(dir, name);
  fs.writeFileSync(p, `${name} contents`);
  return p;
};

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("bitpartSocketOptions", () => {
  it("uses plain websockets unless TLS is turned on", () => {
    expect(bitpartSocketOptions({})).toEqual({ scheme: "ws", tls: {} });
    expect(bitpartSocketOptions({ BITPART_SERVER_TLS: "false" }).scheme).toBe(
      "ws",
    );
  });

  it("uses wss with the system CAs by default", () => {
    expect(bitpartSocketOptions({ BITPART_SERVER_TLS: "true" })).toEqual({
      scheme: "wss",
      tls: {},
    });
  });

  it("reads a private CA and a client certificate for mutual TLS", () => {
    const { scheme, tls } = bitpartSocketOptions({
      BITPART_SERVER_TLS: "1",
      BITPART_SERVER_CA: file("ca.pem"),
      BITPART_CLIENT_CERT: file("cert.pem"),
      BITPART_CLIENT_KEY: file("key.pem"),
    });

    expect(scheme).toBe("wss");
    expect(String(tls.ca)).toBe("ca.pem contents");
    expect(String(tls.cert)).toBe("cert.pem contents");
    expect(String(tls.key)).toBe("key.pem contents");
  });

  it("needs the client certificate and key together", () => {
    expect(() =>
      bitpartSocketOptions({
        BITPART_SERVER_TLS: "true",
        BITPART_CLIENT_CERT: file("cert.pem"),
      }),
    ).toThrow(/must be set together/);
  });
});
