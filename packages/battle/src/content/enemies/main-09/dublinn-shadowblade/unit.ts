import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { blockerStrike, type Host } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { shadowMask } from "../../mechanics/dublinn-duo.js";
import type { Parameters } from "./parameters.js";
import { shadowblade, invisibility } from "./talent.js";

export type DublinnShadowblade = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<DublinnShadowblade>;

export type Definition = DublinnShadowblade["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createAttack<Host>({
        ...blockerStrike("normal-attack", "ARTS", {
            durationTicks: 40,
            releaseTicks: 17,
            maxScale: 1.1,
        }),
        onStart(battle, host, self) {
            return invisibility.reveal(faceTarget(battle, host, self), host);
        },
        output: meleeOutput("ARTS"),
    });

    return {
        ...baseUnit(parameters),
        tags: { groups: [shadowMask], filters: parameters.filterTags },
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(shadowblade(parameters))
            .merge(invisibility.hooks),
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
