import { layerLimit } from "../covenant/balance.js";
import type {
    BatchResult,
    BattlePlan,
    BattleResult,
    LocalObjective,
    LockedPlayer,
    NormalSettlement,
    PlannedBattle,
    PlayerResult,
    ResolvedEnemy,
} from "./contract.js";

function record(value: unknown): boolean {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function list(value: unknown): boolean {
    return Array.isArray(value);
}

function ordered<T, K>(
    values: readonly T[],
    keys: readonly K[],
    keyOf: (value: T) => K,
    partial = false,
): T[] | null {
    if (!list(values) || (!partial && values.length !== keys.length)) {
        return null;
    }

    const byKey = new Map<K, T>();

    for (const value of values) {
        if (!record(value)) {
            return null;
        }

        byKey.set(keyOf(value), value);
    }

    const result = keys.flatMap((key) => (byKey.has(key) ? [byKey.get(key)!] : []));

    return result.length === values.length ? result : null;
}

function count(value: number): boolean {
    return Number.isSafeInteger(value) && value >= 0;
}

function ratio(value: number): boolean {
    return Number.isFinite(value) && value >= 0 && value <= 1;
}

function validatePlayer(
    type: BattlePlan["type"],
    locked: LockedPlayer,
    result: PlayerResult,
): PlayerResult | null {
    const { player, perfect, survived, survivingOperators, continuation } = result;
    if (
        typeof perfect !== "boolean" ||
        typeof survived !== "boolean" ||
        !count(survivingOperators)
    ) {
        return null;
    }

    const writable = type === "ASSIST" ? [] : locked.covenants;
    const balances = ordered(
        result.covenants,
        writable.map((c) => c.id),
        (c) => c.id,
    );
    if (!balances) {
        return null;
    }
    // 战内只授层，转正和清理临时层在下一轮开始时进行。
    for (const [index, { permanent, temporary }] of balances.entries()) {
        const before = writable[index]!;
        if (
            !count(permanent) ||
            permanent < before.permanent ||
            permanent > layerLimit ||
            !count(temporary) ||
            temporary < before.temporary ||
            temporary > layerLimit
        ) {
            return null;
        }
    }

    const facts = {
        player,
        perfect,
        survived,
        survivingOperators,
        covenants: balances.map(({ id, permanent, temporary }) => ({ id, permanent, temporary })),
    };
    if (continuation === null) {
        return { ...facts, continuation };
    }
    if (type !== "NORMAL" || !record(continuation)) {
        return null;
    }

    const operators = ordered(
        continuation.operators,
        locked.chess.map((c) => c.id),
        (c) => c.chess,
        true,
    );
    const summons = ordered(
        continuation.summons,
        locked.formation.placements.filter((p) => p.entry.type === "SUMMON").map((p) => p.id),
        (s) => s.placement,
        true,
    );
    if (
        !operators?.every((c) => ratio(c.hpRatio) && ratio(c.spRatio) && ratio(c.respawnRatio)) ||
        !summons?.every((s) => ratio(s.spRatio))
    ) {
        return null;
    }

    return {
        ...facts,
        continuation: {
            operators: operators.map(({ chess, hpRatio, spRatio, respawnRatio }) => ({
                chess,
                hpRatio,
                spRatio,
                respawnRatio,
            })),
            summons: summons.map(({ placement, spRatio }) => ({ placement, spRatio })),
        },
    };
}

function validateEnemies(
    battle: PlannedBattle,
    results: readonly ResolvedEnemy[],
): ResolvedEnemy[] | null {
    const reported = ordered(
        results,
        battle.enemies.map((e) => e.id),
        (e) => e.id,
    );
    if (!reported) {
        return null;
    }

    const enemies: ResolvedEnemy[] = [];

    for (const enemy of reported) {
        const { id, type } = enemy;

        switch (type) {
            case "DEFEATED": {
                const { defeatedBy } = enemy;
                if (
                    "lifeLoss" in enemy ||
                    (defeatedBy !== null &&
                        !battle.participants.some((p) => p.player === defeatedBy))
                ) {
                    return null;
                }

                enemies.push({ id, type, defeatedBy });
                break;
            }

            case "LEAKED": {
                if ("defeatedBy" in enemy) {
                    return null;
                }
                if (enemy.lifeLoss !== null && !count(enemy.lifeLoss)) {
                    return null;
                }

                enemies.push({ id, type, lifeLoss: enemy.lifeLoss });

                break;
            }

            default:
                return null;
        }
    }

    return enemies;
}

function objectiveKey({ player, id }: LocalObjective): string {
    return count(player) && typeof id === "string" ? `${player}:${id}` : "";
}

function validateBattle(
    plan: BattlePlan,
    battle: PlannedBattle,
    result: BattleResult,
): BattleResult | null {
    const { defenseLife } = result;
    if (
        battle.defenseLife === null
            ? defenseLife !== null
            : defenseLife === null || !count(defenseLife)
    ) {
        return null;
    }

    const reported = ordered(
        result.players,
        battle.participants.map((p) => p.player),
        (p) => p.player,
    );
    const enemies = validateEnemies(battle, result.enemies);
    const localObjectives = ordered(
        result.localObjectives,
        battle.localObjectives.map(objectiveKey),
        objectiveKey,
    );
    const contributions = ordered(
        result.contributions,
        plan.sharedObjectives.filter((o) => o.battles.includes(battle.id)).map((o) => o.id),
        (c) => c.id,
    );
    if (
        !reported ||
        !enemies ||
        !localObjectives?.every((o) => typeof o.completed === "boolean") ||
        !contributions?.every((c) => Number.isFinite(c.damage) && c.damage >= 0)
    ) {
        return null;
    }

    const players: PlayerResult[] = [];

    for (const [index, player] of reported.entries()) {
        const valid = validatePlayer(plan.type, battle.participants[index]!, player);
        if (!valid) {
            return null;
        }

        players.push(valid);
    }
    if (plan.type === "NORMAL" && players[0]!.perfect && enemies.some((e) => e.type === "LEAKED")) {
        return null;
    }

    return {
        id: battle.id,
        players,
        enemies,
        localObjectives: localObjectives.map(({ player, id, completed }) => ({
            player,
            id,
            completed,
        })),
        contributions: contributions.map(({ id, damage }) => ({ id, damage })),
        defenseLife,
    };
}

interface ValidatedBatch {
    readonly result: BatchResult;
    readonly initialEnemies: NormalSettlement["enemies"];
}

export function validateBatch(plan: BattlePlan, result: BatchResult): ValidatedBatch | null {
    if (
        !record(result) ||
        !record(result.versions) ||
        result.matchId !== plan.matchId ||
        result.batchId !== plan.id ||
        result.versions.rules !== plan.versions.rules ||
        result.versions.battle !== plan.versions.battle
    ) {
        return null;
    }

    const reported = ordered(
        result.battles,
        plan.battles.map((b) => b.id),
        (b) => b.id,
    );
    const sharedObjectives = ordered(
        result.sharedObjectives,
        plan.sharedObjectives.map((o) => o.id),
        (o) => o.id,
    );
    if (
        !reported ||
        !sharedObjectives?.every((o) => Number.isFinite(o.remainingLife) && o.remainingLife >= 0)
    ) {
        return null;
    }

    const battles: BattleResult[] = [];
    const initialEnemies: NormalSettlement["enemies"][number][] = [];

    for (const [i, battle] of reported.entries()) {
        const planned = plan.battles[i]!;
        const valid = validateBattle(plan, planned, battle);
        if (!valid) {
            return null;
        }
        for (const [index, outcome] of valid.enemies.entries()) {
            if (plan.type === "ASSIST") {
                if (outcome.type === "LEAKED" && outcome.lifeLoss !== null) {
                    return null;
                }

                continue;
            }
            if (outcome.type === "LEAKED" && outcome.lifeLoss === null) {
                return null;
            }

            const { player, enemy, bounty } = planned.enemies[index]!;
            initialEnemies.push({ player, enemy, bounty, result: outcome });
        }

        battles.push(valid);
    }

    return {
        initialEnemies,
        result: {
            matchId: plan.matchId,
            batchId: plan.id,
            versions: plan.versions,
            battles,
            sharedObjectives: sharedObjectives.map(({ id, remainingLife }) => ({
                id,
                remainingLife,
            })),
        },
    };
}
