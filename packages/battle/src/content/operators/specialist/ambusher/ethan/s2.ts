import { create as modifier } from "../../../../../core/common/modifier.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Parameters } from "./parameters.js";
import { createNormal } from "./attack.js";
import { bindAttachment } from "./talent.js";
import type { Ethan } from "./unit.js";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    talent: Parameters["talent"],
) {
    const attachments =
        talent === null
            ? []
            : [
                  bindAttachment(
                      talent,
                      (source) =>
                          talent.chance *
                          (source.skill.activation?.lifecycle === "ACTIVE" ? skill.talentScale : 1),
                  ),
              ];
    const action = createNormal(attachments);
    const { id, sp, cost, durationTicks, attackBonus } = skill;
    const bonus = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: attackBonus })],
    });
    const clear = offense.removeAttackContribution(id);

    const definition: Definition<object, object, Ethan> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host) {
                battle = update(battle, host, bonus);

                return resetAttack(battle, host, "normal-attack");
            },
            onEnd(battle, host) {
                battle = resetAttack(battle, host, "normal-attack");

                return update(battle, host, clear);
            },
        },
    };

    return { action, skill: definition };
}
