import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** "⌘" on Apple platforms, "Ctrl" elsewhere. Server snapshot is "⌘" so hydration stays consistent. */
export function useModKey() {
  return useSyncExternalStore(
    noop,
    () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"),
    () => "⌘",
  );
}
