import type { Chess, ChessId } from "../chess/chess.js";
import { additionalCovenants } from "../effects.js";
import type { MatchState } from "../match.js";
import type { PlayerIndex } from "../player.js";
import { balanceOf, resolveLayers } from "./balance.js";
import type {
    ActiveCovenant,
    Covenant,
    CovenantDefinition,
    CovenantMemberContext,
    CovenantStatus,
} from "./covenant.js";

export function memberships(
    match: MatchState,
    player: PlayerIndex,
    id: ChessId,
): readonly Covenant[] {
    const chess = match.players[player]?.inventory.chess.get(id);
    if (!chess) {
        return [];
    }
    const result = new Set(chess.definition.covenants);
    for (const item of chess.equipment) {
        const covenant = item?.definition.covenant;
        if (covenant !== undefined) {
            result.add(covenant);
        }
    }
    for (const covenant of additionalCovenants(match, player, id)) {
        result.add(covenant);
    }
    return [...result];
}

interface Candidate {
    readonly chess: Chess;
    readonly memberships: readonly Covenant[];
    readonly onBoard: boolean;
}

function candidates(match: MatchState, player: PlayerIndex): Candidate[] {
    const { formation, inventory } = match.players[player]!;
    const result: Candidate[] = [];
    const board = formation.placements.map(({ entry }) => entry);
    for (const [index, entry] of [...board, ...formation.bench].entries()) {
        if (entry?.type !== "OPERATOR") {
            continue;
        }
        const chess = inventory.chess.get(entry.chess);
        if (chess) {
            result.push({
                chess,
                memberships: memberships(match, player, chess.id),
                onBoard: index < board.length,
            });
        }
    }
    return result;
}

function qualifies(
    match: MatchState,
    definition: CovenantDefinition,
    context: CovenantMemberContext,
): boolean {
    return definition.counts?.(match, context) ?? context.memberships.includes(definition.id);
}

function resolveTier(definition: CovenantDefinition, count: number, layers: number): number {
    let result = 0;
    for (const [index, tier] of definition.tiers.entries()) {
        if (
            count >= tier.count &&
            (tier.maxCount === undefined || count <= tier.maxCount) &&
            layers >= (tier.layers ?? 0)
        ) {
            result = index + 1;
        }
    }
    return result;
}

function naturalStatus(
    match: MatchState,
    player: PlayerIndex,
    definition: CovenantDefinition,
    roster: readonly Candidate[],
): CovenantStatus {
    const members: ChessId[] = [];
    const keys = new Set<string | number>();
    for (const candidate of roster) {
        if (!candidate.onBoard && definition.area !== "BOARD_AND_DECK") {
            continue;
        }
        const context = { player, covenant: definition.id, ...candidate };
        if (!qualifies(match, definition, context)) {
            continue;
        }
        members.push(candidate.chess.id);
        keys.add(definition.countKey?.(match, context) ?? candidate.chess.definition.normalId);
    }
    return resolveStatus(match, player, definition, {
        members,
        naturalCount: keys.size,
        count: keys.size,
    });
}

export function resolveStatus(
    match: MatchState,
    player: PlayerIndex,
    definition: CovenantDefinition,
    { members, naturalCount, count }: Pick<ActiveCovenant, "members" | "naturalCount" | "count">,
): CovenantStatus {
    const state = balanceOf(match.players[player]!.covenants, definition.id);
    const layers = resolveLayers(state);
    const tier = resolveTier(definition, count, layers);
    return {
        definition,
        ...state,
        members,
        naturalCount,
        count,
        layers,
        tier,
        active: tier > 0,
    };
}

export function listCovenants(match: MatchState, player: PlayerIndex): readonly CovenantStatus[] {
    if (
        !match.players[player] ||
        !match.definition.covenantDefinitions?.length ||
        !match.definition.covenants.size
    ) {
        return [];
    }
    return evaluate(match, player, candidates(match, player));
}

function evaluate(
    match: MatchState,
    player: PlayerIndex,
    roster: readonly Candidate[],
): readonly CovenantStatus[] {
    const { covenants, covenantDefinitions = [] } = match.definition;
    const natural = covenantDefinitions
        .filter((definition) => covenants.has(definition.id))
        .map((definition) => naturalStatus(match, player, definition, roster));

    // 修正来源和目标都只读自然档位，避免激活顺序影响人数。
    const sources = natural.filter(
        (item) => item.active && item.definition.contributions?.countBonus?.length,
    );
    if (!sources.length) {
        return natural;
    }
    return natural.map((target) => {
        let count = target.naturalCount;
        for (const source of sources) {
            for (const bonus of source.definition.contributions?.countBonus ?? []) {
                count += bonus(match, { player, source, target });
            }
        }
        const tier = resolveTier(target.definition, count, target.layers);
        return { ...target, count, tier, active: tier > 0 };
    });
}

export function activeCovenants(match: MatchState, player: PlayerIndex): readonly ActiveCovenant[] {
    return listCovenants(match, player).filter((item) => item.active);
}

export function benefitsFrom(
    match: MatchState,
    player: PlayerIndex,
    id: ChessId,
    covenant: Covenant,
): boolean {
    if (!match.players[player]) {
        return false;
    }
    const roster = candidates(match, player);
    const candidate = roster.find((item) => item.chess.id === id);
    if (!candidate) {
        return false;
    }
    const active = evaluate(match, player, roster).filter((item) => item.active);
    const target = active.find((item) => item.definition.id === covenant);
    return target !== undefined && receivesBenefit(match, player, candidate, target, active);
}

export function receivesBenefit(
    match: MatchState,
    player: PlayerIndex,
    candidate: Candidate,
    target: ActiveCovenant,
    active: readonly ActiveCovenant[],
): boolean {
    const context = { player, covenant: target.definition.id, target, ...candidate };
    if (
        target.definition.benefits?.(match, context) ??
        qualifies(match, target.definition, context)
    ) {
        return true;
    }
    return active.some((source) =>
        source.definition.contributions?.benefit?.some((benefit) =>
            benefit(match, { ...context, source }),
        ),
    );
}
