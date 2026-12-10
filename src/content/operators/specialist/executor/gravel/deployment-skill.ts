import type { Ref } from "../../../../../core/common/ref.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { duration, install, type Definition } from "../../../../../core/effect/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import type { Gravel } from "./unit.js";

export function timedEffect<S extends object>(
    effect: Definition<S, Unit & Vitality>,
    durationTicks: number,
) {
    return (state: BattleState, host: Ref<Gravel>): BattleState =>
        install(state, host, effect, {
            source: host,
            scopes: [],
            resistable: false,
            durable: false,
            expiration: duration(durationTicks),
            enabled: true,
        }).state;
}

export function passive(
    id: string,
    apply: NonNullable<
        NonNullable<SkillDefinition<object, object, Gravel>["activation"]>["onStart"]
    >,
): SkillDefinition<object, object, Gravel> {
    return {
        id,
        sp: null,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "PASSIVE",
            startup: null,
            requirement: 0,
            cost: 0,
            ignoreRestrictions: [],
            // The deployment cast creates an independently timed buff once.
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 0 } }),
            onStart: apply,
        },
    };
}
