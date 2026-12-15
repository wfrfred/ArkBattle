import * as replacement from "../../../../common/actions/replacement.js";
import { shooting, slot, type Round } from "../attack.js";
import type { Program } from "../magazine.js";
import { normal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { SnowHunter } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    scale: number,
    magazine: Program<SnowHunter>,
) {
    return replacement.create<object, Round, SnowHunter>({
        ...slot,
        skill,
        normal: normal(magazine, scale),
        enhanced: {
            ...shooting(magazine, {
                id: "projectile_chr_snhunt_01",
                scale: scale * skill.scale,
                replacement: true,
                timing: {
                    type: "SCALED",
                    beginTicks: 0,
                    durationTicks: 48,
                    minScale: 0,
                    maxScale: null,
                    triggers: [{ type: "RELEASE", offsetTicks: 7 }],
                },
            }),
            hasTarget: (battle, self) =>
                magazine.available(battle, self) && magazine.canShoot(battle, self),
        },
    });
}
