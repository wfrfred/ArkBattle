import { create as modifier } from "../../../../core/common/modifier.js";
import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { setContribution } from "../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { mode } from "../../../common/mode.js";
import { createBlockerAttack } from "../../common/attack.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { confinement, confinementMode, libertyAttack } from "../../mechanics/confinement.js";
import type { Parameters } from "./parameters.js";

export type HardenedPrisoner = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<HardenedPrisoner>;

export type Definition = HardenedPrisoner["definition"];

export function create(parameters: Parameters): Definition {
    const attack = createBlockerAttack("normal-attack", "PHYSICAL", {
        durationTicks: 30,
        releaseTicks: 15,
        maxScale: 1.1,
    });

    const liberty = compose(
        libertyAttack(parameters.confinement.attackBonus),
        setContribution("resistance", {
            id: "hardened-prisoner/liberty",
            group: null,
            value: [modifier({ addition: parameters.resistanceBonus })],
        }),
        setContribution("recoverySpeed", {
            id: "hardened-prisoner/liberty",
            group: null,
            value: [modifier({ addition: parameters.recoveryBonus })],
        }),
    );

    return {
        ...baseUnit(parameters),
        ...mode<HardenedPrisoner>(confinementMode),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(
                confinement(parameters.confinement, (battle, host) =>
                    update(battle, host, liberty),
                ),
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
