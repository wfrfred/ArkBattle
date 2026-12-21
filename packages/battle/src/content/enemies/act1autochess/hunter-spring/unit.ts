import type { ActionCapability } from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import type { SkillCapability } from "../../../../core/unit/capability/skill/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, innateImmunities, stopDuringAction } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { attack, charged } from "./action.js";
import type { Parameters } from "./parameters.js";
import { protection } from "./shield.js";

type Spring = Enemy & Blockable & Shiftable & Route & Presence;

type ArtsSpring = Spring & ActionCapability<ArtsSpring>;

type ChargedSpring = Spring & ActionCapability<ChargedSpring> & SkillCapability<ChargedSpring>;

export type Definition = ArtsSpring["definition"] | ChargedSpring["definition"];

export function create(parameters: Parameters): Definition {
    const body = {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities)
            .merge(stopDuringAction)
            .merge(faceRouteOnEntry)
            .merge(protection(parameters)),
        layer: { type: "GROUND" },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
    } satisfies Spring["definition"];
    const attributes = actionAttributes(parameters.attackSpeed, parameters.baseAttackTime);
    if (parameters.shield.type === "ARTS") {
        const normal = attack(parameters.radius);

        return {
            ...body,
            action: { ...attributes, engagementAttack: normal.id, definitions: [normal] },
        };
    }

    const { action, skill } = charged(parameters.radius, parameters.shield);

    return {
        ...body,
        action: { ...attributes, engagementAttack: action.id, definitions: [action] },
        skill: { definition: skill },
    };
}
