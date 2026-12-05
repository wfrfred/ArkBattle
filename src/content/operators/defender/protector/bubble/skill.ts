import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { disarm } from "../../../../../core/effects/abnormal/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as targetable from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update, ref, setHook, removeHook } from "../../../../../core/unit/index.js";
import type { Bubble } from "./unit.js";
import type { Parameters } from "./parameters.js";
import { reflection } from "./effect.js";

export function createSkill(skill: Parameters["skill"]): skills.Definition<object, object, Bubble> {
    const { id, sp, cost, durationTicks, defense } = skill;
    const bonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const clear = vitality.removeContribution("defense", id);

    const activation = {
        trigger: "MANUAL" as const,
        requirement: cost,
        cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "TIME" as const, durationTicks } }),
    };
    const base = {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            ...activation,
            onStart: (state, host) => update(state, host, bonus),
            onEnd: (state, host) => update(state, host, clear),
        },
    } satisfies skills.Definition<object, object, Bubble>;
    if (skill.type === "S1") {
        return base;
    }

    const { reflect } = skill;

    const start = compose(
        bonus,
        compose(
            targetable.setTauntContribution({
                id,
                group: null,
                value: [modifier({ addition: reflect.taunt })],
            }),
            setHook(receiving, reflection(id, reflect.scale)),
        ),
    );
    const end = compose(
        clear,
        compose(targetable.removeTauntContribution(id), removeHook(receiving, id)),
    );

    return {
        ...base,
        activation: {
            ...activation,
            onStart(state, host, self) {
                state = update(state, host, start);

                return install(state, host, disarm, {
                    source: host,
                    scopes: [ref(self)],
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            },
            onEnd: (state, host) => update(state, host, end),
        },
    };
}
