import { activeCovenants, benefitsFrom, memberships } from "../covenant/index.js";
import { battleGrants } from "../effects.js";
import { garrisonProgress, garrisonsOf } from "../garrison.js";
import { activePlayers, type MatchState } from "../match.js";
import type { Encounter } from "../phase.js";
import type { PlayerIndex } from "../player.js";
import { deriveSeed } from "../random.js";
import type {
    BatchId,
    BattlePlan,
    BattleResult,
    LockedPlayer,
    PlannedBattle,
    PlannedEnemy,
} from "./contract.js";

function lockPlayer(match: MatchState, player: PlayerIndex, region: number): LockedPlayer {
    const self = match.players[player]!;
    const { bench, placements, deploymentLimit } = self.formation;
    const grants = battleGrants(match, player);
    const granted = new Set(grants.map((grant) => grant.id));
    const roster = [...self.inventory.chess.values()].filter(
        (c) => !self.inventory.pending.includes(c.id),
    );
    return {
        player,
        region,
        lifePoints: self.lifePoints,
        strategyId: self.strategy.definition.id,
        formation: { bench, placements, deploymentLimit },
        chess: roster.map(({ id, definition, equipment }) => ({
            id,
            definitionId: definition.id,
            normalId: definition.normalId,
            operatorId: definition.operatorId,
            configuration: definition.configuration,
            isGolden: definition.isGolden,
            tier: definition.tier,
            equipment: equipment.map((item) =>
                item === null
                    ? null
                    : {
                          id: item.id,
                          definitionId: item.definition.id,
                          progress: item.progress ?? 0,
                      },
            ),
            covenants: memberships(match, player, id),
            garrisons: garrisonsOf(match, player, id)
                .filter(({ source }) => "slot" in source || granted.has(source.effect))
                .map(({ source, definition }) => ({
                    source,
                    definitionId: definition.id,
                    progress: garrisonProgress(match, { player, source }),
                })),
        })),
        covenants: activeCovenants(match, player).map((item) => ({
            id: item.definition.id,
            permanent: item.permanent,
            temporary: item.temporary,
            claimedMilestones: [...item.claimedMilestones],
            milestones: item.definition.milestones ?? [],
            members: item.members,
            beneficiaries: roster
                .filter((c) => benefitsFrom(match, player, c.id, item.definition.id))
                .map((c) => c.id),
            count: item.count,
            tier: item.tier,
        })),
        grants,
    };
}

function lockEnemies(encounter: Encounter, player: PlayerIndex): PlannedEnemy[] {
    const enemies: PlannedEnemy[] = (encounter.enemies.get(player) ?? []).map((enemy, index) => ({
        id: `${player}:${index}`,
        player,
        enemy,
        bounty: null,
    }));
    const seen = new Set<string>();
    for (const bounty of encounter.bounties ?? []) {
        if (bounty.player !== player) {
            continue;
        }
        if (seen.has(bounty.id)) {
            throw new RangeError("duplicate bounty for player");
        }
        seen.add(bounty.id);
        const index = enemies.findIndex(
            (target) => target.enemy === bounty.enemy && !target.bounty,
        );
        if (index < 0) {
            enemies.push({
                id: `${player}:${enemies.length}`,
                player,
                enemy: bounty.enemy,
                bounty,
            });
        } else {
            enemies[index] = { ...enemies[index]!, bounty };
        }
    }
    return enemies;
}

const battleSeed = { NORMAL: 1, ASSIST: 2, BOSS: 3 };

export function planBattles(match: MatchState): BattlePlan {
    if (match.phase.type !== "PREPARATION") {
        throw new RangeError("battle planning requires preparation");
    }
    const { definition, round, phase } = match;
    const { bossId, stageId, hidden } = definition.rounds[round - 1]!;
    const type = bossId === null ? "NORMAL" : "BOSS";
    const id: BatchId = `${round}:${type}`;
    const seats = activePlayers(match);
    const size = type === "NORMAL" ? 1 : 2;
    const battles: PlannedBattle[] = [];
    for (let i = 0; i < seats.length; i += size) {
        const group = seats.slice(i, i + size);
        const participants = group.map((player, region) => lockPlayer(match, player, region));
        battles.push({
            id: `${id}:${group[0]!}`,
            stageId: stageId ?? definition.stageId,
            seed: deriveSeed(match.seed, round, battleSeed[type], ...group),
            participants,
            enemies: group.flatMap((player) => lockEnemies(phase.encounter, player)),
            localObjectives: group.flatMap((player) => {
                const ids = definition.battle?.localObjectives?.(match, player) ?? [];
                if (new Set(ids).size !== ids.length) {
                    throw new RangeError("duplicate objective for player");
                }
                return ids.map((id) => ({ player, id }));
            }),
            continuation: null,
            defenseLife:
                type === "BOSS" ? participants.reduce((sum, p) => sum + p.lifePoints, 0) : null,
        });
    }
    return {
        id,
        matchId: definition.matchId,
        versions: definition.versions,
        round,
        type,
        battles,
        sharedObjectives:
            bossId === null ? [] : [{ id: bossId, battles: battles.map((b) => b.id) }],
        encounter: battles.flatMap((battle) => battle.enemies),
        settlement: { cleared: hidden === true, normal: [] },
    };
}

export function planAssist(
    match: MatchState,
    plan: BattlePlan,
    normal: readonly BattleResult[],
): BattlePlan | null {
    const rules = match.definition.battle;
    if (rules?.assist === false) {
        return null;
    }
    const helpers = normal.filter((battle) => battle.end === "VICTORY").slice(0, 2);
    const targets = new Map(plan.encounter.map((enemy) => [enemy.id, enemy]));
    const leaks = normal.flatMap((battle) =>
        battle.enemies.flatMap(({ id, lifeLoss }) =>
            lifeLoss > 0 ? [{ ...targets.get(id)!, pendingLoss: lifeLoss }] : [],
        ),
    );
    if (!helpers.length || !leaks.length) {
        return null;
    }
    const participants = helpers.map((battle, region) => {
        const locked = plan.battles.find((b) => b.id === battle.id)!.participants[0]!;
        const result = battle.players[0]!;
        return {
            ...locked,
            region,
            covenants: locked.covenants.map((c, index) => {
                const balance = result.covenants[index]!;
                return {
                    ...c,
                    permanent: balance.permanent,
                    temporary: balance.temporary,
                    claimedMilestones: [...c.claimedMilestones, ...(balance.newMilestones ?? [])],
                };
            }),
        };
    });
    const id: BatchId = `${plan.round}:ASSIST`;
    return {
        ...plan,
        id,
        type: "ASSIST",
        battles: [
            {
                id: `${id}:0`,
                stageId: rules?.assistStageId ?? plan.battles[0]!.stageId,
                seed: deriveSeed(
                    match.seed,
                    plan.round,
                    battleSeed.ASSIST,
                    ...participants.map((p) => p.player),
                ),
                participants,
                enemies: leaks,
                localObjectives: [],
                continuation: helpers.flatMap((battle) => battle.players[0]!.continuation ?? []),
                defenseLife: null,
            },
        ],
        settlement: { ...plan.settlement, normal },
    };
}
