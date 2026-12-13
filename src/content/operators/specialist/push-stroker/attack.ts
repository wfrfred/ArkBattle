import {
    createPrepared,
    faceTarget,
    type PreparedAttackDefinition,
    type ScaledAttackTiming,
} from "../../../common/actions/attack.js";
import { hatred } from "../../../common/targeting.js";
import { normalMeleeSlot, strikeTargets } from "../../common/attack.js";
import { selectByBlockCapacity } from "../../common/group-attack.js";
import type { Operator } from "../../common/unit.js";

export function melee(timing: ScaledAttackTiming) {
    return {
        prepare(battle, host) {
            return {
                state: battle,
                value: {
                    timing,
                    hitType: "PHYSICAL",
                    targets: selectByBlockCapacity(battle, host.get(battle)!, hatred(battle)),
                    data: {},
                },
            };
        },
        onStart: faceTarget,
        output: (battle, host, self) => strikeTargets(battle, host, self, 1),
    } satisfies Pick<
        PreparedAttackDefinition<object, object, Operator>,
        "prepare" | "onStart" | "output"
    >;
}

export function createNormal(timing: ScaledAttackTiming) {
    return createPrepared<object, object, Operator>({ ...normalMeleeSlot, ...melee(timing) });
}
