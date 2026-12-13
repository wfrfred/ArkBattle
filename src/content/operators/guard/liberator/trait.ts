import type { State as BattleState } from "../../../../core/battle/index.js";
import { search } from "../../../../core/battle/blocking/index.js";
import type { UnitInitHook } from "../../../../core/battle/deployment/deck/card/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import * as timer from "../../../../core/common/timer.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import { blocker } from "../../../../core/unit/capability/blocking/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../core/unit/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import type { Talent } from "../../common/parameters/talent.js";
import type { Operator } from "../../common/unit.js";

export interface Charge {
    readonly stacks: number;
    readonly timer: timer.PeriodicTimer;
}

const id = "liberator/charge";
const idle = blocker.setCapacityContribution({
    id: "liberator/idle",
    group: null,
    value: [{ type: "ZERO" }],
});

export const initialBlock: UnitInitHook = {
    id: "liberator/idle",
    priority: 0,
    invoke: (battle, self) => ({
        state: blocker.hasBlocker(self) ? update(battle, ref(self), idle) : battle,
        value: undefined,
    }),
};

export function resolveCharge(trait: Blackboard, talents: readonly Talent[]) {
    const maximum = value(trait, "max_stack_cnt");
    const perStack = value(trait, "atk") / maximum;
    const module = talents.find((talent) => talent.key === "10_root");

    return {
        maximum,
        perStack,
        initial: module ? Math.round(value(module.blackboard, "init_atk") / perStack) : 0,
    };
}

export function chargeBonus(amount: number) {
    return offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: amount })],
    });
}

export const clearBonus = offense.removeAttackContribution(id);

export function charging({ maximum, perStack, initial }: ReturnType<typeof resolveCharge>) {
    return {
        initialize: (battle: BattleState) => ({
            state: battle,
            value: { stacks: initial, timer: timer.periodic(TICKS_PER_SECOND) },
        }),
        onEnter(battle, host) {
            battle = update(battle, host, idle);

            return initial > 0 ? update(battle, host, chargeBonus(initial * perStack)) : battle;
        },
        onTick(battle, host, self) {
            const tick = timer.advance(self.state.timer, 1);
            const grow = tick.triggered && self.activation === null && self.state.stacks < maximum;
            const stacks = grow ? self.state.stacks + 1 : self.state.stacks;
            battle = skills.setState(battle, ref(self), { stacks, timer: tick.timer });

            return grow ? update(battle, host, chargeBonus(stacks * perStack)) : battle;
        },
    } satisfies Pick<
        skills.Definition<Charge, object, Operator>,
        "initialize" | "onEnter" | "onTick"
    >;
}

export function clearCharge(battle: BattleState, skill: Ref<skills.Skill<Charge>>) {
    // 清层不重置周期，普通加攻到下一个发布时点才改写。
    return skills.setState(battle, skill, {
        stacks: 0,
        timer: skill.get(battle)!.state.timer,
    });
}

export function engage(battle: BattleState, host: Ref<Operator>) {
    battle = update(battle, host, blocker.removeCapacityContribution("liberator/idle"));

    return search(battle, host);
}

export function disengage(battle: BattleState, host: Ref<Operator>) {
    return update(battle, host, idle);
}
