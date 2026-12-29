import { replaceIn } from "arkbattle/core/common/object.js";
import { restoreCovenant } from "../covenant/index.js";
import { scheduleIncome } from "../economy.js";
import { allEquipment } from "../equipment/inventory.js";
import { activePlayers, type MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import type { MatchOutcome } from "../phase.js";
import { releaseEquipment, releaseOperators } from "../pool/operations.js";
import { advanceRound } from "../round/operations.js";
import { notifyAll } from "../hook.js";
import { battleSettled } from "../round/hook.js";
import type {
    BatchResult,
    BattlePlan,
    BattleSettledContext,
    NormalSettlement,
    PlayerPerformance,
    SettledEnemy,
} from "./contract.js";
import { resolveCovenantResults } from "./covenants.js";
import { planAssist } from "./plan.js";
import { validateBatch } from "./validate.js";

function settlePlayers(
    match: MatchState,
    plan: BattlePlan,
    result: BatchResult,
): NormalSettlement["players"] {
    return result.battles.flatMap((battle, i) =>
        battle.players.map((facts, j) => ({
            player: facts.player,
            ...performance(facts),
            localObjectives: battle.localObjectives.filter((o) => o.player === facts.player),
            covenants: resolveCovenantResults(
                match,
                plan.battles[i]!.participants[j]!,
                facts.covenants,
            ),
        })),
    );
}

function writeBalances(match: MatchState, settlement: NormalSettlement): MatchState {
    for (const { player: index, covenants } of settlement.players) {
        const player = match.players[index]!.ref;

        for (const { id, permanent, temporary, newMilestones } of covenants) {
            match = restoreCovenant(match, player, id, {
                permanent,
                temporary,
                claimedMilestones: new Set(newMilestones),
            });
        }
    }

    return match;
}

function performance({
    survived,
    perfect,
    survivingOperators,
}: PlayerPerformance): PlayerPerformance {
    return { survived, perfect, survivingOperators };
}

function roundResults(
    match: MatchState,
    settlement: NormalSettlement,
    type: BattlePlan["type"],
    batch: BatchResult,
): BattleSettledContext[] {
    const assist = type === "ASSIST" ? batch.battles[0] : null;
    const rescues = new Map(assist?.enemies.map(({ id, ...outcome }) => [id, outcome]));
    const enemies: SettledEnemy[] = settlement.enemies.map(({ result, ...spawn }) => {
        const { id, ...initial } = result;

        return { ...spawn, id, initial, assist: rescues.get(id) ?? null };
    });

    return settlement.players.map((facts) => {
        const { player } = facts;
        const helper = assist?.players.find((p) => p.player === player);
        const loss = enemies.reduce(
            (total, { player: owner, initial, assist }) =>
                owner === player && initial.type === "LEAKED" && assist?.type !== "DEFEATED"
                    ? total + initial.lifeLoss
                    : total,
            0,
        );
        const bounties = enemies.flatMap(({ bounty, initial, assist }) => {
            if (!bounty) {
                return [];
            }

            const result = assist ?? initial;
            const awarded =
                bounty.condition === "PERFECT"
                    ? bounty.player === player && facts.perfect
                    : result.type === "DEFEATED" && result.defeatedBy === player;

            return awarded ? [bounty] : [];
        });

        return {
            ...facts,
            player: match.players[player]!.ref,
            assist: helper ? performance(helper) : null,
            lifeLoss: type === "BOSS" ? 0 : Math.min(10, loss),
            enemies,
            bounties,
            sharedObjectives: batch.sharedObjectives,
        };
    });
}

function settleRound(match: MatchState, contexts: readonly BattleSettledContext[]): MatchState {
    for (const { player, lifeLoss, bounties } of contexts) {
        if (lifeLoss > 0) {
            const lifePoints = Math.max(0, player.get(match)!.lifePoints - lifeLoss);
            match = replaceIn(match, ["players", player.index, "lifePoints"], lifePoints);
        }
        for (const bounty of bounties) {
            match = scheduleIncome(match, player, { source: bounty.id, amount: bounty.reward });
        }
    }

    match = notifyAll(match, battleSettled, contexts);

    for (const player of activePlayers(match)) {
        const { lifePoints, inventory } = player.get(match)!;
        if (lifePoints === 0) {
            match = releaseOperators(match, player, inventory.chess.values());
            match = releaseEquipment(match, allEquipment(inventory));
            match = replaceIn(match, ["players", player.index], {
                ...player.get(match)!,
                eliminatedRound: match.round,
                choices: [],
            });
        }
    }

    return match;
}

function finish(match: MatchState, reason: MatchOutcome["reason"], cleared: boolean): MatchState {
    const ranking = match.players
        .map((_, i) => i as PlayerIndex)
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

    const players = match.players.map((self) =>
        self.choices.length ? { ...self, choices: [] } : self,
    );

    return {
        ...match,
        players,
        phase: { type: "FINISHED", outcome: { reason, cleared, ranking } },
    };
}

export function settleBatch(match: MatchState, input: BatchResult): MatchState {
    const { phase } = match;
    if (phase.type !== "BATTLE" || phase.settling) {
        return match;
    }

    const { plan } = phase;
    const validated = validateBatch(plan, input);
    if (!validated) {
        return match;
    }

    const { result, initialEnemies } = validated;
    let settlement = phase.normal;
    if (settlement === null) {
        settlement = { players: settlePlayers(match, plan, result), enemies: initialEnemies };
        match = writeBalances(match, settlement);

        if (plan.type === "NORMAL") {
            const assist = planAssist(match, plan, result.battles, initialEnemies);
            if (assist) {
                return { ...match, phase: { ...phase, plan: assist, normal: settlement } };
            }
        }
    }

    const contexts = roundResults(match, settlement, plan.type, result);
    match = settleRound({ ...match, phase: { ...phase, normal: null, settling: true } }, contexts);
    const next = match.definition.rounds[match.round];
    const alive = activePlayers(match).length > 0;
    if (plan.type === "BOSS") {
        const won =
            result.sharedObjectives.every((o) => o.remainingLife === 0) &&
            result.battles.some((b) => b.defenseLife! > 0);
        if (
            alive &&
            won &&
            next?.boss?.type === "HIDDEN" &&
            next.boss.unlock(match, plan, result)
        ) {
            return advanceRound(match);
        }

        const cleared = won || match.definition.rounds[match.round - 1]!.boss?.type === "HIDDEN";

        return finish(match, won ? "BOSS_DEFEATED" : "BOSS_FAILED", cleared);
    }
    if (!alive || !next) {
        return finish(match, alive ? "COMPLETED" : "ELIMINATED", alive);
    }

    return advanceRound(match);
}
