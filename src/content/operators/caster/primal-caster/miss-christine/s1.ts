import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import {
    removeAttackContribution,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, ref, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createAttack } from "../attack.js";
import { epFromArtsDamage } from "../trait.js";
import type { createNormal } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Christ } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    normal: ReturnType<typeof createNormal>,
) {
    const attack = createAttack<Christ>({
        id: "miss-christine/s1",
        projectile: {
            id: "projectile_chr_christ_s1",
            speedPerSecond: 10,
            lifetimeTicks: secondsToTicks(10),
        },
        maxTargets: skill.maxTargets,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 48,
            triggers: [{ type: "RELEASE", offsetTicks: 14 }],
            minScale: 0.1,
            maxScale: 1,
        },
    });
    const { id } = skill;
    const start = compose(
        setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        setHook(damage.sourceApplied, epFromArtsDamage(id, "NEURAL", skill.epRatio)),
    );
    const end = compose(removeAttackContribution(id), removeHook(damage.sourceApplied, id));

    const definition = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                battle = resetAttack(battle, host, attack);

                return host.get(battle)?.lifecycle === "ACTIVE" &&
                    ref(self).get(battle)?.lifecycle === "ACTIVE"
                    ? update(battle, host, start)
                    : battle;
            },
            onEnd(battle, host) {
                battle = resetAttack(battle, host, normal);

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? update(battle, host, end)
                    : battle;
            },
        },
    } satisfies Definition<object, object, Christ>;

    return { attack, skill: definition };
}
