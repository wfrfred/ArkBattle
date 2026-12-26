import { dp } from "../../../../core/battle/deployment/index.js";
import { get } from "../../../../core/battlefield/map/map.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { blocker } from "../../../../core/unit/capability/blocking/index.js";
import { deploymentOf } from "../../../../core/unit/capability/classification/index.js";
import { hasDeployable } from "../../../../core/unit/capability/deployable/index.js";
import { shifter } from "../../../../core/unit/capability/shifting/index.js";
import { entered, ref, update } from "../../../../core/unit/index.js";

export function highGroundRefund(rate: number | null) {
    if (rate === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(entered, {
        id: "push-stroker/high-ground-refund",
        priority: 0,
        invoke(battle, self) {
            const deployment = deploymentOf(self);
            if (deployment !== null && hasDeployable(self)) {
                const placement = get(battle.battlefield.map, self.occupancy.tile)?.state.placement;
                if (placement === "ALL" || placement === "RANGED") {
                    battle = dp.modify(battle, deployment, Math.ceil(self.deployable.cost * rate));
                }
            }

            return { state: battle, value: undefined };
        },
    });
}

export function blockedForce(bonus: { readonly count: number; readonly force: number } | null) {
    if (bonus === null) {
        return Hooks.empty();
    }

    const id = "push-stroker/blocked-force";
    const force = [modifier({ addition: bonus.force })];
    const change = shifter.setBaseForceLevelContribution({
        id,
        group: null,
        value: (_battle, self) =>
            blocker.hasBlocker(self) && self.blocker.relations.length >= bonus.count ? force : [],
    });

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state: shifter.hasShifter(self) ? update(battle, ref(self), change) : battle,
            value: undefined,
        }),
    });
}
