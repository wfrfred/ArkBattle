import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { disarm } from "../../../../../core/effects/control.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as targetable from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update, ref, setHook, removeHook } from "../../../../../core/unit/index.js";
import type { Bubble } from "./unit.js";
import type { Parameters } from "./parameters.js";
import { reflection } from "./effect.js";

export function createSkill(skill: Parameters["skill"]): skills.Definition<object, object, Bubble> {
    const { id, sp, trigger, cost, durationTicks, defense, reflect } = skill;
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
                if (reflect === null) {
                    return update(state, host, bonus);
                }

                state = update(
                    state,
                    host,
                    compose(
                        bonus,
                        compose(
                            targetable.setTauntContribution({
                                id,
                                group: null,
                                value: [modifier({ addition: reflect.taunt })],
                            }),
                            setHook(receiving, reflection(id, reflect.scale)),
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
                    reflect === null
                        ? clear
                        : compose(
                              clear,
                              compose(
                                  targetable.removeTauntContribution(id),
                                  removeHook(receiving, id),
                              ),
                          ),
                ),
        },
    };
}
