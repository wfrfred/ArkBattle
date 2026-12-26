import type {
    Covenant,
    CovenantDefinition,
    CovenantState,
    LayersChangedContext,
} from "./covenant.js";

export const layerLimit = 999;

export function balanceOf(
    states: ReadonlyMap<Covenant, CovenantState>,
    id: Covenant,
): CovenantState {
    return states.get(id) ?? { permanent: 0, temporary: 0, claimedMilestones: new Set<number>() };
}

export function resolveLayers(state: Pick<CovenantState, "permanent" | "temporary">): number {
    return Math.min(layerLimit, state.permanent + state.temporary);
}

export function resolveLayerGrant(
    definition: Pick<CovenantDefinition, "id" | "milestones" | "rewardBasis" | "rewardInterval">,
    before: CovenantState,
    reason: LayersChangedContext["reason"],
    amount: number,
): Omit<LayersChangedContext, "player"> | null {
    if (
        !Number.isSafeInteger(before[reason]) ||
        !Number.isSafeInteger(amount) ||
        amount <= 0 ||
        before[reason] >= layerLimit
    ) {
        return null;
    }
    const balance = { ...before, [reason]: Math.min(layerLimit, before[reason] + amount) };
    const value =
        definition.rewardBasis === "PERMANENT"
            ? (state: CovenantState) => state.permanent
            : resolveLayers;
    const from = value(before);
    const to = value(balance);
    const newMilestones = [...new Set(definition.milestones)]
        .filter((mark) => from < mark && mark <= to && !before.claimedMilestones.has(mark))
        .sort((a, b) => a - b);
    const interval = definition.rewardInterval;
    const crossings =
        interval !== undefined && interval > 0
            ? Math.floor(to / interval) - Math.floor(from / interval)
            : 0;
    const claimedMilestones = newMilestones.length
        ? new Set([...before.claimedMilestones, ...newMilestones])
        : before.claimedMilestones;

    return {
        covenant: definition.id,
        reason,
        before,
        after: { ...balance, claimedMilestones },
        newMilestones,
        crossings,
    };
}
