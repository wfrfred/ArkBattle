import { calculateOffset } from "../../../../core/battle/blocking/index.js";
import * as effects from "../../../../core/effect/index.js";
import { healFree } from "../../../../core/effects/protection/index.js";
import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import { blocker, sides, type Blocker } from "../../../../core/unit/capability/blocking/index.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import { hasOffense } from "../../../../core/unit/capability/offense/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import { hasRoute, type Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { hasVitality } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { frozenBreak, ranged, seatedAttack } from "./attack.js";
import { attract } from "./attract.js";
import { bond } from "./bond.js";
import { installTrace, permanent, select, switchToGiant, switchToSnowy } from "./mode.js";
import type { Parameters } from "./parameters.js";

export { kjeragBond } from "./bond.js";

export { phase } from "./mode.js";

export type SleeplessMountain = Enemy &
    Blocker &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SleeplessMountain> &
    SkillCapability<SleeplessMountain>;

export type Definition = SleeplessMountain["definition"];

export function create(parameters: Parameters): Definition {
    const talent = bond(parameters.bond);
    const hooks = innateImmunities(parameters.immunities)
        .merge(faceRouteOnEntry)
        .merge(stopDuringAction)
        .set(entered, {
            id: "sleepless-mountain/initialize",
            priority: 0,
            invoke(battle, unit) {
                if (hasSide(unit) && hasRoute(unit) && hasOffense(unit) && hasVitality(unit)) {
                    const host = ref(unit);
                    const initial = permanent(host);
                    battle = effects.install(battle, host, healFree, initial).state;
                    battle = effects.install(battle, host, talent, initial).state;
                    battle = installTrace(battle, host);
                }

                return { state: battle, value: undefined };
            },
        });

    return {
        ...baseUnit(parameters),
        side: { value: "ALLY" },
        hooks,
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blocker: {
            capacity: 0,
            rule: blocker.ground,
            calculateOffset,
            restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
        },
        skill: {
            definition: {
                id: "sleepless-mountain/sp",
                activation: null,
                initialize: (state) => ({ state, value: {} }),
                sp: parameters.sp,
            },
        },
        action: {
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            engagementAttack: null,
            definitions: [
                ranged(parameters),
                switchToSnowy(parameters, frozenBreak(parameters.frozenScale)),
                seatedAttack(parameters),
                attract(parameters),
                switchToGiant,
            ],
            select: (battle, self) => select(battle, self, parameters),
        },
    };
}
