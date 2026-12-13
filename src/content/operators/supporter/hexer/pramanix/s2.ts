import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition } from "../../../../../core/effect/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import { createDirect } from "./attack.js";
import { enemyAura } from "../aura.js";
import { createAuraSkill, sourcePartition } from "./aura.js";
import type { Parameters } from "./parameters.js";

function defenseDebuff(
    defense: number,
    resistance: number,
): Definition<object, Unit & vitality.Vitality> {
    return {
        id: "pramanix/defense-debuff",
        group: {
            id: "pramanix/defense-debuff",
            type: "DEFAULT",
            priority: 0,
            partition: sourcePartition,
        },
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/pramanix/debuff`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.setContribution("defense", {
                        id,
                        group: null,
                        value: [modifier({ finalScaler: 1 + defense })],
                    }),
                    vitality.setContribution("resistance", {
                        id,
                        group: null,
                        value: [modifier({ finalScaler: 1 + resistance })],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/pramanix/debuff`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.removeContribution("defense", id),
                    vitality.removeContribution("resistance", id),
                ),
            );
        },
    };
}

export function createS2(
    parameters: Pick<Parameters, "module" | "cold" | "targets">,
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    normal: string,
) {
    const action = createDirect(parameters, parameters.targets);
    const field = enemyAura(
        "pramanix/defense-field",
        defenseDebuff(skill.defense, skill.resistance),
        vitality.living,
    );

    return { action, skill: createAuraSkill(skill, field, normal, action.id) };
}
