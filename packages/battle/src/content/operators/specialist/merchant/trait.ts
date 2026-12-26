import { dp } from "../../../../core/battle/deployment/index.js";
import type { State as BattleState } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { deploymentOf } from "../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import {
    entered,
    ref,
    remove,
    setHook,
    tick,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import type { Talent } from "../../common/parameters/talent.js";
import { baseUnit } from "../../common/unit.js";

export function merchant(id: string, parameters: Parameters<typeof baseUnit>[2]) {
    const base = baseUnit(id, { base: "SPECIALIST", sub: "MERCHANT" }, parameters);

    return {
        ...base,
        deployable: { ...base.deployable, refund: { ...base.deployable.refund, rate: 0 } },
    };
}

export function resolve(trait: Blackboard, talents: readonly Talent[]) {
    const growth = talents.find((entry) => entry.key === "10_root")?.blackboard;

    return {
        intervalTicks: secondsToTicks(value(trait, "interval")),
        cost: -value(trait, "cost"),
        growth:
            growth === undefined
                ? null
                : {
                      intervalTicks: secondsToTicks(value(growth, "interval")),
                      attack: value(growth, "atk"),
                      limit: value(growth, "max_stack_cnt"),
                  },
    };
}

export function pay(battle: BattleState, self: Unit, cost: number) {
    const deployment = deploymentOf(self);
    if (deployment === null) {
        return battle;
    }

    const paid = dp.pay(battle, deployment, cost);

    return paid.value ? paid.state : remove(paid.state, ref(self), { reason: "RETREAT" });
}

export function periodic(
    id: string,
    intervalTicks: number,
    apply: (battle: BattleState, self: Unit, cycle: number) => BattleState,
) {
    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            const start = battle.tick;

            return {
                state: update(
                    battle,
                    ref(self),
                    setHook(tick, {
                        id,
                        priority: 0,
                        accepts: (current) =>
                            current.tick > start && (current.tick - start) % intervalTicks === 0,
                        invoke: (current, unit) => ({
                            state: apply(current, unit, (current.tick - start) / intervalTicks),
                            value: undefined,
                        }),
                    }),
                ),
                value: undefined,
            };
        },
    });
}

export function fees({ intervalTicks, cost }: ReturnType<typeof resolve>) {
    return periodic("merchant/fee", intervalTicks, (battle, self) => pay(battle, self, cost));
}

export function growthBonus(growth: ReturnType<typeof resolve>["growth"]) {
    if (growth === null) {
        return Hooks.empty();
    }

    const id = "merchant/growth";

    return periodic(id, growth.intervalTicks, (battle, self, cycle) => {
        if (cycle > growth.limit || !offense.hasOffense(self)) {
            return battle;
        }

        return update(
            battle,
            ref(self),
            offense.setAttackContribution({
                id,
                group: null,
                value: [modifier({ multiplier: cycle * growth.attack })],
            }),
        );
    });
}
