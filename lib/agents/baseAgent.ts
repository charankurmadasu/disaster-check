import { MessageBus } from '../core/messageBus';
import { AgentId, MessageType, SwarmAgentId, SwarmMessage } from '../core/types';

export interface AgentContext {
  tick: number;
  bus: MessageBus;
  getState: () => import('../core/store').SwarmState;
}

export abstract class BaseAgent {
  abstract readonly id: SwarmAgentId;
  abstract readonly name: string;
  abstract readonly role: string;

  protected emit<T>(
    ctx: AgentContext,
    type: MessageType,
    recipients: AgentId[] | ['all'],
    payload: T,
    reasoning: string,
    correlationId?: string
  ): SwarmMessage<T> {
    const msg = ctx.bus.publish({
      type,
      sender: this.id,
      recipients,
      payload,
      reasoning,
      correlationId,
    });
    ctx.getState().recordAgentActivity(this.id, reasoning, msg);
    return msg;
  }

  abstract onTick(ctx: AgentContext): void;
  abstract onMessage(message: SwarmMessage, ctx: AgentContext): void;
}
