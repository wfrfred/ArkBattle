import { get } from "../../../../core/battlefield/map/map.js";
import { install } from "../../../../core/effect/index.js";
import { disarmImmunity } from "../../../../core/effects/abnormal/index.js";
import { healFree } from "../../../../core/effects/protection/index.js";
import { allyUntargetable, untargetable } from "../../../../core/effects/visibility.js";
import { World } from "../../../../core/geometry/coordinate.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import * as layer from "../../../../core/unit/capability/layer/index.js";
import { hasLocomotion, setMode } from "../../../../core/unit/capability/locomotion/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { hasTargetable } from "../../../../core/unit/capability/targetable/capability.js";
import { compose, entered, ref, update } from "../../../../core/unit/index.js";
import { innateImmunities } from "../../common/hook.js";
import { kinematicShiftable, standardLocomotion } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import type { Parameters } from "./parameters.js";
import { pickup } from "./pickup.js";

export type LondiniumEquipment = Enemy & Route & Presence & Shiftable & Blockable;

export type Definition = LondiniumEquipment["definition"];

export function create(parameters: Parameters): Definition {
    const hooks = innateImmunities([
        ...parameters.immunities,
        "STUN",
        "SILENCE",
        "SLEEP",
        "FROZEN",
    ]).set(entered, {
        id: "londinium-equipment/drop",
        priority: 0,
        invoke(battle, self) {
            if (!hasLocomotion(self) || !layer.hasLayer(self) || !hasTargetable(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);
            const tile = get(battle.battlefield.map, World.toTile(self.position));
            if (tile?.state.elevation !== "HIGHLAND") {
                battle = update(
                    battle,
                    host,
                    compose(
                        setMode("WALK"),
                        layer.setContribution({
                            id: "londinium-equipment/land",
                            group: { id: "layer", priority: 0 },
                            value: "GROUND",
                        }),
                    ),
                );
            }

            for (const status of [healFree, disarmImmunity, allyUntargetable, untargetable]) {
                battle = install(battle, host, status, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });

    return {
        ...baseUnit(parameters),
        hooks: hooks.merge(pickup(parameters)),
        layer: { type: "AIR" },
        locomotion: { ...standardLocomotion(0), speed: { default: 0, min: 0, max: 0 } },
        shiftable: kinematicShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
    };
}
