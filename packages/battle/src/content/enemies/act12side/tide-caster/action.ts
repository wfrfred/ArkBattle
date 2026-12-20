import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Offense } from "../../../../core/unit/capability/offense/index.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import { launchShell } from "../../mechanics/tide-shell.js";
import type { Parameters } from "./parameters.js";

export function createNormal(parameters: Parameters) {
    return createAttack<Sided & Offense & Blockable>({
        id: "normal-attack",
        normalAttack: true,
        hitType: "ARTS",
        applyWay: "RANGED",
        onStart: faceTarget,
        period: { type: "ATTACK_SPEED" },
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 40,
            triggers: [{ type: "RELEASE", offsetTicks: 17 }],
            minScale: 0.1,
            maxScale: 1,
        },
        select: selectBlockerOrRangedTarget(parameters.rangeRadius, ["GROUND", "AIR"]),
        output: launchShell(parameters.erosionRatio),
    });
}
