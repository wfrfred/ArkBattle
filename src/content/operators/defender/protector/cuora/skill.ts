import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { disarm } from "../../../../../core/effects/abnormal/index.js";
import { blocker } from "../../../../../core/unit/capability/blocking/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Cuora } from "./unit.js";

export function createS1(
    skill: Extract<Parameters["skill"], { type: "S1" }>,
): skills.Definition<object, object, Cuora> {
    const { id, sp, cost, durationTicks, defense } = skill;
    const bonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const clear = vitality.removeContribution("defense", id);

    const activation = {
        trigger: "MANUAL" as const,
        startup: null,
        requirement: cost,
        cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "TIME" as const, durationTicks } }),
    };

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            ...activation,
            onStart: (state, host) => update(state, host, bonus),
            onEnd: (state, host) => update(state, host, clear),
        },
    } satisfies skills.Definition<object, object, Cuora>;
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
): skills.Definition<object, object, Cuora> {
    const { id, sp, cost, durationTicks, defense } = skill;
    const bonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const clear = vitality.removeContribution("defense", id);

    const activation = {
        trigger: "MANUAL" as const,
        startup: null,
        requirement: cost,
        cost,
        ignoreRestrictions: [],
        initialize: () => ({ state: {}, duration: { type: "TIME" as const, durationTicks } }),
    };
    const { shell } = skill;

    const start = compose(
        bonus,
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
    );
    const end = compose(
        clear,
        blocker.removeCapacityContribution(id),
        vitality.removeContribution("recoveryRatio", id),
    );

    return {
        id,
        sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            ...activation,
            onStart(state, host, self) {
                state = update(state, host, start);

                return install(state, host, disarm, {
                    source: host,
                    scopes: [ref(self)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            },
            onEnd: (state, host) => update(state, host, end),
        },
    };
}
