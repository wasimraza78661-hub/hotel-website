import { EventEmitter } from 'events';

export type ServerEvent =
  | { type: 'order_created'; payload: { id: string; orderNumber: string; orderType: string; status: string; location?: string; totalAmount: number } }
  | { type: 'order_updated'; payload: { id: string; orderNumber: string; status: string; updatedAt: string } }
  | { type: 'booking_created'; payload: { id: string; bookingReference: string; status: string } }
  | { type: 'booking_updated'; payload: { id: string; bookingReference: string; status: string } }
  | { type: 'notification'; payload: { id: string; isAdminAlert: boolean; title: string; message: string } };

declare global {
  var __gbhpEventBus: EventEmitter | undefined;
}

const bus: EventEmitter = globalThis.__gbhpEventBus ?? new EventEmitter();
bus.setMaxListeners(100);
globalThis.__gbhpEventBus = bus;

export function emitEvent(event: ServerEvent): void {
  bus.emit('event', event);
}

export function subscribeEvents(listener: (event: ServerEvent) => void): () => void {
  bus.on('event', listener);
  return () => bus.off('event', listener);
}
