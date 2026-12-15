import { create as modifier } from "../../../../../dist/core/common/modifier.js";
import { setHitRateContribution } from "../../../../../dist/core/unit/capability/offense/index.js";
import { update } from "../../../../../dist/core/unit/index.js";
import { step } from "../../../../../dist/core/battle/index.js";
import { resolve as resolveIrene } from "../../../../../dist/content/operators/guard/swordmaster/irene/parameters.js";
import * as irene from "../../../../../dist/content/operators/guard/swordmaster/irene/unit.js";
import { resolve as resolveDegenbrecher } from "../../../../../dist/content/operators/guard/swordmaster/degenbrecher/parameters.js";
import * as degenbrecher from "../../../../../dist/content/operators/guard/swordmaster/degenbrecher/unit.js";
import { attribute } from "../../../../helpers/attribute.js";
import { deployOperator, target } from "../../../../helpers/scenario.js";
import { tables } from "../../../../helpers/tables.js";

const profile = { elite: 2, level: 90, potential: 1, trust: 100, skillLevel: 10 };

export function setupIrene(skillIndex, module = null, rngState = 7) {
    const p = resolveIrene({ ...profile, skillIndex, module }, tables);
    return { ...deployOperator(irene, p, [1, 1], { rngState }), p };
}

export function setupDegenbrecher(skillIndex, module = null, rngState = 7) {
    const p = resolveDegenbrecher({ ...profile, skillIndex, module }, tables);
    return { ...deployOperator(degenbrecher, p, [1, 1], { rngState }), p };
}

export function movable(state, position, mass, overrides = {}) {
    return target(state, position, {
        locomotion: {
            speed: attribute(1), halfBodyWidth: 0.1,
            steeringParameters: { steeringFactor: 1, maxSteeringForce: 1 },
        },
        shiftable: {
            massLevel: attribute(mass), restrictions: [],
            body: { mass: 1, frictionFactor: 0, shape: { type: "CIRCLE", offset: [0, 0], radius: 0.1 } },
        },
        ...overrides,
    }, { locomotion: { mode: "WALK" } });
}

export function observe(state, ticks) {
    const hits = [];
    for (let i = 0; i < ticks; i++) {
        state = step(state, []);
        hits.push(...state.events.filter(event => event.type === "DAMAGE"));
    }
    return { state, hits };
}

export function accuracy(state, ref, rate) {
    return update(state, ref, setHitRateContribution("PHYSICAL", {
        id: "test/accuracy", group: null, value: [modifier({ finalScaler: rate })],
    }));
}
