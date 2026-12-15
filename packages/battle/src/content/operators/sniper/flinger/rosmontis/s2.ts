import { chance } from "../../../../../core/battle/rng.js";
import { duration, install } from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import { createPrepared, faceTarget } from "../../../../common/actions/attack.js";
import type { Aftershocks, Attachment } from "../aftershock.js";
import { selectTargets } from "../targeting.js";
import { output, triggers, type Volley } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { delayed } from "./projectile.js";
import type { Rosmontis } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    aftershocks: Aftershocks,
) {
    const attach: Attachment = (battle, source, target) => {
        const roll = chance(battle, skill.chance);

        return roll.value
            ? install(roll.state, target, stun, {
                  source: source.get(roll.state) ? source : null,
                  scopes: [],
                  resistable: true,
                  durable: false,
                  enabled: true,
                  expiration: duration(skill.stunTicks),
              }).state
            : roll.state;
    };

    const primary = delayed("projectile_chr_rosmon_s2", 1, attach);
    const echo = delayed("projectile_chr_rosmon_s2_after_shock", aftershocks.scale, attach);
    const timing = {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 94,
        minScale: 0.1,
        maxScale: 1,
        triggers: triggers(0, aftershocks.count + skill.extra),
    } as const;

    return createPrepared<object, Volley, Rosmontis>({
        id: "rosmontis/s2-attack",
        normalAttack: true,
        applyWay: "RANGED",
        period: { type: "ATTACK_SPEED" },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const targets = selectTargets(battle, host.get(battle)!);
            const point = targets[0]?.get(battle)?.position;

            return {
                state: battle,
                value: point
                    ? {
                          targets,
                          hitType: "PHYSICAL",
                          timing,
                          data: { primary, centers: [{ position: point, air: false }] },
                      }
                    : null,
            };
        },
        onStart: faceTarget,
        output: output(echo),
    });
}
