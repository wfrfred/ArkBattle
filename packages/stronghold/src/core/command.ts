import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import type { ChessId } from "./chess/chess.js";
import { currentDecision } from "./decision.js";
import { canCompleteSelections } from "./selection.js";
import { spend } from "./economy.js";
import type { EquipmentId } from "./equipment/index.js";
import { boardTile } from "./formation/board.js";
import { preparingPlayer, updatePlayer, type MatchState } from "./match.js";
import type { PlayerIndex } from "./player.js";
import type { OfferId } from "./shop/index.js";

export type CommandTarget =
    | { readonly type: "NONE" }
    | { readonly type: "CHESS"; readonly chess: ChessId }
    | { readonly type: "EQUIPMENT"; readonly equipment: EquipmentId }
    | { readonly type: "OFFER"; readonly slot: number; readonly offer: OfferId }
    | { readonly type: "TILE"; readonly tile: TilePosition };

export interface CommandContext {
    readonly player: PlayerIndex;
    readonly target: CommandTarget;
    readonly command: CommandState;
}

export interface CommandDefinition {
    readonly id: string;
    readonly target: CommandTarget["type"];
    readonly cost: number;
    readonly usage:
        | { readonly type: "ROUND" | "MATCH"; readonly count: number }
        | { readonly type: "COOLDOWN"; readonly rounds: number }
        | { readonly type: "UNLIMITED" };
    readonly duringRecruitment?: boolean;
    readonly accepts?: (match: MatchState, context: CommandContext) => boolean;
    readonly execute: (match: MatchState, context: CommandContext) => MatchState;
}

export interface CommandState {
    readonly definition: CommandDefinition;
    readonly generation: number;
    readonly level: number;
    readonly cost: number;
    readonly remainingUses: number | null;
    readonly availableRound: number;
}

export interface CommandQuote {
    readonly id: string;
    readonly generation: number;
    readonly level: number;
    readonly round: number;
    readonly price: number;
    readonly target: CommandTarget;
}

export function initialCommand(definition: CommandDefinition, generation = 0): CommandState {
    const { usage } = definition;
    return {
        definition,
        generation,
        level: 1,
        cost: definition.cost,
        remainingUses: "count" in usage ? usage.count : null,
        availableRound: 1,
    };
}

export function replaceCommand(
    match: MatchState,
    player: PlayerIndex,
    definition: CommandDefinition,
): MatchState {
    return updatePlayer(match, player, (self) => ({
        ...self,
        strategy: {
            ...self.strategy,
            command: initialCommand(definition, (self.strategy.command?.generation ?? 0) + 1),
        },
    }));
}

export function updateCommand(
    match: MatchState,
    player: PlayerIndex,
    change: (command: CommandState) => CommandState,
): MatchState {
    const command = match.players[player]!.strategy.command;
    if (!command) {
        return match;
    }
    const next = change(command);
    return next === command
        ? match
        : updatePlayer(match, player, (self) => ({
              ...self,
              strategy: { ...self.strategy, command: next },
          }));
}

export function resetRoundUses(command: CommandState | null): CommandState | null {
    const usage = command?.definition.usage;
    return command && usage?.type === "ROUND"
        ? { ...command, remainingUses: usage.count }
        : command;
}

function hasTarget(match: MatchState, player: PlayerIndex, target: CommandTarget): boolean {
    const { inventory, shop } = match.players[player]!;
    switch (target.type) {
        case "NONE":
            return true;
        case "CHESS":
            return inventory.chess.has(target.chess) && !inventory.pending.includes(target.chess);
        case "EQUIPMENT":
            return inventory.equipment.some(
                (item) => item !== null && item.id === target.equipment,
            );
        case "OFFER":
            return (
                Number.isSafeInteger(target.slot) &&
                Number.isSafeInteger(target.offer) &&
                shop.slots[target.slot]?.id === target.offer
            );
        case "TILE":
            return boardTile(match, player, target.tile) !== undefined;
    }
}

export function quoteCommand(
    match: MatchState,
    player: PlayerIndex,
    target: CommandTarget,
): CommandQuote | null {
    const self = preparingPlayer(match, player);
    const command = self?.strategy.command;
    if (
        !self ||
        !command ||
        command.definition.target !== target.type ||
        match.round < command.availableRound ||
        command.remainingUses === 0 ||
        !Number.isSafeInteger(command.cost) ||
        command.cost < 0 ||
        command.cost > self.funds
    ) {
        return null;
    }
    const pending = currentDecision(match, player);
    if (
        pending &&
        (pending.type !== "CHOICE" ||
            !pending.recruitment ||
            !command.definition.duringRecruitment ||
            !canCompleteSelections(match, { player, price: command.cost, delivering: [] }))
    ) {
        return null;
    }
    if (
        !hasTarget(match, player, target) ||
        command.definition.accepts?.(match, { player, target, command }) === false
    ) {
        return null;
    }
    return {
        id: command.definition.id,
        generation: command.generation,
        level: command.level,
        round: match.round,
        price: command.cost,
        target,
    };
}

export function useCommand(
    match: MatchState,
    player: PlayerIndex,
    quote: CommandQuote,
): MatchState {
    const current = quoteCommand(match, player, quote.target);
    if (
        !current ||
        current.id !== quote.id ||
        current.generation !== quote.generation ||
        current.round !== quote.round ||
        current.level !== quote.level ||
        current.price !== quote.price
    ) {
        return match;
    }
    const command = match.players[player]!.strategy.command!;
    const usage = command.definition.usage;
    match = spend(match, player, current.price);
    match = updateCommand(match, player, (self) => ({
        ...self,
        remainingUses: self.remainingUses === null ? null : self.remainingUses - 1,
        availableRound:
            usage.type === "COOLDOWN" ? match.round + usage.rounds : self.availableRound,
    }));
    return command.definition.execute(match, { player, target: current.target, command });
}
