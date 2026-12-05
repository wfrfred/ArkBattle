import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as modifier from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import * as control from "../../../../../core/effects/abnormal/index.js";
import {
    hasLocomotion,
    setSpeedContribution,
    removeSpeedContribution,
    type Locomotion,
} from "../../../../../core/unit/capability/locomotion/index.js";
import { isAlive, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export interface HitEffects {
    readonly slow: boolean;
    readonly bind: boolean;
    readonly cold: boolean;
}

export function applyEffects(parameters: Parameters) {
    const { skill, cold } = parameters;
    const slow: Definition<object, Unit & Locomotion> = {
        id: `frostleaf/slow/${skill.id}`,
        group: { id: `frostleaf/slow/${skill.id}`, type: "DEFAULT", priority: -skill.moveSpeed },
        initialize: () => ({}),
        onEnable: (state, self) =>
            update(
                state,
                self.ref.host,
                setSpeedContribution({
                    id: `frostleaf/slow/${self.id}`,
                    group: null,
                    value: [modifier.create({ finalScaler: 1 + skill.moveSpeed })],
                }),
            ),
        onDisable: (state, self) =>
            update(state, self.ref.host, removeSpeedContribution(`frostleaf/slow/${self.id}`)),
    };

    const applyCold =
        cold === null
            ? (state: BattleState) => state
            : (state: BattleState, source: Ref<Unit> | null, target: Ref<Unit & Vitality>) =>
                  control.applyColdForEnemy(state, target, source, cold.durationTicks);

    return (
        state: BattleState,
        source: Ref<Unit> | null,
        target: Ref<Unit & Vitality>,
        effects: HitEffects,
    ) => {
        const unit = target.get(state);
        if (unit?.lifecycle !== "ACTIVE" || !isAlive(unit)) {
            return state;
        }

        const options = {
            source,
            scopes: [],
            resistable: false,
            expiration: { type: "DEADLINE" as const, tick: state.tick + skill.debuffTicks },
            enabled: true,
        };
        if (effects.slow && hasLocomotion(unit)) {
            state = install(state, ref(unit), slow, options).state;
        }
        if (effects.bind && target.get(state)?.lifecycle === "ACTIVE") {
            state = install(state, target, control.bind, options).state;
        }
        if (effects.cold && target.get(state)?.lifecycle === "ACTIVE") {
            state = applyCold(state, source, target);
        }

        return state;
    };
}
