import { duration, install } from "../../../../core/effect/index.js";
import { disarm } from "../../../../core/effects/abnormal/index.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import type { Host } from "../../common/attack.js";
import { selectBlockerOrRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

export function createNormal({ rangeRadius, durationTicks, disarmTicks }: Parameters) {
    return createAttack<Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "MELEE",
        hitType: "ARTS",
        period: { type: "FIXED", ticks: 0 },
        onStart: faceTarget,
        timing: {
            type: "FIXED",
            durationTicks,
            triggers: [
                { type: "RELEASE", offsetTicks: 18 },
                { type: "OUTPUT", offsetTicks: 48 },
                { type: "OUTPUT", offsetTicks: 78 },
            ],
        },
        select: selectBlockerOrRangedTarget(rangeRadius, ["GROUND", "AIR"]),
        output: meleeOutput("ARTS"),
        onEnd(battle, host) {
            if (host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return install(battle, host, disarm, {
                source: host,
                scopes: [],
                expiration: duration(disarmTicks),
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        },
    });
}
