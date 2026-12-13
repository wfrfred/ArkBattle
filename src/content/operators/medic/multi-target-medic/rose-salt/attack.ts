import {
    createPrepared,
    type SingleScaledAttackTiming,
} from "../../../../common/actions/attack.js";
import { behavior, slot } from "../../direct-healing.js";
import { baseLimit } from "../module.js";
import type { RoseSalt } from "./unit.js";

export const timing: SingleScaledAttackTiming = {
    type: "SCALED",
    beginTicks: 0,
    durationTicks: 55,
    triggers: [{ type: "RELEASE", offsetTicks: 13 }],
    minScale: 0.1,
    maxScale: 1,
};

export function createNormal() {
    return createPrepared<object, object, RoseSalt>({
        ...slot,
        ...behavior<RoseSalt>(timing, 1, baseLimit),
    });
}
