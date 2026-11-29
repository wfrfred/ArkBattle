import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import {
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

function remainingRatio(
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
    const updateDefense: NonNullable<Definition<object, Unit & vitality.Vitality>["onEnable"]> = (
        battle,
        self,
    ) =>
        update(
            battle,
            self.ref.host,
            vitality.setContribution("defense", {
                id,
                group: null,
                value: [
                    modifier({
                        multiplier: scale * remainingRatio(battle, self.expiration, durationTicks),
                    }),
                ],
            }),
        );

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: updateDefense,
        onTick(battle, self, previous) {
            return remainingRatio(battle, previous, durationTicks) ===
                remainingRatio(battle, self.expiration, durationTicks)
                ? battle
                : updateDefense(battle, self);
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
            const from = remainingRatio(battle, previous, durationTicks);
            const to = remainingRatio(battle, self.expiration, durationTicks);

            return from === to
                ? battle
                : setBarrierAmount(battle, ref(self), (self.state.amount * to) / from);
        },
    };
}

export function createSkill(skill: Parameters["skill"]): SkillDefinition<object, object, Gravel> {
    const { id, durationTicks, effect } = skill;

    return {
        id,
        sp: null,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "PASSIVE",
            requirement: 0,
            cost: 0,
            ignoreRestrictions: [],
            // The deployment cast creates an independently timed buff once.
            initialize: () => ({ state: {}, duration: { type: "TIME", durationTicks: 0 } }),
            onStart(state, host) {
                const self = host.get(state)!;
                const initial = {
                    source: host,
                    scopes: [],
                    expiration: {
                        type: "DURATION" as const,
                        duration: durationTicks,
                        remaining: durationTicks,
                        rate: 1,
                    },
                    enabled: true,
                };
                if (effect.type === "DEFENSE") {
                    return install(state, host, fadingDefense(effect.ratio, durationTicks), initial)
                        .state;
                }

                const amount =
                    vitality.resolveMaxHp(self.definition.vitality, self.vitality) * effect.ratio;

                return install(state, host, fadingBarrier(amount, durationTicks), initial).state;
            },
        },
    };
}
