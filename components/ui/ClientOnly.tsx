"use client";

import * as React from "react";

const subscribe = () => () => {};

/** For decorative copies: added in the browser, so the page's text is not there twice. */
export function ClientOnly({ children }: { children: React.ReactNode }) {
  return React.useSyncExternalStore(subscribe, () => true, () => false) ? children : null;
}
