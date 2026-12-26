import {
    initialDeploymentEffect,
    type InitialDeploymentEffect,
} from "../../../../../core/battle/index.js";
import type { Deployment } from "../../../../../core/battle/deployment/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import type { Definition } from "../../../../../core/effect/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, optional } from "../../../../../core/unit/index.js";
import { alliedGroup, removeRosterBonus, setRosterBonus } from "../../../common/roster.js";
import type { Parameters } from "./parameters.js";

function predator({
    attack,
    maxHp,
}: NonNullable<Parameters["abyssal"]>): Definition<object, Deployment> {
    const id = "skadi/abyssal-predator";
    const abyssal = alliedGroup("abyssal");

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const registration = `@effect/${self.id}/predator`;

            return setRosterBonus(battle, self.ref.host, registration, abyssal, (key) =>
                compose(
                    optional(
                        offense.hasOffense,
                        offense.setAttackContribution({
                            id: key,
                            group: { id, priority: attack },
                            value: [modifier({ multiplier: attack })],
                        }),
                    ),
                    optional(
                        vitality.hasVitality,
                        vitality.setMaxHpContribution({
                            id: key,
                            group: { id, priority: maxHp },
                            value: [modifier({ multiplier: maxHp })],
                        }),
                    ),
                ),
            );
        },
        onDisable(battle, self) {
            const registration = `@effect/${self.id}/predator`;

            return removeRosterBonus(battle, self.ref.host, registration, (key) =>
                compose(
                    optional(offense.hasOffense, offense.removeAttackContribution(key)),
                    optional(vitality.hasVitality, vitality.removeMaxHpContribution(key)),
                ),
            );
        },
    };
}

export function createRosterEffects({ abyssal }: Parameters): readonly InitialDeploymentEffect[] {
    return abyssal === null
        ? []
        : [
              initialDeploymentEffect({
                  definition: predator(abyssal),
                  resistable: false,
                  durable: false,
                  enabled: true,
                  expiration: { type: "INFINITE" },
              }),
          ];
}
