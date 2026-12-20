export interface PollStreamEvent {
  type: "vote_recorded" | "status_changed" | "heartbeat";
  pollSlug: string;
  totalVotes?: number;
  status?: string;
  timestamp: string;
}

type StreamListener = (event: PollStreamEvent) => void;

const globalHubState = globalThis as typeof globalThis & {
  __yukpilihSseHub?: Map<string, Set<StreamListener>>;
};

function getHub(): Map<string, Set<StreamListener>> {
  if (!globalHubState.__yukpilihSseHub) {
    globalHubState.__yukpilihSseHub = new Map();
  }
  return globalHubState.__yukpilihSseHub;
}

export function subscribePollStream(
  pollSlug: string,
  listener: StreamListener,
): () => void {
  const hub = getHub();
  let listeners = hub.get(pollSlug);
  if (!listeners) {
    listeners = new Set();
    hub.set(pollSlug, listeners);
  }
  listeners.add(listener);

  return () => {
    const current = hub.get(pollSlug);
    if (!current) return;
    current.delete(listener);
    if (current.size === 0) {
      hub.delete(pollSlug);
    }
  };
}

export function publishPollEvent(event: PollStreamEvent): void {
  const listeners = getHub().get(event.pollSlug);
  if (!listeners || listeners.size === 0) return;

  for (const listener of listeners) {
    try {
      listener(event);
    } catch {
      listeners.delete(listener);
    }
  }
}

export function getActiveViewerCount(pollSlug: string): number {
  return getHub().get(pollSlug)?.size ?? 0;
}
