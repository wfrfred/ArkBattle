import type { Ref } from "./common/ref.js";
import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import { isPendingChess, type ChessId } from "./chess/chess.js";
import { currentDecision } from "./decision/decision.js";
import { spend } from "./economy.js";
import type { EquipmentId } from "./equipment/index.js";
import { boardTile } from "./formation/board.js";
import { preparingPlayer, type MatchState } from "./match.js";
import type { PlayerIndex, PlayerState } from "./player.js";
import { canAffordChoices } from "./decision/eligibility.js";
import { getSlot, type Position } from "./shop/index.js";

export type CommandTarget =
    | { readonly type: "NONE" }
    | { readonly type: "CHESS"; readonly chess: ChessId }
    | { readonly type: "EQUIPMENT"; readonly equipment: EquipmentId }
    | { readonly type: "SLOT"; readonly position: Position }
    | { readonly type: "TILE"; readonly tile: TilePosition };

export type CommandTargetType = CommandTarget["type"];

export interface CommandContext<K extends CommandTargetType = CommandTargetType> {
    readonly player: Ref<PlayerState>;
    readonly target: Extract<CommandTarget, { type: K }>;
    readonly command: CommandState;
}

export type CommandUsage =
    | { readonly type: "ROUND" | "MATCH"; readonly count: number }
    | { readonly type: "COOLDOWN"; readonly rounds: number }
    | { readonly type: "UNLIMITED" };

export type CommandDefinition<K extends CommandTargetType = CommandTargetType> = {
    [T in K]: {
        readonly id: string;
        readonly target: T;
        readonly cost: number;
        readonly usage: CommandUsage;
        readonly duringRecruitment: boolean;
        readonly accepts?: (match: MatchState, context: CommandContext<T>) => boolean;
        readonly execute: (match: MatchState, context: CommandContext<T>) => MatchState | null;
    };
}[K];

export interface CommandState {
    readonly definition: CommandDefinition;
    readonly generation: number;
    readonly level: number;
    readonly cost: number;
    readonly remainingUses: number | null;
    readonly availableRound: number;
}

export interface CommandQuote {
    readonly player: PlayerIndex;
    readonly generation: number;
    readonly level: number;
    readonly round: number;
    readonly price: number;
    readonly target: CommandTarget;
}

export function initialCommand(definition: CommandDefinition, generation: number): CommandState {
    const { usage } = definition;
    assertNonnegativeSafeInteger(definition.cost, "command cost");

    const limited = usage.type === "ROUND" || usage.type === "MATCH";
    if (limited) {
        assertPositiveSafeInteger(usage.count, "command uses");
    } else if (usage.type === "COOLDOWN") {
        assertPositiveSafeInteger(usage.rounds, "command cooldown");
    }

    return {
        definition,
        generation,
        level: 1,
        cost: definition.cost,
        remainingUses: limited ? usage.count : null,
        availableRound: 1,
    };
}

function setCommand(
    match: MatchState,
    player: Ref<PlayerState>,
    command: CommandState,
): MatchState {
    return replaceIn(match, ["players", player.index, "strategy", "command"], command);
}

export function replaceCommand(
    match: MatchState,
    player: Ref<PlayerState>,
    definition: CommandDefinition,
): MatchState {
    const self = player.get(match);
    if (!self) {
        return match;
    }

    const previous = self.strategy.command;

    return setCommand(match, player, initialCommand(definition, (previous?.generation ?? 0) + 1));
}

export function setCommandCost(
    match: MatchState,
    player: Ref<PlayerState>,
    generation: number,
    cost: number,
): MatchState {
    assertNonnegativeSafeInteger(cost, "command cost");
    const command = player.get(match)?.strategy.command;

    return command?.generation === generation && command.cost !== cost
        ? setCommand(match, player, { ...command, cost })
        : match;
}

export function setCommandLevel(
    match: MatchState,
    player: Ref<PlayerState>,
    generation: number,
    level: number,
): MatchState {
    assertPositiveSafeInteger(level, "command level");
    const command = player.get(match)?.strategy.command;

    return command?.generation === generation && command.level !== level
        ? setCommand(match, player, { ...command, level })
        : match;
}

export function resetRoundUses(command: CommandState | null): CommandState | null {
    const usage = command?.definition.usage;

    return command && usage?.type === "ROUND" && command.remainingUses !== usage.count
        ? { ...command, remainingUses: usage.count }
        : command;
}

function hasTarget(match: MatchState, player: Ref<PlayerState>, target: CommandTarget): boolean {
    const { inventory, shop } = player.get(match)!;

    switch (target.type) {
        case "NONE":
            return true;

        case "CHESS":
            return inventory.chess.has(target.chess) && !isPendingChess(inventory, target.chess);

        case "EQUIPMENT":
            return inventory.equipment.some(
                (item) => item !== null && item.id === target.equipment,
            );

        case "SLOT":
            return getSlot(shop.page, target.position) !== null;

        case "TILE":
            return boardTile(match, player, target.tile) !== undefined;
    }
}

function accepts<K extends CommandTargetType>(
    match: MatchState,
    definition: CommandDefinition<K>,
    context: CommandContext<K>,
): boolean {
    return (
        definition.target === context.target.type && definition.accepts?.(match, context) !== false
    );
}

export function quoteCommand(
    match: MatchState,
    player: Ref<PlayerState>,
    target: CommandTarget,
): CommandQuote | null {
    const self = preparingPlayer(match, player);
    const command = self?.strategy.command;
    if (
        !self ||
        !command ||
        command.remainingUses === 0 ||
        command.availableRound > match.round ||
        command.cost > self.economy.funds ||
        !hasTarget(match, player, target)
    ) {
        return null;
    }

    const pending = currentDecision(match, player);
    if (
        pending &&
        (pending.type !== "CHOICE" ||
            !pending.recruitment ||
            !command.definition.duringRecruitment ||
            !canAffordChoices(match, player, self.economy.funds - command.cost))
    ) {
        return null;
    }
    if (!accepts(match, command.definition, { player, command, target })) {
        return null;
    }

    return {
        player: player.index,
        generation: command.generation,
        level: command.level,
        round: match.round,
        price: command.cost,
        target,
    };
}

function execute<K extends CommandTargetType>(
    match: MatchState,
    definition: CommandDefinition<K>,
    context: CommandContext<K>,
): MatchState | null {
    return definition.execute(match, context);
}

export function useCommand(
    match: MatchState,
    player: Ref<PlayerState>,
    quote: CommandQuote,
): MatchState {
    const current = quoteCommand(match, player, quote.target);
    if (!current) {
        return match;
    }
    if (
        current.player !== quote.player ||
        current.generation !== quote.generation ||
        current.round !== quote.round ||
        current.level !== quote.level ||
        current.price !== quote.price
    ) {
        return match;
    }

    const previous = player.get(match)!.strategy.command!;
    const { usage } = previous.definition;
    const command = {
        ...previous,
        remainingUses: previous.remainingUses === null ? null : previous.remainingUses - 1,
        availableRound:
            usage.type === "COOLDOWN" ? match.round + usage.rounds : previous.availableRound,
    };
    const paid = setCommand(spend(match, player, current.price), player, command);

    return execute(paid, command.definition, { player, command, target: current.target }) ?? match;
}
