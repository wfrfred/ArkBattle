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

export type WeakenDefinition = Definition<object, Unit & offense.Offense>;

export interface EncourageParameters {
    readonly ratio: number;
    readonly sampledAmount: number;
}

export type EncourageAttackDefinition = Definition<object, Unit & offense.Offense>;

export type EncourageDefenseDefinition = Definition<object, Unit & vitality.Vitality>;

export type EncourageMaxHpDefinition = Definition<object, Unit & vitality.Vitality>;

export type EncourageImmunityDefinition = Definition<object, Unit>;

export type MassLossDefinition = Definition<object, Unit & Shiftable>;

export type PeakPerformanceAttackDefinition = Definition<object, Unit & offense.Offense>;

export type PeakPerformanceAttackSpeedDefinition = Definition<
    object,
    Unit & action.ActionCapability
>;

export type StealAttackTargetDefinition = Definition<object, Unit & offense.Offense>;

export type StealDefenseTargetDefinition = Definition<object, Unit & vitality.Vitality>;

export type StealMaxHpTargetDefinition = Definition<object, Unit & vitality.Vitality>;

export type StealAttackSpeedTargetDefinition = Definition<object, Unit & action.ActionCapability>;

export type SpRecoverDefinition = Definition<object, Unit & skill.SkillCapability>;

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

function encouragePriority(ratio: number): number {
    assertNonnegativeNumber(ratio, "encourage ratio");

    return Math.trunc(ratio * 1000);
}

export function weaken(ratio: number): WeakenDefinition {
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

export function encourageAttack({
    ratio,
    sampledAmount,
}: EncourageParameters): EncourageAttackDefinition {
    assertNonnegativeNumber(sampledAmount, "attack encourage sampled amount");

    return competingAttribute(
        "attribute/encourage/attack",
        encouragePriority(ratio),
        modifier({ finalAddition: sampledAmount }),
        offense.setAttackContribution,
        offense.removeAttackContribution,
    );
}

export function encourageDefense({
    ratio,
    sampledAmount,
}: EncourageParameters): EncourageDefenseDefinition {
    assertNonnegativeNumber(sampledAmount, "defense encourage sampled amount");

    return competingAttribute(
        "attribute/encourage/defense",
        encouragePriority(ratio),
        modifier({ finalAddition: sampledAmount }),
        (entry) => vitality.setContribution("defense", entry),
        (id) => vitality.removeContribution("defense", id),
    );
}

export function encourageMaxHp({
    ratio,
    sampledAmount,
}: EncourageParameters): EncourageMaxHpDefinition {
    assertNonnegativeNumber(sampledAmount, "maximum HP encourage sampled amount");

    return competingAttribute(
        "attribute/encourage/max-hp",
        encouragePriority(ratio),
        modifier({ finalAddition: sampledAmount }),
        vitality.setMaxHpContribution,
        vitality.removeMaxHpContribution,
    );
}

export const encourageImmunity: EncourageImmunityDefinition = {
    id: "attribute/encourage-immunity",
    group: null,
    initialize: () => ({}),
};

export function isEncourageImmune(battle: BattleState, host: Ref<Unit>): boolean {
    return hasEffectiveEffect(battle, host, encourageImmunity);
}

export const massLoss: MassLossDefinition = competingAttribute(
    "attribute/mass-loss",
    0,
    modifier({ addition: -1 }),
    shiftable.setMassLevelContribution,
    shiftable.removeMassLevelContribution,
);

export function peakPerformanceAttack(ratio: number): PeakPerformanceAttackDefinition {
    assertNonnegativeNumber(ratio, "peak performance attack bonus");

    return competingAttribute(
        "attribute/peak-performance/attack",
        ratio,
        modifier({ multiplier: ratio }),
        offense.setAttackContribution,
        offense.removeAttackContribution,
    );
}

export function peakPerformanceAttackSpeed(amount: number): PeakPerformanceAttackSpeedDefinition {
    assertNonnegativeNumber(amount, "peak performance attack speed bonus");

    return competingAttribute(
        "attribute/peak-performance/attack-speed",
        amount,
        modifier({ addition: amount }),
        action.setSpeedContribution,
        action.removeSpeedContribution,
    );
}

export function stealAttackTarget(amount: number): StealAttackTargetDefinition {
    assertNonnegativeNumber(amount, "attack steal amount");

    return competingAttribute(
        "attribute/steal-target/attack",
        amount,
        modifier({ finalAddition: -amount }),
        offense.setAttackContribution,
        offense.removeAttackContribution,
    );
}

export function stealDefenseTarget(amount: number): StealDefenseTargetDefinition {
    assertNonnegativeNumber(amount, "defense steal amount");

    return competingAttribute(
        "attribute/steal-target/defense",
        amount,
        modifier({ finalAddition: -amount }),
        (entry) => vitality.setContribution("defense", entry),
        (id) => vitality.removeContribution("defense", id),
    );
}

export function stealMaxHpTarget(amount: number): StealMaxHpTargetDefinition {
    assertNonnegativeNumber(amount, "maximum HP steal amount");

    return competingAttribute(
        "attribute/steal-target/max-hp",
        amount,
        modifier({ finalAddition: -amount }),
        vitality.setMaxHpContribution,
        vitality.removeMaxHpContribution,
    );
}

export function stealAttackSpeedTarget(amount: number): StealAttackSpeedTargetDefinition {
    assertNonnegativeNumber(amount, "attack speed steal amount");

    return competingAttribute(
        "attribute/steal-target/attack-speed",
        amount,
        modifier({ finalAddition: -amount }),
        action.setSpeedContribution,
        action.removeSpeedContribution,
    );
}

export function spRecover(amount: number): SpRecoverDefinition {
    assertNonnegativeNumber(amount, "SP recovery speed bonus");

    return competingAttribute(
        "attribute/sp-recover",
        amount,
        modifier({ addition: amount }),
        (entry) => skill.setSpContribution("recoverySpeed", entry),
        (id) => skill.removeSpContribution("recoverySpeed", id),
    );
}
