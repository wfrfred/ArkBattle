import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { createAttack } from "../attack.js";
import { timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Sideroca } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: { readonly id: string },
) {
    const { id } = skill;
    const attack = createAttack("sideroca/surge", timing);
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        vitality.setContribution("recoveryRatio", {
            id,
            group: null,
            value: [modifier({ addition: skill.recovery })],
        }),
        setTiles(skill.range),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("recoveryRatio", id),
    );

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
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, attack),
            onEnd(battle, host) {
                const unit = host.get(battle)!;

                return resetAttack(
                    update(battle, host, compose(clear, setTiles(unit.definition.range.tiles))),
                    host,
                    normal,
                );
            },
        },
    } satisfies SkillDefinition<object, object, Sideroca>;

    return { attack, skill: definition };
}
