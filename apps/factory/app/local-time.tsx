"use client";

import { useSyncExternalStore } from "react";
import { formatDateTime } from "../lib/panel/format";

// The panel's one client component. The server renders a time in UTC and says "UTC", so the page reads right before
// and without JavaScript. In the browser the same time is written in the viewer's zone, with the zone's name beside it.
// React hydrates with the server's UTC, then swaps in the viewer's zone: there is no mismatch to repair.
const subscribe = () => () => {}; // the viewer's zone does not change while the page is open
const viewerZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const serverZone = () => "UTC";

export function LocalTime({ iso }: { iso: string }) {
  const zone = useSyncExternalStore(subscribe, viewerZone, serverZone);
  const { text, zone: name } = formatDateTime(iso, zone);
  return (
    <>
      <time dateTime={iso}>{text}</time> <span className="zone">{name}</span>
    </>
  );
}
