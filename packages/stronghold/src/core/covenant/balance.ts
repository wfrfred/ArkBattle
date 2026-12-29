import type {
    Covenant,
    CovenantState,
    LayerBalance,
    LayerKind,
    LayerRewardRule,
    LayerRewards,
    LayerState,
} from "./covenant.js";

export const layerLimit = 999;

export function stateOf(states: ReadonlyMap<Covenant, CovenantState>, id: Covenant): CovenantState {
    return (
        states.get(id) ?? {
            permanent: 0,
            temporary: 0,
            claimedMilestones: new Set<number>(),
            countBonus: [],
            conversion: [],
        }
    );
}

export function balanceOf({ permanent, temporary, claimedMilestones }: CovenantState): LayerState {
    return { permanent, temporary, claimedMilestones };
}

export function resolveLayers(balance: LayerBalance): number {
    return Math.min(layerLimit, balance.permanent + balance.temporary);
}

export function resolveLayerRewards(
    definition: LayerRewardRule,
    before: LayerState,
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
    readonly after: LayerState;
}

export function resolveLayerGrant(
    definition: LayerRewardRule,
    before: LayerState,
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
