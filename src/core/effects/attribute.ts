import type { State as BattleState } from "../battle/state.js";
import { assert, assertNonnegativeNumber } from "../common/assert.js";
import type { Contribution } from "../common/contribution.js";
import { create as modifier, type Modifier } from "../common/modifier.js";
import type { Ref } from "../common/ref.js";
import type { Definition } from "../effect/index.js";
import * as action from "../unit/capability/action/index.js";
import * as offense from "../unit/capability/offense/index.js";
import { shiftable, type Shiftable } from "../unit/capability/shifting/index.js";
import * as skill from "../unit/capability/skill/index.js";
import * as vitality from "../unit/capability/vitality/index.js";
import { update, type Change, type Unit } from "../unit/index.js";
import { hasEffectiveEffect } from "./abnormal/rules.js";

export function weaken(ratio: number): Definition<object, Unit & offense.Offense> {
    assert(
        Number.isFinite(ratio) && ratio >= 0 && ratio <= 1,
        "weaken ratio must be in [0, 1]",
        RangeError,
    );

    return {
        id: "attribute/weaken",
        group: { id: "attribute/weaken", type: "DEFAULT", priority: ratio },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `@effect/${self.id}/attack`,
                    group: null,
                    value: [modifier({ finalScaler: 1 - ratio })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    };
}

function competingAttribute<H extends Unit>(
    id: string,
    priority: number,
    value: Modifier,
    set: (entry: Contribution<readonly Modifier[]>) => Change<H>,
    remove: (id: string) => Change<H>,
): Definition<object, H> {
    return {
        id,
        group: { id, type: "DEFAULT", priority },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                set({ id: `@effect/${self.id}/attribute`, group: null, value: [value] }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, remove(`@effect/${self.id}/attribute`)),
    };
}

export function encourageAttack(amount: number): Definition<object, Unit & offense.Offense> {
    assertNonnegativeNumber(amount, "attack encourage amount");

    return competingAttribute(
        "attribute/encourage/attack",
        amount,
        modifier({ finalAddition: amount }),
        offense.setAttackContribution,
        offense.removeAttackContribution,
    );
}

export function encourageDefense(amount: number): Definition<object, Unit & vitality.Vitality> {
    assertNonnegativeNumber(amount, "defense encourage amount");

    return competingAttribute(
        "attribute/encourage/defense",
        amount,
        modifier({ finalAddition: amount }),
        (entry) => vitality.setContribution("defense", entry),
        (id) => vitality.removeContribution("defense", id),
    );
}

export function encourageMaxHp(amount: number): Definition<object, Unit & vitality.Vitality> {
    assertNonnegativeNumber(amount, "maximum HP encourage amount");

    return competingAttribute(
        "attribute/encourage/max-hp",
        amount,
        modifier({ finalAddition: amount }),
        vitality.setMaxHpContribution,
        vitality.removeMaxHpContribution,
    );
}

export const encourageImmunity: Definition<object, Unit> = {
    id: "attribute/encourage-immunity",
    group: null,
    initialize: () => ({}),
};

export function isEncourageImmune(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, encourageImmunity);
}

export const massLoss: Definition<object, Unit & Shiftable> = competingAttribute(
    "attribute/mass-loss",
    0,
    modifier({ addition: -1 }),
    shiftable.setMassLevelContribution,
    shiftable.removeMassLevelContribution,
);

export function peakPerformanceAttack(ratio: number): Definition<object, Unit & offense.Offense> {
    assertNonnegativeNumber(ratio, "peak performance attack bonus");

    return competingAttribute(
        "attribute/peak-performance/attack",
        ratio,
        modifier({ multiplier: ratio }),
        offense.setAttackContribution,
        offense.removeAttackContribution,
    );
}

export function peakPerformanceAttackSpeed(
    amount: number,
): Definition<object, Unit & action.ActionCapability> {
    assertNonnegativeNumber(amount, "peak performance attack speed bonus");

    return competingAttribute(
        "attribute/peak-performance/attack-speed",
        amount,
        modifier({ addition: amount }),
        action.setSpeedContribution,
        action.removeSpeedContribution,
    );
}

export function spRecover(amount: number): Definition<object, Unit & skill.SkillCapability> {
    assertNonnegativeNumber(amount, "SP recovery speed bonus");

    return competingAttribute(
        "attribute/sp-recover",
        amount,
        modifier({ addition: amount }),
        (entry) => skill.setSpContribution("recoverySpeed", entry),
        (id) => skill.removeSpContribution("recoverySpeed", id),
    );
}
