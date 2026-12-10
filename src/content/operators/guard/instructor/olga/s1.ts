import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { hasMelee } from "../../../../common/targeting.js";
import { normalTiming, slot, strike, type AttackTarget } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Olga } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return replacement.create<object, object, Olga, AttackTarget>({
        ...slot,
        skill,
        normal: strike(1, normalTiming),
        enhanced: {
            ...strike(skill.scale, {
                ...normalTiming,
                triggers: [
                    { type: "RELEASE", offsetTicks: 9 },
                    { type: "RELEASE", offsetTicks: 16 },
                ],
            }),
            hasTarget: (battle, source) => hasMelee(battle, source, resolveRange(source)),
        },
    });
}
