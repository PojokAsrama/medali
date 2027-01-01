import { checkSwitcherAtStartup } from "@/auth/account-switcher";
import { isServingApp } from "@/settings";

/** Runs once when the app starts. */
export async function register(): Promise<void> {
  checkSwitcherAtStartup(process.env);
  if (isServingApp()) {
    const { startNotificationClock } = await import(
      "@/notifications/start-clock"
    );
    startNotificationClock();
  }
}
