import type { webcrypto } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { verifyDiscordRequest } from "./index.ts";

type CryptoKey = webcrypto.CryptoKey;

const TIMESTAMP = "1764340000";
const BODY = JSON.stringify({ type: 1, id: "123", token: "abc" });

function toHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function newKeyPair(): Promise<{ publicKeyHex: string; privateKey: CryptoKey }> {
  const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, true, [
    "sign",
    "verify",
  ])) as webcrypto.CryptoKeyPair;
  const publicKeyHex = toHex(await crypto.subtle.exportKey("raw", pair.publicKey));
  return { publicKeyHex, privateKey: pair.privateKey };
}

async function sign(privateKey: CryptoKey, timestamp: string, body: string): Promise<string> {
  const message = new TextEncoder().encode(timestamp + body);
  return toHex(await crypto.subtle.sign("Ed25519", privateKey, message));
}

describe("verifyDiscordRequest", () => {
  let publicKeyHex: string;
  let signatureHex: string;

  beforeAll(async () => {
    const pair = await newKeyPair();
    publicKeyHex = pair.publicKeyHex;
    signatureHex = await sign(pair.privateKey, TIMESTAMP, BODY);
  });

  it("accepts a correctly signed request", async () => {
    expect(await verifyDiscordRequest(publicKeyHex, signatureHex, TIMESTAMP, BODY)).toBe(true);
  });

  it("accepts upper-case hex", async () => {
    expect(
      await verifyDiscordRequest(
        publicKeyHex.toUpperCase(),
        signatureHex.toUpperCase(),
        TIMESTAMP,
        BODY,
      ),
    ).toBe(true);
  });

  it("rejects a tampered body", async () => {
    const tampered = BODY.replace('"abc"', '"abd"');
    expect(await verifyDiscordRequest(publicKeyHex, signatureHex, TIMESTAMP, tampered)).toBe(false);
  });

  it("rejects a different timestamp", async () => {
    expect(await verifyDiscordRequest(publicKeyHex, signatureHex, "1764340001", BODY)).toBe(false);
  });

  it("rejects a signature made with another key", async () => {
    const other = await newKeyPair();
    const otherSignature = await sign(other.privateKey, TIMESTAMP, BODY);
    expect(await verifyDiscordRequest(publicKeyHex, otherSignature, TIMESTAMP, BODY)).toBe(false);
  });

  it("rejects the right signature checked against another public key", async () => {
    const other = await newKeyPair();
    expect(await verifyDiscordRequest(other.publicKeyHex, signatureHex, TIMESTAMP, BODY)).toBe(
      false,
    );
  });

  it("rejects an all-zero signature against a real key", async () => {
    expect(await verifyDiscordRequest(publicKeyHex, "00".repeat(64), TIMESTAMP, BODY)).toBe(false);
  });

  it.each([
    ["non-hex characters", (s: string) => `zz${s.slice(2)}`],
    ["odd length", (s: string) => s.slice(1)],
    ["too short", (s: string) => s.slice(0, 64)],
    ["empty", () => ""],
  ])("rejects a malformed signature (%s)", async (_name, mangle) => {
    expect(await verifyDiscordRequest(publicKeyHex, mangle(signatureHex), TIMESTAMP, BODY)).toBe(
      false,
    );
  });

  it.each([
    ["non-hex characters", (s: string) => `zz${s.slice(2)}`],
    ["too long", (s: string) => `${s}00`],
    ["empty", () => ""],
  ])("rejects a malformed public key (%s)", async (_name, mangle) => {
    expect(await verifyDiscordRequest(mangle(publicKeyHex), signatureHex, TIMESTAMP, BODY)).toBe(
      false,
    );
  });
});
