import type { Ref } from "../common/ref.js";
import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import type { Chess, ChessDefinition, ChessId } from "../chess/chess.js";
import { additionalCovenants } from "../effects.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { balanceOf, resolveLayers } from "./balance.js";
import type {
    Covenant,
    CovenantCandidate,
    CovenantDefinition,
    CovenantMembers,
    CovenantStatus,
} from "./covenant.js";

export function memberships(
    match: MatchState,
    player: Ref<PlayerState>,
    id: ChessId,
): readonly Covenant[] {
    const chess = player.get(match)?.inventory.chess.get(id);
    if (!chess) {
        return [];
    }

    const result = new Set(chess.definition.covenants);

    for (const item of chess.equipment) {
        if (item?.definition.memberships) {
            for (const covenant of item.definition.memberships(item, chess)) {
                result.add(covenant);
            }
        }
    }
    for (const covenant of additionalCovenants(match, player, id)) {
        result.add(covenant);
    }

    return [...result];
}

function candidates(match: MatchState, player: Ref<PlayerState>): CovenantCandidate[] {
    const { formation, inventory } = player.get(match)!;
    const result: CovenantCandidate[] = [];
    const board = formation.placements.map(({ entry }) => entry);

    for (const [index, entry] of [...board, ...formation.bench].entries()) {
        if (entry?.type === "OPERATOR") {
            result.push({
                chess: inventory.chess.get(entry.chess)!,
                memberships: memberships(match, player, entry.chess),
                onBoard: index < board.length,
            });
        }
    }

    return result;
}

function naturalMembers(
    match: MatchState,
    player: Ref<PlayerState>,
    definition: CovenantDefinition,
    roster: readonly CovenantCandidate[],
): CovenantMembers {
    const members: ChessId[] = [];
    const keys = new Set<ChessDefinition | string | number>();

    for (const candidate of roster) {
        if (!candidate.onBoard && definition.area === "BOARD") {
            continue;
        }

        const context = { player, covenant: definition.id, ...candidate };
        const counts = definition.counts
            ? definition.counts(match, context)
            : candidate.memberships.includes(definition.id);
        if (counts) {
            members.push(candidate.chess.id);
            keys.add(definition.countKey?.(match, context) ?? candidate.chess.definition);
        }
    }

    return { definition, members, naturalCount: keys.size };
}

function resolveTier(definition: CovenantDefinition, count: number, layers: number): number {
    let result = 0;

    for (const [index, tier] of definition.tiers.entries()) {
        if (
            count >= tier.count &&
            (tier.maxCount === null || count <= tier.maxCount) &&
            layers >= tier.layers
        ) {
            result = index + 1;
        }
    }

    return result;
}

export function resolveStatus(
    match: MatchState,
    player: Ref<PlayerState>,
    definition: CovenantDefinition,
    { members, naturalCount, count }: Pick<CovenantStatus, "members" | "naturalCount" | "count">,
): CovenantStatus {
    const state = balanceOf(player.get(match)!.covenants, definition.id);
    const layers = resolveLayers(state);

    return {
        definition,
        ...state,
        members,
        naturalCount,
        count,
        layers,
        tier: resolveTier(definition, count, layers),
    };
}

function evaluate(
    match: MatchState,
    player: Ref<PlayerState>,
    roster: readonly CovenantCandidate[],
): readonly CovenantStatus[] {
    const natural = match.definition.covenants.map((definition) =>
        naturalMembers(match, player, definition, roster),
    );
    // 人数修正不能再激活另一份人数修正。
    const sources = natural.flatMap((source) => {
        const { definition, naturalCount } = source;
        const bonuses = definition.contributions?.countBonus;
        if (!bonuses?.length) {
            return [];
        }

        const balance = balanceOf(player.get(match)!.covenants, definition.id);
        const tier = resolveTier(definition, naturalCount, resolveLayers(balance));

        return tier > 0 ? [{ source, bonuses }] : [];
    });

    return natural.map((target) => {
        const { definition, members, naturalCount } = target;
        let count = naturalCount;

        for (const { source, bonuses } of sources) {
            for (const bonus of bonuses) {
                const value = bonus(match, { player, source, target });
                assertNonnegativeSafeInteger(value, "covenant count bonus");
                count += value;
            }
        }

        return resolveStatus(match, player, definition, { members, naturalCount, count });
    });
}

export function listCovenants(
    match: MatchState,
    player: Ref<PlayerState>,
): readonly CovenantStatus[] {
    if (!player.get(match) || !match.definition.covenants.length) {
        return [];
    }

    return evaluate(match, player, candidates(match, player));
}

export function activeCovenants(
    match: MatchState,
    player: Ref<PlayerState>,
): readonly CovenantStatus[] {
    return listCovenants(match, player).filter((item) => item.tier > 0);
}

export function benefitsFrom(
    match: MatchState,
    player: Ref<PlayerState>,
    id: ChessId,
    covenant: Covenant,
): boolean {
    if (!player.get(match)) {
        return false;
    }

    const roster = candidates(match, player);
    const candidate = roster.find((item) => item.chess.id === id);
    if (!candidate) {
        return false;
    }

    const active = evaluate(match, player, roster).filter((item) => item.tier > 0);
    const target = active.find((item) => item.definition.id === covenant);

    return target !== undefined && receivesBenefit(player, candidate, target, active);
}

// 联防仍按锁阵时的棋子身份求受益者，不能再查已消费的整备授予。
export function receivesBenefit(
    player: Ref<PlayerState>,
    candidate: CovenantCandidate,
    target: CovenantStatus,
    active: readonly CovenantStatus[],
): boolean {
    if (target.tier === 0) {
        return false;
    }

    const context = { player, target, ...candidate };
    const { benefits, id } = target.definition;
    if (benefits ? benefits(context) : candidate.memberships.includes(id)) {
        return true;
    }

    return active.some((source) => source.definition.extendsBenefits?.({ ...context, source }));
}

export function gainCount(match: MatchState, player: Ref<PlayerState>, chess: Chess): number {
    let count = 1;

    for (const covenant of activeCovenants(match, player)) {
        for (const resolve of covenant.definition.contributions?.gainCount ?? []) {
            const value = resolve(match, { player, chess, covenant });
            assertNonnegativeSafeInteger(value, "gain count");
            count = Math.max(count, value);
        }
    }

    return count;
}
