import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { disarm } from "../../../../../core/effects/control.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Cuora } from "./unit.js";

export function createSkill(skill: Parameters["skill"]): skills.Definition<object, object, Cuora> {
    const { id, sp, trigger, cost, durationTicks, defense, shell } = skill;
    const bonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const clear = vitality.removeContribution("defense", id);

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger,
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(state, host, self) {
                if (shell === null) {
                    return update(state, host, bonus);
                }

                state = update(
                    state,
                    host,
                    compose(
                        bonus,
                        compose(
                            blocker.setCapacityContribution({
                                id,
                                group: null,
                                value: [{ type: "ADD", value: shell.blockCapacity }],
                            }),
                            vitality.setContribution("recoveryRatio", {
                                id,
                                group: null,
                                value: [modifier({ addition: shell.recoveryRatio })],
                            }),
                        ),
                    ),
                );

                return install(state, host, disarm, {
                    source: host,
                    scopes: [ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            },
            onEnd: (state, host) =>
                update(
                    state,
                    host,
                    shell === null
                        ? clear
                        : compose(
                              clear,
                              compose(
                                  blocker.removeCapacityContribution(id),
                                  vitality.removeContribution("recoveryRatio", id),
                              ),
                          ),
                ),
        },
    };
}
