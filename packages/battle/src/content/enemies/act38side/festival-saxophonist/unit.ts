import { ref } from "../../../../core/unit/index.js";
import {
    canStart,
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import { createBlockerAttack } from "../../common/attack.js";
import {
    faceRouteOnEntry,
    initialCooldown,
    innateImmunities,
    stopDuringAction,
} from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { selectRangedTarget } from "../../common/targeting.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { invisibility } from "../../mechanics/festival-invisibility.js";
import { modeHooks, revealed } from "../../mechanics/revealed-mode.js";
import { createFire } from "./fire.js";
import type { Parameters } from "./parameters.js";

export type FestivalSaxophonist = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<FestivalSaxophonist>;

export type Definition = FestivalSaxophonist["definition"];

export function create(parameters: Parameters): Definition {
    const melee = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 30,
        releaseTicks: 18,
        maxScale: 1,
    });
    const fire = createFire(parameters.fire, parameters.rangeRadius);

    return {
        ...baseUnit(parameters),
        ...mode<FestivalSaxophonist>((battle, self) =>
            revealed(battle, ref(self)) ? "Attack" : "Default",
        ),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(invisibility)
            .merge(initialCooldown(fire.id, parameters.fire.initialTicks))
            .merge(modeHooks),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: melee.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [melee, fire],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null) || !revealed(battle, ref(self))) {
                    return { state: battle, value: [] };
                }

                const ready =
                    canStart(battle, ref(self.action.actions.get(fire.id)!)) &&
                    selectRangedTarget(battle, self, parameters.rangeRadius, ["GROUND", "AIR"])
                        .length > 0;

                return { state: battle, value: [ready ? fire.id : melee.id] };
            },
        },
    };
}
