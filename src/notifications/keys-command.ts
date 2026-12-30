import { newPushKeys } from "./push-keys";

/*
 * Makes the two keys of the notifications and shows them once, for the
 * person who fills them in at the hosting. Nothing is written to a file.
 */
const keys = newPushKeys();
console.log(`NOTIFICATION_PUBLIC_KEY=${keys.publicKey}`);
console.log(`NOTIFICATION_PRIVATE_KEY=${keys.privateKey}`);
console.log(
  "Fill both in at the hosting and keep a copy somewhere safe. Never put the private one in the repo or in a chat.",
);
