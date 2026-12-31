import { COPYABLE_ADDRESS } from "@shared/linkAddress";

/**
 * The copy key on a focused link copies its address, the way a Mac, which has
 * no menu key, takes Copy address by keys (docs/keyboard.md, "Copy with the
 * pointer"). Selected words copy as ever. A card's or a panel's frame is a
 * document of its own, whose bridge does the same.
 */
export function copyFocusedLink(): () => void {
  const copy = (event: ClipboardEvent) => {
    const link = document.activeElement;
    if (!(link instanceof HTMLAnchorElement) || String(getSelection())) return;
    if (!COPYABLE_ADDRESS.test(link.href)) return;
    event.clipboardData?.setData("text/plain", link.href);
    event.preventDefault();
  };
  document.addEventListener("copy", copy);
  return () => document.removeEventListener("copy", copy);
}
