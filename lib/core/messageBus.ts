import { MAX_MESSAGE_LOG } from './config';
import { AgentId, MessageType, SwarmMessage } from './types';

export type MessageHandler = (message: SwarmMessage) => void;

export class MessageBus {
  private subscribers = new Map<AgentId | 'all', Set<MessageHandler>>();
  private log: SwarmMessage[] = [];
  private counter = 0;

  subscribe(recipient: AgentId | 'all', handler: MessageHandler): () => void {
    let set = this.subscribers.get(recipient);
    if (!set) {
      set = new Set();
      this.subscribers.set(recipient, set);
    }
    set.add(handler);
    return () => {
      set?.delete(handler);
    };
  }

  publish<T>(params: {
    type: MessageType;
    sender: AgentId;
    recipients: AgentId[] | ['all'];
    payload: T;
    correlationId?: string;
    reasoning?: string;
  }): SwarmMessage<T> {
    this.counter += 1;
    const message: SwarmMessage<T> = {
      id: `msg-${Date.now()}-${this.counter}`,
      type: params.type,
      sender: params.sender,
      recipients: params.recipients,
      payload: params.payload,
      timestamp: Date.now(),
      correlationId: params.correlationId ?? `corr-${this.counter}`,
      reasoning: params.reasoning,
    };

    this.log.unshift(message);
    if (this.log.length > MAX_MESSAGE_LOG) {
      this.log.length = MAX_MESSAGE_LOG;
    }

    // Deliver to 'all' subscribers
    const allHandlers = this.subscribers.get('all');
    if (allHandlers) {
      for (const handler of allHandlers) {
        handler(message);
      }
    }

    // Deliver to targeted recipients
    if (!(params.recipients.length === 1 && params.recipients[0] === 'all')) {
      for (const recipient of params.recipients) {
        const handlers = this.subscribers.get(recipient);
        if (handlers) {
          for (const handler of handlers) {
            handler(message);
          }
        }
      }
    } else {
      // Broadcast to all registered agent channels as well
      for (const [key, handlers] of this.subscribers.entries()) {
        if (key === 'all' || key === params.sender) continue;
        for (const handler of handlers) {
          handler(message);
        }
      }
    }

    return message;
  }

  getLog(): SwarmMessage[] {
    return this.log;
  }

  clear(): void {
    this.log = [];
    this.counter = 0;
  }
}
