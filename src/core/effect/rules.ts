import type { State as BattleState } from "../battle/state.js";
import type { Ref } from "../common/ref.js";
import type { Unit } from "../unit/unit.js";
import { assertNonnegativeNumber } from "../common/assert.js";
import { resolve, type Contribution } from "../common/contribution.js";
import { allows, type Restriction } from "../restriction.js";
import type { Effect, HostRef } from "./effect.js";
import { product } from "./expiration.js";

export interface AdmissionContext {
    readonly host: HostRef;
    readonly source: Ref<Unit> | null;
    readonly definition: Effect["definition"];
    readonly resistable: boolean;
}

export interface EnableContext {
    readonly self: Effect;
}

export interface RateRule {
    readonly applies: (battle: BattleState, self: Effect) => boolean;
    readonly factor: (battle: BattleState, self: Effect) => number;
}

export interface HostRules {
    readonly admission: readonly Contribution<Restriction<AdmissionContext>>[];
    readonly enable: readonly Contribution<Restriction<EnableContext>>[];
    readonly rate: readonly Contribution<RateRule>[];
}

export function allowsAdmission(battle: BattleState, context: AdmissionContext): boolean {
    const restrictions = battle.effects.rulesForHost(context.host).admission;

    return restrictions.length === 0 || allows(battle, context, restrictions);
}

export function allowsEnable(battle: BattleState, context: EnableContext): boolean {
    const restrictions = battle.effects.rulesForHost(context.self.ref.host).enable;

    return restrictions.length === 0 || allows(battle, context, restrictions);
}

export function durationRate(battle: BattleState, self: Effect): number {
    const expiration = self.expiration;
    if (expiration.type !== "DURATION" || expiration.remaining === 0) {
        return 0;
    }

    const local = expiration.rate.length === 0 ? 1 : product(resolve(expiration.rate));
    if (local === 0) {
        return 0;
    }

    const rates = battle.effects.rulesForHost(self.ref.host).rate;
    if (rates.length === 0) {
        return local;
    }

    const applicable = rates.filter((entry) => entry.value.applies(battle, self));
    const host = resolve(applicable).map((rule) => {
        const factor = rule.factor(battle, self);
        assertNonnegativeNumber(factor, "host duration rate");

        return factor;
    });

    return product([local, ...host]);
}
