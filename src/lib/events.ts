export interface DomainEvent {
  type: string;
  entity: string;
  entityId?: string;
  occurredAt: string;
  [key: string]: unknown;
}

/** Realtime seam: currently a logged no-op; later fans out to SSE/WebSocket without touching services/routes. */
export function publish(event: Omit<DomainEvent, "occurredAt"> & { occurredAt?: string }): void {
  const full: DomainEvent = { ...event, type: String(event.type), entity: String(event.entity), entityId: event.entityId ? String(event.entityId) : undefined, occurredAt: event.occurredAt ?? new Date().toISOString() };
  console.log("[event]", JSON.stringify(full));
}
