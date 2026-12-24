import { fetchReels } from "../services/reels";
import { createInvalidationSubscriber } from "../services/live";
import { useLiveResource } from "./useLiveResource";

const subscribe = createInvalidationSubscriber("reels");

export function useReels() {
  const result = useLiveResource(fetchReels, subscribe);

  return {
    status: result.status,
    reels: result.data ?? [],
    stale: result.stale,
    retry: result.retry
  };
}
