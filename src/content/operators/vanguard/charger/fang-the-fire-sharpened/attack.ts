import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import {
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import { normalMeleeSlot, strikeTargets } from "../../../common/attack.js";
import type { FangTheFireSharpened } from "./unit.js";

export const normalTiming: ScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 30,
    triggers: [{ type: "RELEASE", offsetTicks: 10 }],
    minScale: 0.1,
    maxScale: 1,
};

export const normal = {
    prepare(battle, host) {
        const source = host.get(battle)!;

        return {
            state: battle,
            value: {
                hitType: "PHYSICAL",
                timing: normalTiming,
                targets: melee(battle, source, resolveRange(source), 1),
                data: {},
            },
        };
    },
    onStart: faceTarget,
    output: (battle, host, self) => strikeTargets(battle, host, self, 1),
} satisfies Pick<
    PreparedAttackDefinition<object, object, FangTheFireSharpened>,
    "prepare" | "onStart" | "output"
>;

export function createNormal() {
    return createPrepared<object, object, FangTheFireSharpened>({ ...normalMeleeSlot, ...normal });
}
