import { COPYABLE_ADDRESS } from "@shared/linkAddress";

/**
 * The copy key on a focused link copies its address, the way a Mac, which has
 * no menu key, takes Copy address by keys (docs/keyboard.md, "Copy with the
 * pointer"). Selected words copy as ever, and a handler that took the copy
 * keeps it. The address is judged as written: a relative one resolves against
 * the window's own, which in a paired browser is the server's. A card's or a
 * panel's frame is a document of its own, whose bridge does the same.
 */
export function copyFocusedLink(): () => void {
  const copy = (event: ClipboardEvent) => {
    if (event.defaultPrevented) return;
    const link = document.activeElement;
    if (!(link instanceof HTMLAnchorElement) || String(getSelection())) return;
    const address = URL.parse(link.getAttribute("href") ?? "")?.href;
    if (!address || !COPYABLE_ADDRESS.test(address)) return;
    event.clipboardData?.setData("text/plain", address);
    event.preventDefault();
  };
  window.addEventListener("copy", copy);
  return () => window.removeEventListener("copy", copy);
}
