import type { Ref } from "../../../../../core/common/ref.js";
import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import {
    duration,
    install,
    ref,
    type Definition,
    type Expiration,
} from "../../../../../core/effect/index.js";
import { remainingTime } from "../../../../../core/effect/expiration.js";
import {
    barrier,
    setBarrierAmount,
    type BarrierState,
} from "../../../../../core/effects/protection.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Gravel } from "./unit.js";

function remainingBarrierRatio(
    battle: BattleState,
    expiration: Expiration,
    durationTicks: number,
): number {
    const elapsedSeconds = Math.floor(
        (durationTicks - remainingTime(expiration, battle.tick)) / TICKS_PER_SECOND,
    );

    return Math.max(0, 1 - (elapsedSeconds * TICKS_PER_SECOND) / durationTicks);
}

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

function fadingBarrier(
    amount: number,
    durationTicks: number,
): Definition<BarrierState, Unit & vitality.Vitality> {
    return {
        ...barrier(amount),
        onTick(battle, self, previous) {
            const from = remainingBarrierRatio(battle, previous, durationTicks);
            const to = remainingBarrierRatio(battle, self.expiration, durationTicks);

            return from === to
                ? battle
                : setBarrierAmount(battle, ref(self), (self.state.amount * to) / from);
        },
    };
}

function timedEffect<S extends object>(
    effect: Definition<S, Unit & vitality.Vitality>,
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

function passive(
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

export function createS1(skill: Extract<Parameters["skill"], { type: "S1" }>) {
    return passive(
        skill.id,
        timedEffect(fadingDefense(skill.ratio, skill.durationTicks), skill.durationTicks),
    );
}

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>) {
    return passive(skill.id, (state, host) => {
        const self = host.get(state)!;
        const amount = vitality.resolveMaxHp(self.definition.vitality, self.vitality) * skill.ratio;

        return timedEffect(fadingBarrier(amount, skill.durationTicks), skill.durationTicks)(
            state,
            host,
        );
    });
}
