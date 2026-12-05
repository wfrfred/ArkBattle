import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { resistance } from "../../../../../core/effects/abnormal/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { compose, ref, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { Branch } from "./unit.js";
import type { Parameters } from "./parameters.js";
import type { createNormal, createS2Actions } from "./action.js";

export function createS1({
    id,
    sp,
    cost,
    durationTicks,
    defense,
    resistanceRatio,
}: Extract<Parameters["skill"], { type: "S1" }>) {
    const bonus = vitality.setContribution("defense", {
        id,
        group: null,
        value: [modifier({ multiplier: defense })],
    });
    const clear = vitality.removeContribution("defense", id);
    const protection = resistance(resistanceRatio);

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart(battle, host, self) {
                battle = update(battle, host, bonus);

                return install(battle, host, protection, {
                    source: host,
                    scopes: [ref(self)],
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state;
            },
            onEnd: (battle, host) => update(battle, host, clear),
        },
    } satisfies Definition<object, object, Branch>;
}

export function createS2(
    { id, sp, cost, durationTicks, defense, attack }: Extract<Parameters["skill"], { type: "S2" }>,
    normal: ReturnType<typeof createNormal>,
    { opening }: ReturnType<typeof createS2Actions>,
) {
    const bonus = compose(
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: defense })],
        }),
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: attack })],
        }),
    );
    const clear = compose(
        vitality.removeContribution("defense", id),
        offense.removeAttackContribution(id),
    );

    return {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            requirement: cost,
            cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks } }),
            onStart: (battle, host) => resetAttack(update(battle, host, bonus), host, opening),
            onEnd: (battle, host) => resetAttack(update(battle, host, clear), host, normal),
        },
    } satisfies Definition<object, object, Branch>;
}
