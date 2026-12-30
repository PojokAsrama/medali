import { createCipheriv, createECDH, hkdfSync, randomBytes } from "node:crypto";

/*
 * Locks a message so that only the phone it is for can read it, not the
 * service that brings it there: RFC 8291, with the "aes128gcm" form of
 * RFC 8188 in one record.
 */

/** The keys a phone gave for the messages to it, in base64url. */
export interface PhoneKeys {
  p256dh: string;
  auth: string;
}

/** What is new for every message. The checks give those of the RFC. */
export interface MessageSecrets {
  salt: Buffer;
  /** The sender's private key for this one message, or a new one. */
  privateKey?: Buffer;
}

const CURVE = "prime256v1";
const RECORD_SIZE = 4096;
const SALT_BYTES = 16;
/** Marks the end of the last record. */
const LAST_RECORD = Buffer.from([2]);

function derive(
  secret: Buffer,
  salt: Buffer,
  info: Buffer | string,
  length: number,
): Buffer {
  return Buffer.from(hkdfSync("sha256", secret, salt, info, length));
}

export function lockMessage(
  text: string,
  phone: PhoneKeys,
  secrets: MessageSecrets = { salt: randomBytes(SALT_BYTES) },
): Buffer {
  const sender = createECDH(CURVE);
  if (secrets.privateKey) sender.setPrivateKey(secrets.privateKey);
  else sender.generateKeys();
  const senderKey = sender.getPublicKey();
  const phoneKey = Buffer.from(phone.p256dh, "base64url");

  const shared = derive(
    sender.computeSecret(phoneKey),
    Buffer.from(phone.auth, "base64url"),
    Buffer.concat([Buffer.from("WebPush: info\0"), phoneKey, senderKey]),
    32,
  );
  const key = derive(shared, secrets.salt, "Content-Encoding: aes128gcm\0", 16);
  const nonce = derive(shared, secrets.salt, "Content-Encoding: nonce\0", 12);

  const cipher = createCipheriv("aes-128-gcm", key, nonce);
  const recordSize = Buffer.alloc(4);
  recordSize.writeUInt32BE(RECORD_SIZE);
  return Buffer.concat([
    secrets.salt,
    recordSize,
    Buffer.from([senderKey.length]),
    senderKey,
    cipher.update(Buffer.concat([Buffer.from(text), LAST_RECORD])),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
}
