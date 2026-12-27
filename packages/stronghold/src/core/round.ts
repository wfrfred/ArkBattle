import { replaceIn } from "arkbattle/core/common/object.js";
import { planBattles } from "./battle/plan.js";
import { discardOverflow, refill } from "./chess/pending.js";
import { resolvePending } from "./decision/operations.js";
import { resetRoundUses } from "./command.js";
import { clearTemporaryLayers } from "./covenant/index.js";
import { currentDecision, startSelection } from "./decision/decision.js";
import { settleIncome } from "./economy.js";
import { consumeBattleEffects, expireRoundEffects, withBattleEffects } from "./effects.js";
import { createEncounter } from "./encounter.js";
import { reconcileFormation } from "./formation/summons.js";
import {
    activePlayer,
    activePlayers,
    replacePlayer,
    type MatchState,
    type RoundDefinition,
} from "./match.js";
import type { MatchPhase } from "./phase.js";
import { emptyStatistics, type PlayerIndex, type PlayerState } from "./player.js";
import { notifyPreparation } from "./rules/round.js";
import { assertCompletable } from "./decision/eligibility.js";
import { replenish } from "./shop/refresh.js";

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
    return {
        ...expireRoundEffects(self, round),
        roundStats: emptyStatistics(),
        strategy: { ...self.strategy, command: resetRoundUses(self.strategy.command) },
    };
}

export function enterPreparation(match: MatchState): MatchState {
    const active = activePlayers(match);
    if (match.round > 1) {
        const players = match.players.slice();

        for (const player of active) {
            players[player] = resetRound(match.players[player]!, match.round);
        }

        match = replaceIn(match, ["players"], players);

        for (const player of active) {
            match = clearTemporaryLayers(match, player);
        }
    }

    match = settleIncome(match);

    for (const player of active) {
        match = replenish(match, player);
    }

    match = notifyPreparation(match, "preparationStarted");

    for (const player of active) {
        match = refill(reconcileFormation(match, player), player);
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
        activePlayers(match).some((index) => currentDecision(match, index))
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

export function setReady(match: MatchState, player: PlayerIndex, ready: boolean): MatchState {
    const { phase } = match;
    const self = activePlayer(match, player);
    if (
        phase.type !== "PREPARATION" ||
        phase.closing ||
        typeof ready !== "boolean" ||
        !self ||
        phase.ready.has(player) === ready ||
        (ready && self.choices.length > 0)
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
        (reason === "READY" && !activePlayers(match).every((index) => phase.ready.has(index)))
    ) {
        return match;
    }

    match = resolvePending({ ...match, phase: { ...phase, closing: true } });
    match = resolvePending(notifyPreparation(match, "preparationFinished"));

    for (const index of activePlayers(match)) {
        match = discardOverflow(match, index);
    }

    const plan = planBattles({ ...match, players: match.players.map(withBattleEffects) });

    for (const { participants } of plan.battles) {
        for (const { player, grants } of participants) {
            const next = consumeBattleEffects(match.players[player]!, grants);
            match = replacePlayer(match, player, next);
        }
    }

    return { ...match, phase: { type: "BATTLE", plan, normal: null, settling: false } };
}
