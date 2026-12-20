import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { applyColdForAlly } from "../../../../core/effects/abnormal/index.js";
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
import { deathBlast, physicalSplash } from "../../mechanics/death-projectile.js";
import type { Parameters } from "./parameters.js";

export type ChillOriginiumSlug = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<ChillOriginiumSlug>;

export type Definition = ChillOriginiumSlug["definition"];

export function create(parameters: Parameters): Definition {
    const splash = physicalSplash(parameters.blastScale);
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 75,
        releaseTicks: 14,
        maxScale: 1,
    });

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(
                deathBlast({
                    id: "chill-originium-slug/boom",
                    projectileId: "projectile_snslime",
                    radius: 1.65,
                    hit(battle, source, target, power) {
                        battle = applyColdForAlly(battle, target, source, parameters.coldTicks);

                        return canReceiveHp(battle, target)
                            ? splash(battle, source, target, power)
                            : battle;
                    },
                }),
            ),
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
