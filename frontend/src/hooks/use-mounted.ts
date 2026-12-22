import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** True after hydration. Avoids setState-in-effect and hydration mismatches for client-only widgets. */
export function useMounted(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
