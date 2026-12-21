import { sample } from "../../../../core/battle/rng.js";
import {
    canStart,
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { faceRouteOnEntry, initialCooldown, innateImmunities } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { attack, barrage, cast, targets } from "./action.js";
import { armor } from "./armor.js";
import type { Parameters } from "./parameters.js";

export type SimulatedArmor = Enemy &
    Blockable &
    Shiftable &
    Route &
    Presence &
    ActionCapability<SimulatedArmor>;

export type Definition = SimulatedArmor["definition"];

export function create(parameters: Parameters): Definition {
    const normal = attack(parameters.radius);
    const missile = barrage(parameters);
    const skills = parameters.revive ? [parameters.swarm, parameters.revive] : [parameters.swarm];
    const casts = skills.map(cast);
    let hooks = innateImmunities(parameters.immunities)
        .merge(faceRouteOnEntry)
        .merge(armor(parameters));

    for (const skill of [parameters.barrage, ...skills]) {
        hooks = hooks.merge(initialCooldown(skill.id, skill.initialTicks));
    }

    return {
        ...baseUnit(parameters),
        hooks,
        layer: { type: "GROUND" },
        hitbox: { shape: { type: "BOX", offset: [0, 1], halfExtents: [2.475, 1.475] } },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: null,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [normal, missile, ...casts],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const ready = (id: string) => canStart(battle, ref(self.action.actions.get(id)!));
                if (
                    ready(missile.id) &&
                    targets(battle, self, parameters.radius).some(() => true)
                ) {
                    return { state: battle, value: [missile.id] };
                }

                const available = skills
                    .filter((skill) => ready(skill.id))
                    .map((skill) => skill.id);

                return available.length > 1
                    ? sample(battle, available, 1)
                    : { state: battle, value: [available[0] ?? normal.id] };
            },
        },
    };
}
