import { openedFromHomeScreen } from "@/ui/opened-from-home-screen";
import type { PhoneFacts } from "./phone-state";

/** The file of the app that shows notifications while it is closed. */
const WORKER = "/sw.js";

async function currentSubscription(): Promise<PushSubscription | null> {
  const worker = await navigator.serviceWorker.getRegistration(WORKER);
  return (await worker?.pushManager.getSubscription()) ?? null;
}

export async function readPhoneFacts(): Promise<PhoneFacts> {
  const canNotify =
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window;
  return {
    canNotify,
    isIphone: navigator.userAgent.includes("iPhone"),
    fromHomeScreen: openedFromHomeScreen(),
    permission: canNotify ? Notification.permission : "default",
    hasSubscription: canNotify && (await currentSubscription()) !== null,
  };
}

function bytesOf(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (sign) => sign.charCodeAt(0));
}

/**
 * Asks the person, and gives what the server needs to reach this phone,
 * or null when they did not allow it. An iPhone lets it ask only right
 * after a press, so the question comes before anything else.
 */
export async function subscribePhone(publicKey: string) {
  if ((await Notification.requestPermission()) !== "granted") return null;
  await navigator.serviceWorker.register(WORKER);
  const worker = await navigator.serviceWorker.ready;
  // One made with older keys would be in the way of the new one.
  await (await worker.pushManager.getSubscription())?.unsubscribe();
  const made = await worker.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: bytesOf(publicKey),
  });
  const { endpoint, keys } = made.toJSON();
  return { endpoint, p256dh: keys?.p256dh, auth: keys?.auth };
}

export async function unsubscribePhone(): Promise<void> {
  await (await currentSubscription())?.unsubscribe();
}
