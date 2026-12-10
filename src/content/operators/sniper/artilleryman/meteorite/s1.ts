import * as replacement from "../../../../common/actions/replacement.js";

import type { Parameters } from "./parameters.js";
import type { Meteorite } from "./unit.js";
import * as projectile from "./projectile.js";
import { sampler } from "./talent.js";

import { normalSlot, shot } from "./attack.js";
import { attackCandidates } from "../targeting.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    const { talent } = parameters;
    const enhanced = projectile.launcher("projectile_meteo_s1", {
        scale: skill.scale,
        radius: 2,
        needsMain: false,
        hitMainOnStop: false,
    });
    const sampleTalent = sampler(talent);

    return replacement.create<object, object, Meteorite>({
        ...normalSlot,
        skill,
        normal: shot(projectile.normal(), sampleTalent),
        enhanced: {
            ...shot(enhanced, sampleTalent),
            hasTarget: (battle, unit) => attackCandidates(battle, unit).some(() => true),
        },
    });
}
