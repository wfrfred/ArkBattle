import { replaceIn } from "arkbattle/core/common/object.js";
import type { State as Board } from "../board/board.js";
import { locateChess } from "../board/query.js";
import type { Chess } from "../chess/chess.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type { Ref } from "../ref.js";
import { preparationFinished } from "../round/hook.js";
import type { Definition, SoldContext, TriggerContext } from "./definition.js";
import type { Garrison } from "./garrison.js";
import { garrisonsOf } from "./query.js";

function eligible(board: Board, self: Garrison): boolean {
    const location = locateChess(board, self.ref.host);

    return (
        location?.type === "FIELD" ||
        (location?.type === "BENCH" && self.definition.location === "BOARD_AND_BENCH")
    );
}

function hookId({ host, source }: Ref<Garrison>): string {
    return source.type === "INNATE"
        ? `garrison/${host.id}/innate/${source.slot}`
        : `garrison/${host.id}/granted/${source.effect}`;
}

function enable(match: MatchState, self: Garrison): MatchState {
    const definition = self.definition as Definition;
    if (definition.onPreparationFinished) {
        const reference = self.ref;
        const { player } = reference.host;
        const hooks = player.get(match)!.hooks.set(preparationFinished, {
            id: hookId(reference),
            priority: 0,
            invoke: (state) => ({
                state: trigger(state, reference, "onPreparationFinished", null, false),
                value: undefined,
            }),
        });
        match = replaceIn(match, ["players", player.index, "hooks"], hooks);
    }

    return definition.onEnable?.(match, self) ?? match;
}

function disable(match: MatchState, self: Garrison): MatchState {
    const definition = self.definition as Definition;
    if (definition.onPreparationFinished) {
        const { player } = self.ref.host;
        const hooks = player.get(match)!.hooks.remove(preparationFinished, hookId(self.ref));
        match = replaceIn(match, ["players", player.index, "hooks"], hooks);
    }

    return definition.onDisable?.(match, self) ?? match;
}

export function enableGarrison(match: MatchState, reference: Ref<Garrison>): MatchState {
    const self = reference.get(match);

    return self && eligible(reference.host.player.get(match)!.board, self)
        ? enable(match, self)
        : match;
}

export function disableGarrison(match: MatchState, self: Garrison): MatchState {
    return eligible(self.ref.host.player.get(match)!.board, self) ? disable(match, self) : match;
}

export function updateBoardGarrisons(
    match: MatchState,
    player: Ref<PlayerState>,
    board: Board,
): MatchState {
    const before = match;
    const previous = player.get(before)!.board;
    match = replaceIn(match, ["players", player.index, "board"], board);

    for (const { unit } of previous.placements) {
        if (unit.type === "OPERATOR") {
            for (const instance of garrisonsOf(before, unit.chess)) {
                const self = instance.ref.get(match);
                if (self && !eligible(board, self)) {
                    match = disable(match, self);
                }
            }
        }
    }
    for (const { unit } of board.placements) {
        if (unit.type === "OPERATOR") {
            for (const instance of garrisonsOf(before, unit.chess)) {
                if (!eligible(previous, instance)) {
                    match = enableGarrison(match, instance.ref);
                }
            }
        }
    }

    return match;
}

type Timing = "onGain" | "onPreparationFinished";

function trigger(
    match: MatchState,
    reference: Ref<Garrison>,
    timing: Timing,
    parent: TriggerContext | null,
    retriggered: boolean,
): MatchState {
    const self = reference.get(match);
    const path = parent?.path ?? [];
    if (!self || path.includes(reference)) {
        return match;
    }

    const callback = (self.definition as Definition)[timing];
    if (!callback) {
        return match;
    }

    const { host } = reference;
    const { board } = host.player.get(match)!;
    if (timing === "onPreparationFinished" && !eligible(board, self)) {
        return match;
    }
    if (retriggered && locateChess(board, host)?.type === "OVERFLOW") {
        return match;
    }

    return callback(match, self, { path: [...path, reference], retriggered });
}

export function repeatGain(match: MatchState, host: Ref<Chess>, count: number): MatchState {
    const candidates = garrisonsOf(match, host);

    for (let i = 0; i < count; i++) {
        for (const self of candidates) {
            match = trigger(match, self.ref, "onGain", null, false);
        }
    }

    return match;
}

function execute(
    match: MatchState,
    target: Ref<Chess> | Ref<Garrison>,
    timing: Timing,
    parent: TriggerContext | null,
): MatchState {
    if ("host" in target) {
        return trigger(match, target, timing, parent, true);
    }
    for (const self of garrisonsOf(match, target)) {
        match = trigger(match, self.ref, timing, parent, true);
    }

    return match;
}

export function executeGain(
    match: MatchState,
    target: Ref<Chess> | Ref<Garrison>,
    parent: TriggerContext | null,
): MatchState {
    return execute(match, target, "onGain", parent);
}

export function executePreparationFinished(
    match: MatchState,
    target: Ref<Chess> | Ref<Garrison>,
    parent: TriggerContext | null,
): MatchState {
    return execute(match, target, "onPreparationFinished", parent);
}

export function sold(match: MatchState, self: Garrison, context: SoldContext): MatchState {
    return (self.definition as Definition).onSold?.(match, self, context) ?? match;
}
