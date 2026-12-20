import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { transport } from "../../mechanics/transport.js";
import type { Parameters } from "./parameters.js";

export type Yuechangchen = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<Yuechangchen>;

export type Definition = Yuechangchen["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("attack", "PHYSICAL", {
        durationTicks: 40,
        releaseTicks: 17,
        maxScale: 1,
    });

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(
                transport({
                    capacity: parameters.capacity,
                    excludedMark: "enemy_ymtro_t[mark]",
                    speedPerPassenger: 0,
                    useHostRoute: false,
                    appearOnTileCenter: true,
                    randomOffsetBound: 0,
                    sortByHatred: false,
                }),
            ),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 4, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack],
        },
    };
}
