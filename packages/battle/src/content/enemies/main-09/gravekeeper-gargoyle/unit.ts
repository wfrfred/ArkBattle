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
import type { Parameters } from "./parameters.js";
import { stone, flyingAttack, isFlying, isStone } from "./stone.js";

export type GravekeeperGargoyle = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<GravekeeperGargoyle>;

export type Definition = GravekeeperGargoyle["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("ground-attack", "PHYSICAL", {
        durationTicks: 45,
        releaseTicks: 23,
        maxScale: 1.1,
    });
    const air = flyingAttack(parameters.rangeRadius);

    return {
        ...baseUnit(parameters),
        ...mode<GravekeeperGargoyle>((battle, self) => {
            if (isFlying(battle, self)) {
                return "Fly";
            }

            return isStone(battle, self) ? "Stone" : "Walk";
        }),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(refraction(parameters.refractionResistance))
            .merge(stone(parameters)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: attack.id,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, air],
            select: (battle, self) => ({
                state: battle,
                value: [isFlying(battle, self) ? air.id : attack.id],
            }),
        },
    };
}
