import { describe, expect, it } from 'vitest';
import { MessageBus } from '@/lib/core/messageBus';

describe('MessageBus', () => {
  it('delivers targeted messages and records audit log', () => {
    const bus = new MessageBus();
    const received: string[] = [];

    const unsub = bus.subscribe('dispatch', (msg) => {
      received.push(msg.id);
    });

    const msg = bus.publish({
      type: 'HAZARD_UPDATE',
      sender: 'weather',
      recipients: ['dispatch'],
      payload: { activeCount: 2 },
      reasoning: 'Cyclone shifted north',
    });

    expect(received).toEqual([msg.id]);
    expect(bus.getLog()).toHaveLength(1);
    expect(bus.getLog()[0].reasoning).toBe('Cyclone shifted north');

    unsub();
    bus.publish({
      type: 'HAZARD_UPDATE',
      sender: 'weather',
      recipients: ['dispatch'],
      payload: { activeCount: 3 },
    });
    expect(received).toHaveLength(1);
    expect(bus.getLog()).toHaveLength(2);
  });

  it('broadcasts to all subscribers when recipients is ["all"]', () => {
    const bus = new MessageBus();
    const hits: string[] = [];
    bus.subscribe('fleet', () => hits.push('fleet'));
    bus.subscribe('route', () => hits.push('route'));

    bus.publish({
      type: 'OPERATOR_ACTION',
      sender: 'operator',
      recipients: ['all'],
      payload: { action: 'reset' },
    });

    expect(hits).toEqual(['fleet', 'route']);
  });
});
