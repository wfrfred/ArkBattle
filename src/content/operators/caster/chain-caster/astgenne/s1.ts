import * as replacement from "../../../../common/actions/replacement.js";
import { behavior, hasTarget, type Round } from "../attack.js";
import { normal, slot, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Astgenne } from "./unit.js";

export function createS1(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
) {
    return replacement.create<object, Round, Astgenne>({
        ...slot,
        skill,
        normal: normal<replacement.Round<Round>>(parameters),
        enhanced: {
            ...behavior<Astgenne, replacement.Round<Round>>({
                projectileId: "projectile_chr_halo_s1",
                chain: skill.chain,
                attackScale: skill.scale,
                maxRoots: skill.maxRoots,
                waitForShots: false,
                timing,
            }),
            hasTarget,
        },
    });
}
