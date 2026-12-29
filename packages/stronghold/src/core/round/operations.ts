import { replaceIn } from "arkbattle/core/common/object.js";
import { planBattles } from "../battle/plan.js";
import { discardOverflow, refill } from "../overflow.js";
import { resetRoundUses } from "../command.js";
import type { Ref } from "../ref.js";
import { clearTemporaryLayers } from "../covenant/index.js";
import { currentDecision, startSelection } from "../decision/decision.js";
import { assertCompletable } from "../decision/eligibility.js";
import { resolvePending } from "../decision/operations.js";
import { settleIncome } from "../economy.js";
import { consumeBattleEffects, expireRoundEffects, withBattleEffects } from "../effects.js";
import { createEncounter } from "../encounter.js";
import { reconcileSummons } from "../board/summon.js";
import * as chess from "../chess/chess.js";
import * as equipment from "../equipment/equipment.js";
import { activePlayers, type MatchState, type RoundDefinition } from "../match.js";
import type { MatchPhase } from "../phase.js";
import type { PlayerState } from "../player.js";
import * as shop from "../shop/shop.js";
import { discountUpgrade } from "../shop/operations.js";
import { roundRefresh } from "../shop/refresh.js";
import { notifyAll } from "../hook.js";
import { preparationStarted, preparationFinished } from "./hook.js";

export function preparationPhase(
    round: RoundDefinition,
    players: readonly PlayerState[],
): MatchPhase {
    const encounter = createEncounter(round.enemies, players.length);
    if (round.specialPreparation) {
        const selection = startSelection(round.specialPreparation.selection, players);

        return { type: "SPECIAL_PREPARATION", encounter, selection };
    }

    return { type: "PREPARATION", encounter, closing: false, ready: new Set() };
}

function resetRound(self: PlayerState, round: number): PlayerState {
    self = expireRoundEffects(self, round);
    self = replaceIn(self, ["chess"], chess.resetRound(self.chess));
    self = replaceIn(self, ["equipment"], equipment.resetRound(self.equipment));
    self = replaceIn(self, ["shop"], shop.resetRound(self.shop));

    return replaceIn(self, ["strategy", "command"], resetRoundUses(self.strategy.command));
}

export function enterPreparation(match: MatchState): MatchState {
    const active = activePlayers(match);
    if (match.round > 1) {
        for (const player of active) {
            const next = resetRound(player.get(match)!, match.round);
            match = replaceIn(match, ["players", player.index], next);
        }

        for (const player of active) {
            match = clearTemporaryLayers(match, player);
        }
    }

    match = settleIncome(match);

    for (const player of active) {
        if (match.round > 1) {
            const { upgradeDiscount } = player.get(match)!.shop.definition;
            match = discountUpgrade(match, player, upgradeDiscount);
        }

        match = roundRefresh(match, player);
    }

    match = notifyAll(
        match,
        preparationStarted,
        active.map((player) => ({ player })),
    );

    for (const player of active) {
        match = refill(reconcileSummons(match, player), player);
    }

    assertCompletable(match);

    return match;
}

export function advanceRound(match: MatchState): MatchState {
    const round = match.definition.rounds[match.round]!;
    const phase = preparationPhase(round, match.players);

    return enterPreparation({ ...match, round: match.round + 1, phase });
}

export function finishSpecialPreparation(
    match: MatchState,
    round: number,
    reason: "COMPLETE" | "TIMEOUT",
): MatchState {
    if (
        match.round !== round ||
        match.phase.type !== "SPECIAL_PREPARATION" ||
        !["COMPLETE", "TIMEOUT"].includes(reason)
    ) {
        return match;
    }
    if (reason === "TIMEOUT") {
        match = resolvePending(match);
    }
    if (
        match.phase.type !== "SPECIAL_PREPARATION" ||
        match.phase.selection ||
        activePlayers(match).some((player) => currentDecision(match, player))
    ) {
        return match;
    }

    return {
        ...match,
        phase: {
            type: "PREPARATION",
            encounter: match.phase.encounter,
            closing: false,
            ready: new Set(),
        },
    };
}

export function setReady(match: MatchState, player: Ref<PlayerState>, ready: boolean): MatchState {
    const { phase } = match;
    if (
        phase.type !== "PREPARATION" ||
        typeof ready !== "boolean" ||
        phase.ready.has(player) === ready
    ) {
        return match;
    }

    const seats = new Set(phase.ready);
    if (ready) {
        seats.add(player);
    } else {
        seats.delete(player);
    }

    return { ...match, phase: { ...phase, ready: seats } };
}

export function lockFormation(
    match: MatchState,
    round: number,
    reason: "READY" | "TIMEOUT",
): MatchState {
    const { phase } = match;
    if (round !== match.round || phase.type !== "PREPARATION" || phase.closing) {
        return match;
    }
    if (
        !["TIMEOUT", "READY"].includes(reason) ||
        (reason === "READY" && !activePlayers(match).every((player) => phase.ready.has(player)))
    ) {
        return match;
    }

    match = resolvePending({ ...match, phase: { ...phase, closing: true } });
    match = resolvePending(
        notifyAll(
            match,
            preparationFinished,
            activePlayers(match).map((player) => ({ player })),
        ),
    );

    for (const player of activePlayers(match)) {
        match = discardOverflow(match, player);
    }

    const plan = planBattles({ ...match, players: match.players.map(withBattleEffects) });

    for (const { participants } of plan.battles) {
        for (const { player, grants } of participants) {
            const next = consumeBattleEffects(match.players[player]!, grants);
            match = replaceIn(match, ["players", player], next);
        }
    }

    return { ...match, phase: { type: "BATTLE", plan, normal: null, settling: false } };
}
