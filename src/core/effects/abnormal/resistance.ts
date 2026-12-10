import type { State as BattleState } from "../../battle/state.js";
import { assertNonnegativeNumber } from "../../common/assert.js";
import {
    removeAdmissionRestriction,
    setAdmissionRestriction,
    containsDefinition,
    forHost,
    hasStack,
    removeRateContribution,
    setRateContribution,
    type Definition,
    type Effect,
    type HostRef,
    type RateRule,
} from "../../effect/index.js";
import type { Unit } from "../../unit/unit.js";
import { dispatch, key, type Hook } from "../../hook.js";
import type { Ref } from "../../common/ref.js";

import { purify, isEffectiveEffect } from "./rules.js";

const ORDINARY = "status/resistance";
const ABNORMAL = "status/abnormal-resistance";

export interface ResistanceState {
    readonly ratio: number;
}

export interface AbnormalResistanceState {
    readonly mechanisms: readonly string[];
    readonly ratio: number;
}

export type ResistanceDefinition = Definition<ResistanceState, Unit>;

export type ResistanceEffect = Effect<ResistanceState, Unit>;

export type AbnormalResistanceDefinition = Definition<AbnormalResistanceState, Unit>;

export type AbnormalResistanceEffect = Effect<AbnormalResistanceState, Unit>;

export interface Resistance {
    // A zero-ratio ordinary provider still counts as a present provider.
    readonly ordinary: number | null;
    readonly abnormal: number;
}

function isOrdinary(self: Effect): self is ResistanceEffect {
    return self.definition.id === ORDINARY;
}

function isAbnormal(self: Effect): self is AbnormalResistanceEffect {
    return self.definition.id === ABNORMAL;
}

export function resolveResistance(
    battle: BattleState,
    host: HostRef,
    definition: Effect["definition"],
): Resistance {
    let ordinary: number | null = null;
    const abnormal = new Map<string, number>();

    for (const self of forHost(battle, host)) {
        if (
            (self.definition.id !== ORDINARY && self.definition.id !== ABNORMAL) ||
            !isEffectiveEffect(battle, self)
        ) {
            continue;
        }
        if (isOrdinary(self)) {
            ordinary = Math.max(ordinary ?? 0, self.state.ratio);
        } else if (isAbnormal(self)) {
            const ratio = self.state.ratio * (hasStack(self) ? self.stackCount : 1);

            for (const mechanism of self.state.mechanisms) {
                if (containsDefinition(definition, mechanism)) {
                    abnormal.set(mechanism, (abnormal.get(mechanism) ?? 0) + ratio);
                }
            }
        }
    }

    return { ordinary, abnormal: Math.max(0, ...abnormal.values()) };
}

export function remainingResistance(ratios: Resistance): number {
    return Math.max(0.001, (1 - (ratios.ordinary ?? 0)) * (1 - ratios.abnormal));
}

const rateRule: RateRule = {
    applies: (_battle, target) =>
        target.componentOf === null &&
        target.resistable &&
        (target.expiration.type === "DURATION" || target.definition.tickClock === "HOST"),
    factor: (battle, target) =>
        1 / remainingResistance(resolveResistance(battle, target.ref.host, target.definition)),
};

// Ordinary START is observed before the new provider contributes; an ENABLED
// notification sees the current active providers (including the new one).
export type Acquisition = "ORDINARY_START" | "ENABLED";

export const acquired = key<Hook<Acquisition, void>, Unit>("statusResistance.acquired");

function notify(battle: BattleState, host: Ref<Unit>, acquisition: Acquisition): BattleState {
    return dispatch(battle, acquisition, undefined, {
        candidates: (current) => host.get(current)?.hooks.get(acquired) ?? [],
        find: (current, id) => host.get(current)?.hooks.find(acquired, id),
        stop: (current) => host.get(current)?.lifecycle !== "ACTIVE",
    }).state;
}

function enable(battle: BattleState, self: Effect<object, Unit>): BattleState {
    battle = setRateContribution(battle, self.ref.host, {
        id: `@effect/${self.id}/resistance`,
        group: { id: "@status/resistance", priority: 0 },
        value: rateRule,
    });

    return notify(battle, self.ref.host, "ENABLED");
}

function disable(battle: BattleState, self: Effect<object, Unit>): BattleState {
    return removeRateContribution(battle, self.ref.host, `@effect/${self.id}/resistance`);
}

export function resistance(ratio: number): ResistanceDefinition {
    assertNonnegativeNumber(ratio, "status resistance ratio");

    if (ratio > 1) {
        throw new RangeError("status resistance ratio must be at most 1");
    }

    return {
        id: ORDINARY,
        group: { id: ORDINARY, type: "DEFAULT", priority: ratio },
        initialize: () => ({ ratio }),
        onInstall: (battle, self) => notify(battle, self.ref.host, "ORDINARY_START"),
        onEnable: enable,
        onDisable: disable,
    };
}

export function abnormalResistance(
    mechanism: Pick<Definition, "id"> | readonly Pick<Definition, "id">[],
    ratio: number,
): AbnormalResistanceDefinition {
    assertNonnegativeNumber(ratio, "abnormal resistance ratio");

    const definitions = "id" in mechanism ? [mechanism] : mechanism;
    const mechanisms = [...new Set(definitions.map((definition) => definition.id))];

    return {
        id: ABNORMAL,
        group: null,
        initialize: () => ({ mechanisms, ratio }),
        onEnable: enable,
        onDisable: disable,
    };
}

export type ResistablePurificationDefinition = Definition<object, Unit>;

export const resistablePurification: ResistablePurificationDefinition = {
    id: "purification/status-resistable",
    group: null,
    initialize: () => ({}),
    onInstall: (battle, self) =>
        purify(
            battle,
            self.ref.host,
            (effect) => effect.resistable,
            () => true,
        ),
};

// The explicit purification program and the persistent admission denial are
// different mechanisms; the latter does not clear existing instances.
export type ResistableAntiDefinition = Definition<object, Unit>;

export const resistableAnti: ResistableAntiDefinition = {
    id: "anti/status-resistable",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        setAdmissionRestriction(battle, self.ref.host, {
            id: `@effect/${self.id}/anti-resistable`,
            group: null,
            value: { allows: (_battle, { resistable }) => !resistable },
        }),
    onDisable: (battle, self) =>
        removeAdmissionRestriction(battle, self.ref.host, `@effect/${self.id}/anti-resistable`),
};
