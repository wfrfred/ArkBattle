import type { MatchState } from "../match.js";

export type Contribution<C, V> = (match: MatchState, context: C) => V;
