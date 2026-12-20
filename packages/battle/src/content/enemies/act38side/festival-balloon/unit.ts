import { install } from "../../../../core/effect/index.js";
import { allyUntargetable } from "../../../../core/effects/visibility.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { hasTargetable } from "../../../../core/unit/capability/targetable/capability.js";
import { entered, ref } from "../../../../core/unit/index.js";
import { faceRouteOnEntry, innateImmunities } from "../../common/hook.js";
import { kinematicShiftable, standardLocomotion } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import type { Parameters } from "./parameters.js";

export type FestivalBalloon = Enemy & Blockable & Shiftable & Route & Presence;

export type Definition = FestivalBalloon["definition"];

export function create(parameters: Parameters): Definition {
    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(faceRouteOnEntry)
            .set(entered, {
                id: "festival-balloon/ally-untargetable",
                priority: 0,
                invoke(battle, self) {
                    if (!hasTargetable(self)) {
                        return { state: battle, value: undefined };
                    }

                    const host = ref(self);
                    const { state } = install(battle, host, allyUntargetable, {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: false,
                    });

                    return { state, value: undefined };
                },
            }),
        layer: { type: "AIR" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: kinematicShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
    };
}
