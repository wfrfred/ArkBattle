import { create as modifier } from "../../../../../core/common/modifier.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import {
    create as createAttack,
    faceTarget,
    resetAttack,
} from "../../../../common/actions/attack.js";
import { melee } from "../../../../common/targeting.js";
import { normalMeleeSlot, strikeTargets } from "../../../common/attack.js";
import { normalTiming } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { FangTheFireSharpened } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: { readonly id: string },
) {
    const { id } = skill;
    const attack = createAttack<FangTheFireSharpened>({
        ...normalMeleeSlot,
        hitType: "PHYSICAL",
        id: "fang-the-fire-sharpened/hold-the-line",
        timing: { ...normalTiming, triggers: [{ type: "RELEASE", offsetTicks: 15 }] },
        onStart: faceTarget,
        select(battle, host) {
            const source = host.get(battle)!;
            const count = Math.max(
                1,
                blocker.resolveCapacity(source.definition.blocker, source.blocker),
            );

            return { state: battle, value: melee(battle, source, resolveRange(source), count) };
        },
        output: (battle, host, self) => strikeTargets(battle, host, self, 1),
    });
    const bonus = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: skill.attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: skill.defense })],
        }),
        blocker.setCapacityContribution({
            id,
            group: null,
            value: [{ type: "ADD", value: skill.block }],
        }),
    );
    const clear = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
        blocker.removeCapacityContribution(id),
    );

    const definition = {
        id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "PASSIVE",
            startup: null,
            cost: 0,
            requirement: 0,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, attack),
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    } satisfies SkillDefinition<object, object, FangTheFireSharpened>;

    return { attack, skill: definition };
}
