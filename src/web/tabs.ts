import type { KeyboardEvent } from "react";

/** Horizontal ARIA tabs: roving focus, RTL-aware arrows and automatic activation. */
export function handleTabKeys(event: KeyboardEvent<HTMLDivElement>) {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  const tabs = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>(
      'button[role="tab"]:not(:disabled)',
    ),
  );
  const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
  if (current < 0 || tabs.length === 0) return;
  const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
  let next;
  if (event.key === "Home") next = 0;
  else if (event.key === "End") next = tabs.length - 1;
  else {
    const delta = (event.key === "ArrowRight" ? 1 : -1) * (rtl ? -1 : 1);
    next = (current + delta + tabs.length) % tabs.length;
  }
  event.preventDefault();
  tabs[next].focus();
  tabs[next].click();
}
