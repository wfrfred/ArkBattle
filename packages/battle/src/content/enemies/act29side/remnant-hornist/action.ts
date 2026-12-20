import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import * as skill from "../../../../core/unit/capability/skill/index.js";
import { all, ref } from "../../../../core/unit/index.js";
import {
    create as createAttack,
    faceTarget,
    type SingleScaledAttackTiming,
} from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { selectBlocker, selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { shoot } from "./projectile.js";

const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 53,
    triggers: [{ type: "RELEASE", offsetTicks: 20 }],
    minScale: 0.1,
    maxScale: 1,
};

export function createNormal(
    { rangeRadius }: Parameters,
    id: "normal-attack" | "remnant-hornist/combat",
) {
    return createAttack<Host & skill.SkillCapability>({
        id,
        normalAttack: true,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        timing,
        select: selectBlockerOrRangedTarget(rangeRadius, ["GROUND", "AIR"]),
        onStart: faceTarget,
        onRelease: (battle, host) => skill.modify(battle, host, 1, true).state,
        output: shoot,
    });
}

export function createSpecial({ rangeRadius, spCost }: Parameters) {
    return createAttack<Host & skill.SkillCapability>({
        id: "remnant-hornist/double-shot",
        normalAttack: false,
        hitType: "PHYSICAL",
        applyWay: "RANGED",
        period: { type: "FIXED", ticks: 0 },
        timing,
        select(battle, host) {
            const self = host.get(battle);
            if (self === undefined || (self.skill.sp?.value ?? 0) < spCost) {
                return { state: battle, value: [] };
            }

            const prefix = selectBlocker(battle, self);
            const candidates = all(battle)
                .filter(targeting.damage(self)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(self.position, [
                        { type: "CIRCLE", offset: [0, 0], radius: rangeRadius },
                    ]),
                )
                .filter((target) => !prefix.some((blocked) => blocked.id === target.ref.id));
            const targets = [
                ...prefix,
                ...topK(candidates, 2 - prefix.length, hatred(battle)).map(ref),
            ];
            if (targets.length === 0) {
                return { state: battle, value: [] };
            }

            const paid = skill.pay(battle, host, spCost);

            return { state: paid.state, value: paid.value.type === "APPLIED" ? targets : [] };
        },
        onStart: faceTarget,
        output: shoot,
    });
}
