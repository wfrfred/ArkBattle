import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { frontalProtection } from "../../mechanics/frontal-protection.js";
import type { Parameters } from "./parameters.js";
import { directionListener, show } from "./talent.js";

export type YuanZai = Enemy & Blockable & Shiftable & Route & Presence & ActionCapability<YuanZai>;

export type Definition = YuanZai["definition"];

export function create(parameters: Parameters): Definition {
    const direction = directionListener(parameters.intervalTicks);

    return {
        ...baseUnit(parameters),
        ...mode<YuanZai>((battle, self) =>
            direction.walkingBackwards(battle, self) ? "Shield_Back" : "Shield",
        ),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(frontalProtection(parameters.protection))
            .merge(direction.hooks),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: {
            volume: 1,
            restrictions: [
                { id: "yuan-zai/no-combat", group: null, value: { allows: () => false } },
            ],
        },
        facing: {
            restrictions: [
                { id: "yuan-zai/direction", group: null, value: { allows: () => false } },
            ],
        },
        action: {
            engagementAttack: null,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [show],
            select: (state) => ({ state, value: [] }),
        },
    };
}
