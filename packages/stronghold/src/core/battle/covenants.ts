import { findChess } from "../board/query.js";
import type { Ref } from "../ref.js";
import { resolveLayerRewards } from "../covenant/balance.js";
import type { CovenantStatus } from "../covenant/index.js";
import { receivesBenefit, resolveStatus } from "../covenant/membership.js";
import type { MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import type {
    CovenantBalance,
    CovenantResult,
    LockedChess,
    LockedCovenant,
    LockedPlayer,
} from "./contract.js";

export function lockCovenants(
    match: MatchState,
    player: Ref<PlayerState>,
    chess: readonly LockedChess[],
    active: readonly CovenantStatus[],
): readonly LockedCovenant[] {
    const { board } = player.get(match)!;
    const deployed = new Set(
        board.placements.flatMap(({ unit }) => (unit.type === "OPERATOR" ? [unit.chess] : [])),
    );
    const roster = chess.map(({ id, covenants }) => {
        const item = findChess(board, id)!;

        return { chess: item, memberships: covenants, onBoard: deployed.has(item.ref) };
    });

    return active.map((item) => ({
        id: item.definition.id,
        permanent: item.permanent,
        temporary: item.temporary,
        claimedMilestones: [...item.claimedMilestones],
        members: item.members,
        beneficiaries: roster
            .filter((c) => receivesBenefit(player, c, item, active))
            .map((c) => c.chess.ref.id),
        naturalCount: item.naturalCount,
        count: item.count,
        tier: item.tier,
    }));
}

export function resumeCovenants(
    match: MatchState,
    locked: LockedPlayer,
): readonly LockedCovenant[] {
    const player = match.players[locked.player]!.ref;
    // 联防沿用锁阵时的人数和成员，重新读取普通战结算后的层数。
    const active = locked.covenants.map((item) => {
        const definition = match.definition.covenants.find((d) => d.id === item.id)!;

        return resolveStatus(match, player, definition, item);
    });

    return lockCovenants(match, player, locked.chess, active);
}

export function resolveCovenantResults(
    match: MatchState,
    locked: LockedPlayer,
    balances: readonly CovenantBalance[],
): readonly CovenantResult[] {
    return balances.map((balance, index) => {
        const definition = match.definition.covenants.find((d) => d.id === balance.id)!;
        const { permanent, temporary, claimedMilestones } = locked.covenants[index]!;
        const before = { permanent, temporary, claimedMilestones: new Set(claimedMilestones) };

        return { ...balance, ...resolveLayerRewards(definition, before, balance) };
    });
}
