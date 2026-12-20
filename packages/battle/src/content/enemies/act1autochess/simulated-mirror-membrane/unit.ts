import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { refraction } from "../../mechanics/refraction.js";
import { hasMembrane, membrane } from "./membrane.js";
import type { Parameters } from "./parameters.js";

export type SimulatedMirrorMembrane = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SimulatedMirrorMembrane>;

export type Definition = SimulatedMirrorMembrane["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 45,
        releaseTicks: 15,
        maxScale: 1,
    });

    return {
        ...baseUnit(parameters),
        ...mode<SimulatedMirrorMembrane>((battle, self) =>
            hasMembrane(battle, self) ? "Default" : "NoRef",
        ),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(refraction(parameters.refractionResistance))
            .merge(membrane(parameters.maxHpBonus)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack],
        },
    };
}
