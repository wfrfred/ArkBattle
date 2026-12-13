import { initialEffect, type InitialEffect } from "../../../../../core/battle/index.js";
import { dp } from "../../../../../core/battle/deployment/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition } from "../../../../../core/effect/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { optional } from "../../../../../core/unit/index.js";
import { alliedGroup, removeRosterBonus, setRosterBonus } from "../../../common/roster.js";
import type { Parameters } from "./parameters.js";

const id = "closure/extreme-scheduling";

function scheduling({
    minimumChange,
    attack,
}: NonNullable<Parameters["scheduling"]>): Definition<object, null> {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const key = `@effect/${self.id}/scheduling`;
            battle = dp.setMinContribution(battle, {
                id: key,
                group: { id, priority: -minimumChange },
                value: modifier({ addition: minimumChange }),
            });

            return setRosterBonus(battle, key, alliedGroup("rhodes"), (contributionId) =>
                optional(
                    offense.hasOffense,
                    offense.setAttackContribution({
                        id: contributionId,
                        group: { id, priority: attack },
                        value: [modifier({ multiplier: attack })],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const key = `@effect/${self.id}/scheduling`;
            battle = removeRosterBonus(battle, key, (contributionId) =>
                optional(offense.hasOffense, offense.removeAttackContribution(contributionId)),
            );

            return dp.removeMinContribution(battle, key);
        },
    };
}

export function createRosterEffects(parameters: Parameters): readonly InitialEffect[] {
    return parameters.scheduling === null
        ? []
        : [
              initialEffect({
                  definition: scheduling(parameters.scheduling),
                  expiration: { type: "INFINITE" },
                  enabled: true,
                  durable: false,
                  resistable: false,
              }),
          ];
}
