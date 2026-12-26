import {
    initialDeploymentEffect,
    type InitialDeploymentEffect,
} from "../../../../../core/battle/index.js";
import { dp, type Deployment } from "../../../../../core/battle/deployment/index.js";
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
}: NonNullable<Parameters["scheduling"]>): Definition<object, Deployment> {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const key = `@effect/${self.id}/scheduling`;
            const deployment = self.ref.host;
            battle = dp.setMinContribution(battle, deployment, {
                id: key,
                group: { id, priority: -minimumChange },
                value: modifier({ addition: minimumChange }),
            });

            return setRosterBonus(battle, deployment, key, alliedGroup("rhodes"), (bonusId) =>
                optional(
                    offense.hasOffense,
                    offense.setAttackContribution({
                        id: bonusId,
                        group: { id, priority: attack },
                        value: [modifier({ multiplier: attack })],
                    }),
                ),
            );
        },
        onDisable(battle, self) {
            const key = `@effect/${self.id}/scheduling`;
            battle = removeRosterBonus(battle, self.ref.host, key, (bonusId) =>
                optional(offense.hasOffense, offense.removeAttackContribution(bonusId)),
            );

            return dp.removeMinContribution(battle, self.ref.host, key);
        },
    };
}

export function createRosterEffects(parameters: Parameters): readonly InitialDeploymentEffect[] {
    return parameters.scheduling === null
        ? []
        : [
              initialDeploymentEffect({
                  definition: scheduling(parameters.scheduling),
                  expiration: { type: "INFINITE" },
                  enabled: true,
                  durable: false,
                  resistable: false,
              }),
          ];
}
