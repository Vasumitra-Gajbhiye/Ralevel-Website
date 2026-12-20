import type { DeckActor } from "../service";

/**
 * Who the agent is. A constant, so no input can change it: without
 * `canPublish`, everything it makes has to pass human review.
 */
export const DUET_ACTOR: Readonly<DeckActor> = Object.freeze({
  userId: "agent:duet",
  name: "Claude Duet",
  canPublish: false,
  via: "mcp",
});
