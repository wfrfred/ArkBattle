import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, removeHook, setHook, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createAttack } from "../attack.js";
import { epFromArtsDamage } from "../trait.js";
import { extraElementalDamage, skillTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Kaitou } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    normal: { readonly id: string },
) {
    const attack = createAttack<Kaitou>({
        id: "diamante/s1",
        timing: skillTiming,
        projectile: { id: "projectile_chr_kaitou_s1", speedPerSecond: 10, lifetimeTicks: 300 },
        beforeHit: extraElementalDamage(skill.elementalScale),
    });
    const { id } = skill;
    const start = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        setHook(damage.sourceApplied, epFromArtsDamage(id, "NECROSIS", skill.epRatio)),
    );
    const end = compose(offense.removeAttackContribution(id), removeHook(damage.sourceApplied, id));

    const definition = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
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

                return update(battle, host, end);
            },
        },
    } satisfies SkillDefinition<object, object, Kaitou>;

    return { attack, skill: definition };
}
