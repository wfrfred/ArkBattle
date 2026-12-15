import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition } from "../../../../../core/effect/index.js";
import * as action from "../../../../../core/unit/capability/action/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import { createDirect } from "./attack.js";
import { enemyAura } from "../aura.js";
import { createAuraSkill, sourcePartition } from "./aura.js";
import type { Parameters } from "./parameters.js";

function speedDebuff(
    speed: number,
): Definition<object, Unit & action.ActionCapability & vitality.Vitality> {
    return {
        id: "pramanix/speed-debuff",
        group: {
            id: "pramanix/speed-debuff",
            type: "DEFAULT",
            priority: 0,
            partition: sourcePartition,
        },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.setSpeedContribution({
                    id: `@effect/${self.id}/pramanix/debuff`,
                    group: null,
                    value: [modifier({ addition: speed })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                action.removeSpeedContribution(`@effect/${self.id}/pramanix/debuff`),
            ),
    };
}

export function createS1(
    parameters: Pick<Parameters, "module" | "cold">,
    skill: Extract<Parameters["skill"], { type: "S1" }>,
    normal: string,
) {
    const attack = createDirect(parameters, skill.targets);
    const field = enemyAura(
        "pramanix/speed-field",
        speedDebuff(skill.speed),
        (target): target is Unit & action.ActionCapability & vitality.Vitality =>
            vitality.living(target) && action.hasAction(target),
    );

    return { action: attack, skill: createAuraSkill(skill, field, normal, attack.id) };
}
