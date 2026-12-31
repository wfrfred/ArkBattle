import type { FormationUnit } from "../board/board.js";
import { snapshotPlacement } from "../board/query.js";
import type { OperatorConfiguration } from "arkbattle/content/operators/resolver.js";
import type { Ref } from "../ref.js";
import { activeCovenants, memberships } from "../covenant/index.js";
import { battleGrants } from "../effects.js";
import { garrisonsOf } from "../garrison/query.js";
import { activePlayers, type MatchState } from "../match.js";
import type { Encounter } from "../phase.js";
import type { PlayerIndex, PlayerState } from "../player.js";
import { deriveSeed } from "../random.js";
import type {
    BatchId,
    BattlePlan,
    BattleResult,
    LockedPlayer,
    LockedUnit,
    NormalSettlement,
    PlannedBattle,
    PlannedEnemy,
} from "./contract.js";
import { lockCovenants, resumeCovenants } from "./covenants.js";

function lockConfiguration(input: OperatorConfiguration): OperatorConfiguration {
    const { module } = input;

    return {
        elite: input.elite,
        level: input.level,
        potential: input.potential,
        trust: input.trust,
        skillIndex: input.skillIndex,
        skillLevel: input.skillLevel,
        module: module === null ? null : { id: module.id, level: module.level },
    };
}

function lockUnit(unit: FormationUnit): LockedUnit {
    return unit.type === "OPERATOR"
        ? { type: "OPERATOR", chess: unit.chess.id }
        : { type: "SUMMON", owner: unit.owner.id, summonId: unit.definition.id };
}

function lockPlayer(match: MatchState, player: Ref<PlayerState>, region: number): LockedPlayer {
    const self = player.get(match)!;
    const { bench, placements, deploymentLimit } = self.board;
    const chess = self.board.chess
        .values()
        .map(({ ref, definition, form, equipment }) => {
            const { id } = ref;
            const operator = self.operators.get(definition.forms[form])!;

            return {
                id,
                definitionId: definition.forms[form].id,
                normalId: definition.forms.NORMAL.id,
                operatorId: operator.operatorId,
                configuration: lockConfiguration(operator.configuration),
                isGolden: form === "GOLDEN",
                tier: definition.tier,
                equipment: equipment.map((reference) => {
                    if (reference === null) {
                        return null;
                    }

                    const item = reference.get(match)!;

                    return {
                        id: reference.id,
                        definitionId: item.form.id,
                        progress: item.progress,
                    };
                }),
                covenants: memberships(match, player, id),
                garrisons: garrisonsOf(match, ref).map(({ ref, definition, state }) => ({
                    source: ref.source,
                    definitionId: definition.id,
                    state,
                })),
            };
        })
        .toArray();

    return {
        player: player.index,
        region,
        lifePoints: self.lifePoints,
        strategyId: self.strategy.definition.id,
        formation: {
            bench: bench.map((unit) => (unit === null ? null : lockUnit(unit))),
            placements: placements.map((placement) => {
                const snapshot = snapshotPlacement(self.board, placement);

                return { ...snapshot, unit: lockUnit(snapshot.unit) };
            }),
            deploymentLimit,
        },
        chess,
        covenants: lockCovenants(match, player, chess, activeCovenants(match, player)),
        grants: battleGrants(match, player),
        continuation: null,
    };
}

function lockEnemies(encounter: Encounter, player: PlayerIndex): PlannedEnemy[] {
    return (encounter.enemies.get(player) ?? []).map(({ enemy, bounty }, index) => ({
        id: `${player}:${index}`,
        player,
        enemy,
        bounty:
            bounty === null
                ? null
                : {
                      id: bounty.id,
                      player: bounty.player,
                      reward: bounty.reward,
                      condition: bounty.condition,
                  },
    }));
}

const battleSeed = { NORMAL: 1, ASSIST: 2, BOSS: 3 };

export function planBattles(match: MatchState): BattlePlan {
    if (match.phase.type !== "PREPARATION" || !match.phase.closing) {
        throw new RangeError("battle planning requires formation lock");
    }

    const { definition, round, phase } = match;
    const { boss, stageId } = definition.rounds[round - 1]!;
    const type = boss === null ? "NORMAL" : "BOSS";
    const id: BatchId = `${round}:${type}`;
    const seats = activePlayers(match);
    const size = type === "NORMAL" ? 1 : 2;
    const battles: PlannedBattle[] = [];

    for (let i = 0; i < seats.length; i += size) {
        const group = seats.slice(i, i + size);
        const participants = group.map((player, region) => lockPlayer(match, player, region));
        battles.push({
            id: `${id}:${group[0]!.index}`,
            stageId,
            seed: deriveSeed(
                match.seed,
                round,
                battleSeed[type],
                ...group.map((player) => player.index),
            ),
            participants,
            enemies: group.flatMap((player) => lockEnemies(phase.encounter, player.index)),
            localObjectives: group.flatMap((player) => {
                const ids = definition.battle.localObjectives?.(match, player) ?? [];
                if (new Set(ids).size !== ids.length) {
                    throw new RangeError("duplicate objective for player");
                }

                return ids.map((id) => ({ player: player.index, id }));
            }),
            defenseLife:
                type === "BOSS" ? participants.reduce((sum, p) => sum + p.lifePoints, 0) : null,
        });
    }

    return {
        id,
        matchId: match.matchId,
        versions: { rules: definition.versions.rules, battle: definition.versions.battle },
        round,
        type,
        battles,
        sharedObjectives: boss === null ? [] : [{ id: boss.id, battles: battles.map((b) => b.id) }],
    };
}

export function planAssist(
    match: MatchState,
    plan: BattlePlan,
    results: readonly BattleResult[],
    enemies: NormalSettlement["enemies"],
): BattlePlan | null {
    const { assistStageId } = match.definition.battle;
    if (assistStageId === null) {
        return null;
    }

    const leaks = enemies.flatMap(({ player, enemy, bounty, result }) =>
        result.type === "LEAKED" ? [{ id: result.id, player, enemy, bounty }] : [],
    );
    if (!leaks.length) {
        return null;
    }

    const participants: LockedPlayer[] = [];

    for (const [index, battle] of results.entries()) {
        const { perfect, continuation } = battle.players[0]!;
        if (!perfect) {
            continue;
        }

        const locked = plan.battles[index]!.participants[0]!;
        participants.push({
            ...locked,
            region: participants.length,
            covenants: resumeCovenants(match, locked),
            continuation,
        });

        if (participants.length === 2) {
            break;
        }
    }
    if (!participants.length) {
        return null;
    }

    const id: BatchId = `${plan.round}:ASSIST`;

    return {
        ...plan,
        id,
        type: "ASSIST",
        battles: [
            {
                id: `${id}:0`,
                stageId: assistStageId,
                seed: deriveSeed(
                    match.seed,
                    plan.round,
                    battleSeed.ASSIST,
                    ...participants.map((p) => p.player),
                ),
                participants,
                enemies: leaks,
                localObjectives: [],
                defenseLife: null,
            },
        ],
    };
}
