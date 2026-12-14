import type { Blockable } from "../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import type { Offense } from "../../../core/unit/capability/offense/index.js";
import {
    create as createAttack,
    faceTarget,
    type Attack as BaseAttack,
} from "../../common/actions/attack.js";
import { meleeOutput } from "../../common/actions/melee.js";
import { selectBlocker } from "./targeting.js";

export type Host = Sided & Blockable & Offense;

export type Attack = BaseAttack<object, object, Host>;

export interface MeleeTiming {
    readonly durationTicks: number;
    readonly releaseTicks: number;
    readonly maxScale: number | null;
}

export function createBlockerAttack(
    id: string,
    damageType: "PHYSICAL" | "ARTS",
    timing: MeleeTiming,
): Attack {
    return createAttack<Host>({
        id,
        normalAttack: true,
        hitType: damageType,
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: timing.durationTicks,
            triggers: [{ type: "RELEASE", offsetTicks: timing.releaseTicks }],
            minScale: 0.1,
            maxScale: timing.maxScale,
        },
        applyWay: "MELEE",
        select(battle, source) {
            const self = source.get(battle);

            return { state: battle, value: self === undefined ? [] : selectBlocker(battle, self) };
        },
        output: meleeOutput(damageType),
    });
}
