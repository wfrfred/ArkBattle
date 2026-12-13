import * as effects from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createRandomVolley } from "../attack.js";
import type { Parameters } from "./parameters.js";
import { artsProjectile } from "./projectile.js";
import type { Amiya } from "./unit.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>, normal: string) {
    const attack = createRandomVolley<Amiya>({
        id: "amiya/spirit-burst",
        delaySeconds: 0.667,
        intervalSeconds: 0.1,
        shots: skill.shots,
        launch: artsProjectile("projectile_amiya_s2", skill.scale),
    });
    const definition: Definition<object, object, Amiya> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "AUTO",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(battle, host, attack),
            onEnd(battle, host) {
                battle = resetAttack(battle, host, normal);

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? effects.install(battle, host, stun, {
                          source: host,
                          scopes: [],
                          enabled: true,
                          durable: false,
                          resistable: true,
                          expiration: effects.duration(skill.stunTicks),
                      }).state
                    : battle;
            },
        },
    };

    return { attack, definition };
}
