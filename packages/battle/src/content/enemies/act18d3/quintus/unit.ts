import * as rng from "../../../../core/battle/rng.js";
import * as effects from "../../../../core/effect/index.js";
import { blockFree, selfBind } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import {
    canStart,
    hasExecution,
    type ActionCapability,
} from "../../../../core/unit/capability/action/index.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { entered, ref } from "../../../../core/unit/index.js";
import { actionAttributes } from "../../../common/capabilities.js";
import { innateImmunities } from "../../common/hook.js";
import { kinematicShiftable, standardLocomotion } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { createNormal, createRockfall, createTidewater, targets } from "./action.js";
import { canSummon, createDoom, createSummon } from "./cast.js";
import { growth, phase } from "./growth.js";
import type { Parameters, Skill } from "./parameters.js";

export type Quintus = Enemy & Blockable & Shiftable & Route & Presence & ActionCapability<Quintus>;

export type Definition = Quintus["definition"];

const shape = { type: "BOX", offset: [0, 1], halfExtents: [2.475, 1.475] } as const;
const stationary = effects.composeEffect(selfBind, [blockFree]);
const unmove = Hooks.empty().set(entered, {
    id: "quintus/unmove",
    priority: 0,
    invoke(battle, self) {
        const host = ref(self);
        battle = effects.install(battle, host, stationary, {
            source: host,
            scopes: [],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: true,
        }).state;

        return { state: battle, value: undefined };
    },
});

function createSkill(skill: Skill) {
    switch (skill.kind) {
        case "Tidewater":
            return createTidewater(skill);

        case "Rockfall":
            return createRockfall(skill);

        case "SummonTentac":
            return createSummon(skill);

        case "Doom":
            return createDoom(skill);
    }
}

export function create(parameters: Parameters): Definition {
    const attack = createNormal(parameters.epRatio);
    const skills = Object.values(parameters.phases).flatMap(({ skills }) =>
        skills.map(createSkill),
    );

    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities).merge(unmove).merge(growth(parameters)),
        layer: { type: "GROUND" },
        hitbox: { shape },
        locomotion: standardLocomotion(parameters.moveSpeedPerSecond),
        shiftable: kinematicShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
        action: {
            engagementAttack: null,
            ...actionAttributes(parameters.attackSpeed, parameters.baseAttackTime),
            definitions: [attack, ...skills],
            select(battle, self) {
                if (hasExecution(battle, ref(self), null)) {
                    return { state: battle, value: [] };
                }

                const current = parameters.phases[phase(battle, ref(self))];
                const ready: string[] = [];

                for (const skill of current.skills) {
                    if (!canStart(battle, ref(self.action.actions.get(skill.id)!))) {
                        continue;
                    }
                    if (
                        skill.kind === "SummonTentac"
                            ? canSummon(battle, skill.branch)
                            : skill.kind === "Doom" || targets(battle, self).some(() => true)
                    ) {
                        ready.push(skill.id);
                    }
                }

                return ready.length > 1
                    ? rng.sample(battle, ready, 1)
                    : { state: battle, value: [ready[0] ?? attack.id] };
            },
        },
    };
}
