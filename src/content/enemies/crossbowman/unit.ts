import { ref } from "../../../core/unit/index.js";
import { hasExecution, type ActionCapability } from "../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import { actionAttributes } from "../../common/capabilities.js";
import { createBlockerAttack } from "../common/attack.js";
import { createWalker, stationaryAttackHooks, type WalkingEnemy } from "../common/walking.js";
import type { Parameters } from "./parameters.js";
import { createRanged } from "./action.js";

export type Crossbowman = WalkingEnemy & Blockable & ActionCapability<Crossbowman>;

export type Definition = Crossbowman["definition"];

export function create(parameters: Parameters) {
    const melee = createBlockerAttack("melee", { durationTicks: 30, releaseTicks: 15 });
    const ranged = createRanged(parameters.rangeRadius);

    return {
        ...createWalker(parameters, stationaryAttackHooks),
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: melee.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [melee, ranged],
            select: (battle, self) => ({
                state: battle,
                value: hasExecution(battle, ref(self), null)
                    ? []
                    : [self.blockable.relation !== null ? melee.id : ranged.id],
            }),
        },
    } satisfies Definition;
}
