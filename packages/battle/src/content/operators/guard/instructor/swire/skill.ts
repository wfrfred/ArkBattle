import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Parameters } from "./parameters.js";
import type { Talent } from "./talent.js";
import type { Swire } from "./unit.js";

interface Attack {
    readonly id: string;
}

function modeSkill(skill: Parameters["skill"], talent: Talent, normal: Attack, attack: Attack) {
    return {
        id: skill.id,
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
            onStart: (battle, host) =>
                resetAttack(talent.switchMode(battle, host, true), host, attack),
            onEnd: (battle, host) =>
                resetAttack(talent.switchMode(battle, host, false), host, normal),
        },
    } satisfies SkillDefinition<object, object, Swire>;
}

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    talent: Talent,
    normal: Attack,
    attack: Attack,
) {
    return modeSkill(skill, talent, normal, attack);
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    talent: Talent,
    normal: Attack,
    attack: Attack,
) {
    const mode = modeSkill(skill, talent, normal, attack);
    const bonus = offense.setAttackContribution({
        id: skill.id,
        group: null,
        value: [modifier({ multiplier: skill.attack })],
    });
    const clear = offense.removeAttackContribution(skill.id);

    return {
        ...mode,
        activation: {
            ...mode.activation,
            onStart: (battle, host) => mode.activation.onStart(update(battle, host, bonus), host),
            onEnd: (battle, host) => mode.activation.onEnd(update(battle, host, clear), host),
        },
    } satisfies SkillDefinition<object, object, Swire>;
}
