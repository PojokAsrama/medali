/** Whether an iPhone or another browser opened the app from its icon. */
export function openedFromHomeScreen(): boolean {
  const iphone = navigator as Navigator & { standalone?: boolean };
  return (
    iphone.standalone === true ||
    window.matchMedia("(display-mode: standalone)").matches
  );
}
