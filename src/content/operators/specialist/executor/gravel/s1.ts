import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Definition } from "../../../../../core/effect/index.js";
import { remainingTime } from "../../../../../core/effect/expiration.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import { passive, timedEffect } from "./deployment-skill.js";
import type { Parameters } from "./parameters.js";

function fadingDefense(
    scale: number,
    durationTicks: number,
): Definition<object, Unit & vitality.Vitality> {
    const id = "gravel/shadow-strike";

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const identity = ref(self);

            return update(
                battle,
                self.ref.host,
                vitality.setContribution("defense", {
                    id,
                    group: null,
                    value: (state) => {
                        const current = identity.get(state);
                        if (current?.lifecycle !== "ACTIVE") {
                            return [];
                        }

                        return [
                            modifier({
                                multiplier:
                                    (scale * remainingTime(current.expiration, state.tick)) /
                                    durationTicks,
                            }),
                        ];
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, vitality.removeContribution("defense", id)),
    };
}

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return passive(
        skill.id,
        timedEffect(fadingDefense(skill.ratio, skill.durationTicks), skill.durationTicks),
    );
}
