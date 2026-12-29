import type { CommandDefinition, CommandState } from "./command.js";
import type { PlayerState } from "./player.js";

export interface StrategyDefinition {
    readonly id: string;
    readonly initialCommand: CommandDefinition | null;
    readonly initialize?: (self: PlayerState) => PlayerState;
}

export interface StrategyState {
    readonly definition: StrategyDefinition;
    readonly command: CommandState | null;
}
