import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { faceRouteOnEntry, innateImmunities } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { transport } from "../../mechanics/transport.js";
import type { Parameters } from "./parameters.js";

export type IlionWoodenBurdenbeast = Enemy & Blockable & Shiftable & Route & Presence;

export type Definition = IlionWoodenBurdenbeast["definition"];

export function create(parameters: Parameters): Definition {
    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(faceRouteOnEntry)
            .merge(
                transport({
                    capacity: parameters.capacity,
                    excludedMark: "enemy_durbus_t[mark]",
                    speedPerPassenger: parameters.speedPerPassenger,
                    useHostRoute: true,
                    appearOnTileCenter: false,
                    randomOffsetBound: 0.2,
                    sortByHatred: true,
                }),
            ),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: {
            volume: 1,
            restrictions: [
                {
                    id: "ilion-wooden-burdenbeast/no-combat",
                    group: null,
                    value: { allows: () => false },
                },
            ],
        },
    };
}
