import * as replacement from "../../../../common/actions/replacement.js";
import type { AttackSpeedTiming } from "../../../../common/actions/timing.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import { definition, hasTarget, selectTargets, type Swing } from "../action.js";
import { normalDefinition, hitTarget, type Hit } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { slowdown } from "./slow.js";
import type { Talent } from "./talent.js";
import type { Frostleaf } from "./unit.js";

const timing: AttackSpeedTiming = {
    type: "ATTACK_SPEED",
    beginTicks: 0,
    durationTicks: 40,
    triggers: [{ type: "RELEASE", offsetTicks: 16 }],
    minScale: 0.1,
    maxScale: 1,
};

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    rangedScale: number,
    talent: Talent,
) {
    const normal = normalDefinition(rangedScale, talent);
    const apply = hitTarget(talent, slowdown(skill));
    const enhanced = definition<Frostleaf, Swing, Hit>({
        id: normal.id,
        type: "PHYSICAL",
        prepare: (battle, host) => ({
            state: battle,
            value: {
                targets: selectTargets(battle, host.get(battle)!, 1),
                timing,
                data: { way: "RANGED", scale: skill.attackScale },
            },
        }),
        sample(battle, _swing, hit) {
            const rolled = talent.roll(battle);

            return { state: rolled.state, value: { ...hit, cold: rolled.value } };
        },
        impact: apply,
        launch: createBolt("projectile_frostl_s1", 10, apply),
    });

    return replacement.create<object, Swing, Frostleaf>({
        ...normal,
        skill,
        normal,
        enhanced: { ...enhanced, hasTarget },
    });
}
