import { restoreCovenant } from "../covenant/index.js";
import { scheduleIncome } from "../economy.js";
import { activePlayers, updatePlayer, type MatchState } from "../match.js";
import type { MatchOutcome } from "../phase.js";
import { advanceRound } from "../round.js";
import { notifyBattleSettled } from "../rules/round.js";
import type { BatchResult, BattlePlan, BattleSettledContext } from "./contract.js";
import { planAssist } from "./plan.js";
import { validateBatch } from "./validate.js";

function writeBalances(match: MatchState, result: BatchResult): MatchState {
    for (const battle of result.battles) {
        for (const { player, covenants } of battle.players) {
            for (const { id, permanent, temporary, newMilestones } of covenants) {
                match = restoreCovenant(match, player, id, {
                    permanent,
                    temporary,
                    claimedMilestones: new Set(newMilestones),
                });
            }
        }
    }
    return match;
}

function roundResults(plan: BattlePlan, result: BatchResult): BattleSettledContext[] {
    const assisting = plan.type === "ASSIST";
    const initial = assisting ? plan.settlement.normal : result.battles;
    const players = initial.flatMap((b) => b.players);
    const localObjectives = initial.flatMap((b) => b.localObjectives);
    const assist = assisting ? result.battles[0] : undefined;
    const replacements = new Map(assist?.enemies.map((e) => [e.id, e]));
    const enemies = initial.flatMap((battle) =>
        battle.enemies.map((e) => replacements.get(e.id) ?? e),
    );
    const resolved = new Map(enemies.map((e) => [e.id, e]));

    return players.map(({ player, survived, perfect, covenants }) => {
        const leaked = enemies.filter((e) => e.player === player && e.lifeLoss > 0);
        const bounties = plan.encounter.flatMap(({ id, bounty }) => {
            if (!bounty) {
                return [];
            }
            const awarded =
                bounty.condition === "PERFECT"
                    ? bounty.player === player && perfect
                    : resolved.get(id)!.defeatedBy === player;
            return awarded ? [bounty] : [];
        });
        return {
            player,
            survived,
            perfect,
            covenants,
            assist: assist?.players.find((p) => p.player === player) ?? null,
            lifeLoss:
                plan.type === "BOSS"
                    ? 0
                    : Math.min(
                          10,
                          leaked.reduce((sum, e) => sum + e.lifeLoss, 0),
                      ),
            defeated: enemies.filter((e) => e.defeatedBy === player),
            leaked,
            bounties,
            localObjectives: localObjectives.filter((o) => o.player === player),
            sharedObjectives: result.sharedObjectives,
        };
    });
}

function settleRound(match: MatchState, contexts: readonly BattleSettledContext[]): MatchState {
    for (const { player, lifeLoss, bounties } of contexts) {
        if (lifeLoss > 0) {
            match = updatePlayer(match, player, (self) => ({
                ...self,
                lifePoints: Math.max(0, self.lifePoints - lifeLoss),
            }));
        }
        for (const bounty of bounties) {
            match = scheduleIncome(match, player, { source: bounty.id, amount: bounty.reward });
        }
    }
    match = notifyBattleSettled(match, contexts);
    for (const player of activePlayers(match)) {
        if (match.players[player]!.lifePoints === 0) {
            match = updatePlayer(match, player, (self) => ({
                ...self,
                eliminatedRound: match.round,
            }));
        }
    }
    return match;
}

function finish(match: MatchState, reason: MatchOutcome["reason"], cleared: boolean): MatchState {
    const ranking = match.players
        .map((_, i) => i)
        .sort((a, b) => {
            const left = match.players[a]!;
            const right = match.players[b]!;
            return (
                (right.eliminatedRound ?? match.round + 1) -
                    (left.eliminatedRound ?? match.round + 1) ||
                right.lifePoints - left.lifePoints ||
                a - b
            );
        });
    return { ...match, phase: { type: "FINISHED", outcome: { reason, cleared, ranking } } };
}

export function settleBatch(match: MatchState, input: BatchResult): MatchState {
    if (match.phase.type !== "BATTLE" || match.phase.plan.round !== match.round) {
        return match;
    }
    const { plan } = match.phase;
    const result = validateBatch(plan, match.definition.covenantDefinitions ?? [], input);
    if (!result) {
        return match;
    }
    match = writeBalances(match, result);
    if (plan.type === "NORMAL") {
        const assist = planAssist(match, plan, result.battles);
        if (assist) {
            return { ...match, phase: { type: "BATTLE", plan: assist } };
        }
    }
    match = settleRound(match, roundResults(plan, result));
    const next = match.definition.rounds[match.round];
    const alive = activePlayers(match).length > 0;
    if (plan.type === "BOSS") {
        const won = result.battles[0]!.end === "VICTORY";
        if (
            alive &&
            won &&
            next?.hidden &&
            (match.definition.battle?.unlockHidden?.(match, plan, result) ?? true)
        ) {
            return advanceRound(match);
        }
        return finish(match, won ? "BOSS_DEFEATED" : "BOSS_FAILED", plan.settlement.cleared || won);
    }
    if (!alive || !next || next.hidden) {
        return finish(match, alive ? "COMPLETED" : "ELIMINATED", alive && !next);
    }
    return advanceRound(match);
}
