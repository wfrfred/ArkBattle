import { layerLimit, resolveLayerRewards } from "../covenant/balance.js";
import type { CovenantDefinition } from "../covenant/index.js";
import type {
    BatchResult,
    BattlePlan,
    BattleResult,
    CovenantResult,
    LockedCovenant,
    LockedPlayer,
    LocalObjective,
    PlannedBattle,
    PlayerResult,
} from "./contract.js";

function record(value: unknown): boolean {
    return typeof value === "object" && value !== null;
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
        byKey.set(keyOf(value), { ...value });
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

function validateBalance(
    definition: CovenantDefinition,
    locked: LockedCovenant,
    result: CovenantResult,
): CovenantResult | null {
    const { id, permanent, temporary, newMilestones, crossings } = result;
    // 战内只授层，转正和清理临时层在下一轮开始时进行。
    if (
        !count(permanent) ||
        permanent < locked.permanent ||
        permanent > layerLimit ||
        !count(temporary) ||
        temporary < locked.temporary ||
        temporary > layerLimit
    ) {
        return null;
    }
    const before = {
        permanent: locked.permanent,
        temporary: locked.temporary,
        claimedMilestones: new Set(locked.claimedMilestones),
    };
    const rewards = resolveLayerRewards(definition, before, result);
    if (!count(rewards.crossings) || (crossings !== undefined && crossings !== rewards.crossings)) {
        return null;
    }
    if (newMilestones !== undefined) {
        if (!list(newMilestones) || newMilestones.length !== rewards.newMilestones.length) {
            return null;
        }
        const reported = new Set(newMilestones);
        if (!rewards.newMilestones.every((mark) => reported.has(mark))) {
            return null;
        }
    }
    return { id, permanent, temporary, ...rewards };
}

function validatePlayer(
    type: BattlePlan["type"],
    definitions: readonly CovenantDefinition[],
    locked: LockedPlayer,
    result: PlayerResult,
): PlayerResult | null {
    if (typeof result.perfect !== "boolean" || typeof result.survived !== "boolean") {
        return null;
    }
    const writable = type === "ASSIST" ? [] : locked.covenants;
    const covenants = ordered(
        result.covenants,
        writable.map((c) => c.id),
        (c) => c.id,
    );
    if (!covenants) {
        return null;
    }
    for (const [index, balance] of covenants.entries()) {
        const definition = definitions.find((d) => d.id === balance.id);
        const valid = definition && validateBalance(definition, writable[index]!, balance);
        if (!valid) {
            return null;
        }
        covenants[index] = valid;
    }
    const snapshot = result.continuation;
    if (snapshot === undefined) {
        return { ...result, covenants };
    }
    if (type !== "NORMAL" || !record(snapshot) || snapshot.player !== result.player) {
        return null;
    }
    const operators = ordered(
        snapshot.operators,
        locked.chess.map((c) => c.id),
        (c) => c.chess,
        true,
    );
    const placements = locked.formation.placements.filter((p) => p.entry.type === "SUMMON");
    const summons = ordered(
        snapshot.summons,
        placements.map((p) => p.id),
        (s) => s.placement,
        true,
    );
    if (
        !operators?.every((c) => ratio(c.hpRatio) && ratio(c.spRatio) && ratio(c.respawnRatio)) ||
        !summons?.every((s) => ratio(s.spRatio))
    ) {
        return null;
    }
    return { ...result, covenants, continuation: { player: result.player, operators, summons } };
}

function objectiveKey({ player, id }: LocalObjective): string {
    return count(player) && typeof id === "string" ? `${player}:${id}` : "";
}

function validateBattle(
    plan: BattlePlan,
    definitions: readonly CovenantDefinition[],
    battle: PlannedBattle,
    result: BattleResult,
): BattleResult | null {
    const seats = battle.participants.map((p) => p.player);
    const reported = ordered(result.players, seats, (p) => p.player);
    const enemies = ordered(
        result.enemies,
        battle.enemies.map((e) => e.id),
        (e) => e.id,
    );
    const objectives = plan.sharedObjectives.filter((o) => o.battles.includes(battle.id));
    const localObjectives = ordered(
        result.localObjectives,
        battle.localObjectives.map(objectiveKey),
        (o) => objectiveKey(o),
    );
    const contributions = ordered(
        result.contributions,
        objectives.map((o) => o.id),
        (c) => c.id,
    );
    if (
        !reported ||
        !enemies ||
        !localObjectives?.every(
            (o) => count(o.player) && typeof o.id === "string" && typeof o.completed === "boolean",
        ) ||
        !contributions?.every((c) => Number.isFinite(c.damage) && c.damage >= 0)
    ) {
        return null;
    }
    const players: PlayerResult[] = [];
    for (const [index, player] of reported.entries()) {
        const valid = validatePlayer(plan.type, definitions, battle.participants[index]!, player);
        if (!valid) {
            return null;
        }
        players.push(valid);
    }
    for (const [i, enemy] of enemies.entries()) {
        const target = battle.enemies[i]!;
        if (
            enemy.player !== target.player ||
            (target.pendingLoss !== undefined &&
                enemy.lifeLoss > 0 &&
                enemy.lifeLoss !== target.pendingLoss) ||
            !count(enemy.lifeLoss) ||
            (enemy.defeatedBy !== null && (!seats.includes(enemy.defeatedBy) || enemy.lifeLoss > 0))
        ) {
            return null;
        }
    }
    if (battle.defenseLife === null) {
        const leaked = enemies.some((e) => e.lifeLoss > 0);
        if (
            result.defenseLife !== null ||
            result.end !== (leaked ? "DEFEAT" : "VICTORY") ||
            (plan.type === "NORMAL" && leaked && players[0]!.perfect)
        ) {
            return null;
        }
    } else if (result.defenseLife === null || !count(result.defenseLife)) {
        return null;
    }
    return { ...result, players, enemies, localObjectives, contributions };
}

export function validateBatch(
    plan: BattlePlan,
    definitions: readonly CovenantDefinition[],
    result: BatchResult,
): BatchResult | null {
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
    for (const [i, battle] of reported.entries()) {
        const valid = validateBattle(plan, definitions, plan.battles[i]!, battle);
        if (!valid) {
            return null;
        }
        battles.push(valid);
    }
    if (plan.type === "BOSS") {
        const won =
            sharedObjectives.every((o) => o.remainingLife === 0) &&
            battles.some((b) => b.defenseLife! > 0);
        if (battles.some((b) => b.end !== (won ? "VICTORY" : "DEFEAT"))) {
            return null;
        }
    }
    return { ...result, battles, sharedObjectives };
}
