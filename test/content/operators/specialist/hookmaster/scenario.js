import { attribute } from "../../../../helpers/attribute.js";
import { deployOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";
import { resolve } from "../../../../../dist/content/operators/specialist/hookmaster/gladiia/parameters.js";
import * as gladiia from "../../../../../dist/content/operators/specialist/hookmaster/gladiia/unit.js";

export function setup(skillIndex, options = {}) {
    const p = resolve(
        {
            elite: 2,
            level: 90,
            potential: 1,
            trust: 100,
            module: null,
            skillIndex,
            skillLevel: 10,
            ...options,
        },
        tables,
    );
    return { ...deployOperator(gladiia, p, [1, 1]), p };
}

export function enemy(state, position, mass, overrides = {}) {
    return target(
        state,
        position,
        {
            locomotion: {
                speed: attribute(1),
                halfBodyWidth: 0.1,
                steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
            },
            shiftable: {
                massLevel: attribute(mass),
                restrictions: [],
                body: {
                    mass: 1,
                    frictionFactor: 0,
                    shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 },
                },
            },
            ...overrides,
        },
        { locomotion: { mode: "WALK" } },
    );
}

export function hp(state, ref) {
    return ref.get(state).vitality.health.hp;
}

export function pulls(state, ref) {
    return [...(ref.get(state).shiftable.unbalance?.pulls.values() ?? [])];
}
