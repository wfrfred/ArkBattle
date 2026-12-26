import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { planBattles } from "./battle/plan.js";
import { discardOverflow, refill } from "./chess/pending.js";
import { resolvePending } from "./choice.js";
import { resetRoundUses } from "./command.js";
import { clearTemporaryLayers } from "./covenant/index.js";
import { choiceOptions, currentDecision, type SharedSelection } from "./decision.js";
import { resolveIncome } from "./economy.js";
import { reconcileFormation } from "./formation/summons.js";
import { activePlayers, updatePlayer, type MatchState, type RoundDefinition } from "./match.js";
import type { Encounter, MatchPhase } from "./phase.js";
import { emptyStatistics, type PlayerIndex, type PlayerState } from "./player.js";
import { notifyPreparation } from "./rules/round.js";
import { assertCompletable } from "./selection.js";
import { replenish } from "./shop/refresh.js";

export function preparationPhase(
    round: RoundDefinition,
    players: readonly PlayerState[],
    encounter: Encounter,
    selection: SharedSelection | null,
): MatchPhase {
    if (!round.specialPreparation) {
        if (selection) {
            throw new RangeError("shared selection outside special preparation");
        }
        return { type: "PREPARATION", encounter, closing: false, ready: new Set() };
    }
    if (selection) {
        const { queue, currentIndex } = selection;
        if (
            !Number.isSafeInteger(currentIndex) ||
            currentIndex < 0 ||
            currentIndex >= queue.length ||
            queue.some((index) => !Number.isSafeInteger(index) || !players[index])
        ) {
            throw new RangeError("invalid shared selection queue");
        }
        const eligible = queue
            .slice(currentIndex)
            .filter((index) => players[index]!.eliminatedRound === null);
        if (eligible.length) {
            selection = {
                id: selection.id,
                options: choiceOptions(selection.options, eligible.length),
                queue: [...queue.slice(0, currentIndex), ...eligible],
                currentIndex,
                waitForPersonalChoice: selection.waitForPersonalChoice ?? false,
            };
        } else {
            selection = null;
        }
    }
    return { type: "SPECIAL_PREPARATION", encounter, selection };
}

export function enterPreparation(match: MatchState): MatchState {
    const players = activePlayers(match);
    for (const player of players) {
        if (match.round > 1) {
            match = clearTemporaryLayers(match, player);
        }
    }
    const incomes = players.map((player) => ({ player, funds: resolveIncome(match, player) }));
    for (const { player, funds } of incomes) {
        assertNonnegativeSafeInteger(funds, "round income");
        match = updatePlayer(match, player, (self) => ({
            ...self,
            funds,
            nextRoundIncome: [],
            roundStats: emptyStatistics(),
            effects: self.effects.filter(
                (effect) => effect.lifetime !== "ROUND" || effect.round === match.round,
            ),
            strategy: { ...self.strategy, command: resetRoundUses(self.strategy.command) },
        }));
    }
    for (const player of players) {
        match = replenish(match, player);
    }
    match = notifyPreparation(match, "preparationStarted");
    for (const player of players) {
        match = refill(reconcileFormation(match, player), player);
    }
    assertCompletable(match);
    return match;
}

export function advanceRound(match: MatchState): MatchState {
    const round = match.definition.rounds[match.round]!;
    const phase = preparationPhase(
        round,
        match.players,
        round.encounter ?? { enemies: new Map() },
        round.selection ?? null,
    );
    return enterPreparation({ ...match, round: match.round + 1, phase });
}

export function finishSpecialPreparation(
    match: MatchState,
    round: number,
    reason: "COMPLETE" | "TIMEOUT",
): MatchState {
    if (match.round !== round || match.phase.type !== "SPECIAL_PREPARATION") {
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
    const self = match.players[player];
    if (
        phase.type !== "PREPARATION" ||
        phase.closing ||
        typeof ready !== "boolean" ||
        self?.eliminatedRound !== null ||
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
    if (reason !== "TIMEOUT" && !activePlayers(match).every((index) => phase.ready.has(index))) {
        return match;
    }
    match = resolvePending({ ...match, phase: { ...phase, closing: true } });
    match = resolvePending(notifyPreparation(match, "preparationFinished"));
    for (const index of activePlayers(match)) {
        match = discardOverflow(match, index);
    }
    const plan = planBattles(match);
    for (const { participants } of plan.battles) {
        for (const { player, grants } of participants) {
            if (!grants.length) {
                continue;
            }
            const used = new Set(grants.map((grant) => grant.id));
            match = updatePlayer(match, player, (self) => ({
                ...self,
                effects: self.effects.filter(
                    (effect) => effect.lifetime !== "NEXT_BATTLE" || !used.has(effect.id),
                ),
            }));
        }
    }
    return { ...match, phase: { type: "BATTLE", plan } };
}
