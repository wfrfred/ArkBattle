import type {
    Covenant,
    CovenantState,
    LayerBalance,
    LayerKind,
    LayerRewardRule,
    LayerRewards,
} from "./covenant.js";

export const layerLimit = 999;

export function balanceOf(
    states: ReadonlyMap<Covenant, CovenantState>,
    id: Covenant,
): CovenantState {
    return states.get(id) ?? { permanent: 0, temporary: 0, claimedMilestones: new Set<number>() };
}

export function resolveLayers(balance: LayerBalance): number {
    return Math.min(layerLimit, balance.permanent + balance.temporary);
}

export function resolveLayerRewards(
    definition: LayerRewardRule,
    before: CovenantState,
    after: LayerBalance,
): LayerRewards {
    const permanentOnly = definition.rewardBasis === "PERMANENT";
    const from = permanentOnly ? before.permanent : resolveLayers(before);
    const to = permanentOnly ? after.permanent : resolveLayers(after);
    const newMilestones = definition.milestones.filter(
        (mark) => from < mark && mark <= to && !before.claimedMilestones.has(mark),
    );
    const interval = definition.rewardInterval;
    const crossings =
        interval === null ? 0 : Math.floor(to / interval) - Math.floor(from / interval);

    return { newMilestones, crossings };
}

interface LayerGrant extends LayerRewards {
    readonly after: CovenantState;
}

export function resolveLayerGrant(
    definition: LayerRewardRule,
    before: CovenantState,
    kind: LayerKind,
    amount: number,
): LayerGrant | null {
    if (amount === 0 || before[kind] === layerLimit) {
        return null;
    }

    const balance = { ...before, [kind]: Math.min(layerLimit, before[kind] + amount) };
    const rewards = resolveLayerRewards(definition, before, balance);
    const claimedMilestones = rewards.newMilestones.length
        ? new Set([...before.claimedMilestones, ...rewards.newMilestones])
        : before.claimedMilestones;

    return { after: { ...balance, claimedMilestones }, ...rewards };
}
