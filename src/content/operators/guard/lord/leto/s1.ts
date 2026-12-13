import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { createQuickAttack } from "../../../common/skills.js";
import type { Parameters } from "./parameters.js";
import { attachStudentAura } from "./talent.js";
import type { Leto } from "./unit.js";

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>, talentSpeed: number) {
    const definition = createQuickAttack(skill);
    const attach = attachStudentAura(talentSpeed);

    return {
        ...definition,
        activation: {
            ...definition.activation,
            onStart(battle, host, self, ownSkill) {
                battle = definition.activation.onStart(battle, host);

                return attach(battle, host, self, ownSkill);
            },
        },
    } satisfies Definition<object, object, Leto>;
}
