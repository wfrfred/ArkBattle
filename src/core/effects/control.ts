import { update as updateUnit } from "../unit/operations.js";
import type { Restriction } from "../restriction.js";
import type { State as BattleState } from "../battle/state.js";
import { assertNonnegativeSafeInteger } from "../common/assert.js";
import * as modifier from "../common/modifier.js";
import type { Ref } from "../common/ref.js";

import type { Definition, StackDefinition } from "../effect/definition.js";
import {
    forHost,
    install,
    reconcile,
    ref as effectRef,
    remove,
    setExpiration,
    type Effect,
    type StackEffect,
} from "../effect/index.js";
import { remainingTime, refreshTime, type Expiration } from "../effect/expiration.js";
import * as action from "../unit/capability/action/capability.js";
import {
    setSpeedContribution,
    removeSpeedContribution,
} from "../unit/capability/action/attributes.js";
import * as blocker from "../unit/capability/blocking/blocker/blocker.js";
import { hasBlockable } from "../unit/capability/blocking/blockable/blockable.js";
import * as locomotion from "../unit/capability/locomotion/capability.js";
import * as facing from "../unit/capability/facing/capability.js";
import { hasClassification } from "../unit/capability/classification/index.js";
import * as vitality from "../unit/capability/vitality/index.js";

import * as skill from "../unit/capability/skill/capability.js";
import type {
    ActivationRestriction,
    RecoveryRestriction,
} from "../unit/capability/skill/restriction.js";
import { cancelForUnit } from "../unit/capability/action/operations.js";
import { compose, optional, type Change } from "../unit/change.js";
import type { Unit } from "../unit/unit.js";
import * as units from "../unit/query.js";
import { isInvincible } from "./protection.js";

export const stunRestriction: Restriction<unknown> = { allows: () => false };

export const bindRestriction: Restriction<unknown> = { allows: () => false };

export const frozenRestriction: Restriction<unknown> = { allows: () => false };

export const silenceRestriction: ActivationRestriction = {
    allows: (battle, { self }) => !isSilenced(battle, units.ref(self)),
};

export const blockSkillActivationRestriction: ActivationRestriction = { allows: () => false };

export const spRecoveryRestriction: RecoveryRestriction = { allows: () => false };

export const ATTACK_BEHAVIOR = Symbol("attack-behavior");

export const SILENCEABLE = Symbol("silenceable");

export const INTERRUPT_ON_SILENCE = Symbol("interrupt-on-silence");

export const disarmRestriction: action.Restriction = {
    allows: (battle, { self, definition }) =>
        !definition.tags.includes(ATTACK_BEHAVIOR) || !isDisarmed(battle, units.ref(self)),
};

export const trembleRestriction: action.Restriction = {
    allows: (_battle, { self, definition }) =>
        !definition.tags.includes(ATTACK_BEHAVIOR) ||
        !hasBlockable(self) ||
        self.blockable.relation === null,
};

const silenceActionRestriction: action.Restriction = {
    allows: (battle, { self, definition }) =>
        !definition.tags.includes(SILENCEABLE) || !isSilenced(battle, units.ref(self)),
};

export const stun: Definition<object, Unit> = {
    id: "control/stun",
    group: null,
    initialize: () => ({}),
    onEnable(state, self) {
        const id = `@effect/${self.id}/stun`;
        state = updateUnit(state, self.ref.host, restrictions(id, true));

        return interrupt(state, self.ref.host);
    },
    onDisable(state, self) {
        const id = `@effect/${self.id}/stun`;

        return updateUnit(state, self.ref.host, restrictions(id, false));
    },
};

export const disarm: Definition<object, Unit> = {
    id: "control/disarm",
    group: null,
    initialize: () => ({}),
    canEnable: (battle, self) => !isInvincible(battle, self.ref.host),
    onEnable(state, self) {
        const host = self.ref.host;
        state = updateUnit(
            state,
            host,
            optional(
                action.hasAction,
                action.setRestriction({
                    id: `@effect/${self.id}/disarm`,
                    value: disarmRestriction,
                    group: null,
                }),
            ),
        );

        return interrupt(
            state,
            host,
            (battle, { self: current, definition }) =>
                current.lifecycle === "ACTIVE" &&
                isDisarmed(battle, host) &&
                definition.tags.includes(ATTACK_BEHAVIOR),
        );
    },
    onDisable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(action.hasAction, action.removeRestriction(`@effect/${self.id}/disarm`)),
        ),
};

export const tremble: Definition<object, Unit> = {
    id: "control/tremble",
    group: null,
    initialize: () => ({}),
    onEnable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(
                action.hasAction,
                action.setRestriction({
                    id: `@effect/${self.id}/tremble`,
                    value: trembleRestriction,
                    group: null,
                }),
            ),
        ),
    onDisable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(action.hasAction, action.removeRestriction(`@effect/${self.id}/tremble`)),
        ),
};

export const bind: Definition<object, Unit> = {
    id: "control/bind",
    group: null,
    initialize: () => ({}),
    onEnable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(
                locomotion.hasLocomotion,
                locomotion.setRestriction({
                    id: `@effect/${self.id}/bind`,
                    group: null,
                    value: bindRestriction,
                }),
            ),
        ),
    onDisable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(
                locomotion.hasLocomotion,
                locomotion.removeRestriction(`@effect/${self.id}/bind`),
            ),
        ),
};

export const sluggish: Definition<object, Unit> = {
    id: "control/sluggish",
    group: null,
    initialize: () => ({}),
    onEnable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(
                locomotion.hasLocomotion,
                locomotion.setSpeedContribution({
                    id: `@effect/${self.id}/sluggish`,
                    group: { id: "@control/sluggish", priority: 0 },
                    value: [modifier.create({ finalScaler: 0.2 })],
                }),
            ),
        ),
    onDisable: (state, self) =>
        updateUnit(
            state,
            self.ref.host,
            optional(
                locomotion.hasLocomotion,
                locomotion.removeSpeedContribution(`@effect/${self.id}/sluggish`),
            ),
        ),
};

export type ColdMode = "PAIR" | "REFRESH";

function createCold(id: string): Definition<object, Unit> {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (state, self) =>
            updateUnit(
                state,
                self.ref.host,
                optional(
                    action.hasAction,
                    setSpeedContribution({
                        id: `@effect/${self.id}/cold`,
                        group: { id: "@control/cold", priority: 0 },
                        value: [modifier.create({ addition: -30 })],
                    }),
                ),
            ),
        onDisable: (state, self) =>
            updateUnit(
                state,
                self.ref.host,
                optional(action.hasAction, removeSpeedContribution(`@effect/${self.id}/cold`)),
            ),
    };
}

function hasEnemyVitality<U extends Unit>(unit: U): unit is U & vitality.Vitality {
    return (
        vitality.hasVitality(unit) &&
        hasClassification(unit) &&
        unit.definition.classification.side === "ENEMY"
    );
}

function createFrozen(id: string): Definition<object, Unit> {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(state, self) {
            const key = `@effect/${self.id}/frozen`;
            state = updateUnit(
                state,
                self.ref.host,
                compose(
                    restrictions(key, true, frozenRestriction),
                    optional(
                        hasEnemyVitality,
                        vitality.setContribution("resistance", {
                            id: key,
                            group: { id: "@control/frozen", priority: 0 },
                            value: [modifier.create({ addition: -15 })],
                        }),
                    ),
                ),
            );

            return interrupt(state, self.ref.host);
        },
        onDisable(state, self) {
            const key = `@effect/${self.id}/frozen`;

            return updateUnit(
                state,
                self.ref.host,
                compose(
                    restrictions(key, false, frozenRestriction),
                    optional(hasEnemyVitality, vitality.removeContribution("resistance", key)),
                ),
            );
        },
    };
}

export const cold: Readonly<Record<ColdMode, Definition<object, Unit>>> = {
    PAIR: createCold("control/cold/pair"),
    REFRESH: createCold("control/cold/refresh"),
};

export const frozen: Readonly<Record<ColdMode, Definition<object, Unit>>> = {
    PAIR: createFrozen("control/frozen/pair"),
    REFRESH: createFrozen("control/frozen/refresh"),
};

export function applyCold(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
    mode: ColdMode,
): BattleState {
    assertNonnegativeSafeInteger(durationTicks, "cold duration ticks");

    if (durationTicks === 0 || target.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const active = forHost(battle, target).filter((effect) => effect.lifecycle === "ACTIVE");
    if (mode === "REFRESH") {
        const retained = active.find((effect) => effect.definition === frozen.REFRESH);
        if (retained !== undefined) {
            return setExpiration(
                battle,
                effectRef(retained),
                refreshTime(retained.expiration, durationTicks, battle.tick),
            );
        }
    }

    const previous = active.find((effect) => effect.definition === cold[mode]);
    const duration =
        previous !== undefined && mode === "PAIR"
            ? Math.max(durationTicks, remainingTime(previous.expiration, battle.tick))
            : durationTicks;
    const expiration: Expiration =
        duration === Infinity
            ? { type: "INFINITE" }
            : { type: "DEADLINE", tick: battle.tick + Math.ceil(duration) };
    if (previous !== undefined) {
        battle = remove(battle, effectRef(previous), "CONVERTED");
    }

    return install(battle, target, previous === undefined ? cold[mode] : frozen[mode], {
        source,
        scopes: [],
        expiration,
        enabled: true,
    }).state;
}

function hasActiveEffect(
    battle: BattleState,
    host: Ref<Unit>,
    definition: Effect["definition"],
): boolean {
    return forHost(battle, host).some(
        (effect) => effect.lifecycle === "ACTIVE" && effect.definition === definition,
    );
}

export function isSilenced(battle: BattleState, host: Ref<Unit>): boolean {
    return (
        hasActiveEffect(battle, host, silence) && !hasActiveEffect(battle, host, silenceImmunity)
    );
}

function isDisarmed(battle: BattleState, host: Ref<Unit>): boolean {
    return hasActiveEffect(battle, host, disarm) && !isInvincible(battle, host);
}

export function silenceable<S extends object, H extends Unit, Self extends StackEffect<S, H>>(
    definition: StackDefinition<S, H, Self>,
): StackDefinition<S, H, Self>;
export function silenceable<S extends object, H extends Unit, Self extends Effect<S, H>>(
    definition: Definition<S, H, Self>,
): Definition<S, H, Self>;
export function silenceable<S extends object, H extends Unit, Self extends Effect<S, H>>(
    definition: Definition<S, H, Self>,
): Definition<S, H, Self> {
    return {
        ...definition,
        canEnable: (battle, self) =>
            !isSilenced(battle, self.ref.host) && (definition.canEnable?.(battle, self) ?? true),
    };
}

export const silenceImmunity: Definition<object, Unit> = {
    id: "control/silence-immunity",
    group: null,
    initialize: () => ({}),
    onEnable: (state, self) => reconcile(state, self.ref.host),
    onDisable: (state, self) => reconcile(state, self.ref.host),
};

export const silence: Definition<object, Unit> = {
    id: "control/silence",
    group: null,
    initialize: () => ({}),
    canEnable: (battle, self) => !hasActiveEffect(battle, self.ref.host, silenceImmunity),
    onEnable(state, self) {
        const host = self.ref.host;
        const id = `@effect/${self.id}/silence`;
        state = updateUnit(
            state,
            host,
            compose(
                optional(
                    action.hasAction,
                    action.setRestriction({ id, value: silenceActionRestriction, group: null }),
                ),
                optional(
                    skill.hasSkill,
                    skill.setRestriction("activationRestrictions", {
                        id,
                        value: silenceRestriction,
                        group: null,
                    }),
                ),
            ),
        );
        state = reconcile(state, host);

        return interrupt(
            state,
            host,
            (battle, { self: current, definition }) =>
                current.lifecycle === "ACTIVE" &&
                isSilenced(battle, host) &&
                definition.tags.includes(INTERRUPT_ON_SILENCE),
        );
    },
    onDisable(state, self) {
        const host = self.ref.host;
        const id = `@effect/${self.id}/silence`;
        state = updateUnit(
            state,
            host,
            compose(
                optional(action.hasAction, action.removeRestriction(id)),
                optional(skill.hasSkill, skill.removeRestriction("activationRestrictions", id)),
            ),
        );

        return reconcile(state, host);
    },
};

export const blockSkillActivation: Definition<object, Unit> = {
    id: "control/block-skill-activation",
    group: null,
    initialize: () => ({}),
    onEnable(state, self) {
        return updateUnit(
            state,
            self.ref.host,
            optional(
                skill.hasSkill,
                skill.setRestriction("activationRestrictions", {
                    id: `@effect/${self.id}/block-skill-activation`,
                    value: blockSkillActivationRestriction,
                    group: null,
                }),
            ),
        );
    },
    onDisable(state, self) {
        return updateUnit(
            state,
            self.ref.host,
            optional(
                skill.hasSkill,
                skill.removeRestriction(
                    "activationRestrictions",
                    `@effect/${self.id}/block-skill-activation`,
                ),
            ),
        );
    },
};

export const blockSpRecovery: Definition<object, Unit> = {
    id: "control/block-sp-recovery",
    group: null,
    initialize: () => ({}),
    onEnable(state, self) {
        return updateUnit(
            state,
            self.ref.host,
            optional(
                skill.hasSkill,
                skill.setRestriction("recoveryRestrictions", {
                    id: `@effect/${self.id}/sp-recovery`,
                    value: spRecoveryRestriction,
                    group: null,
                }),
            ),
        );
    },
    onDisable(state, self) {
        return updateUnit(
            state,
            self.ref.host,
            optional(
                skill.hasSkill,
                skill.removeRestriction("recoveryRestrictions", `@effect/${self.id}/sp-recovery`),
            ),
        );
    },
};

function interrupt(
    state: BattleState,
    host: Ref<Unit>,
    filter?: (battle: BattleState, context: action.RestrictionContext) => boolean,
): BattleState {
    const unit = host.get(state);

    return unit !== undefined && action.hasAction(unit)
        ? cancelForUnit(state, units.ref(unit), "INTERRUPTED", filter)
        : state;
}

function restrictions(id: string, enabled: boolean, restriction = stunRestriction): Change<Unit> {
    const entry = { id, value: restriction, group: null };

    return [
        optional(
            action.hasAction,
            enabled ? action.setRestriction(entry) : action.removeRestriction(id),
        ),
        optional(
            facing.hasFacing,
            enabled ? facing.setRestriction(entry) : facing.removeRestriction(id),
        ),
        optional(
            locomotion.hasLocomotion,
            enabled ? locomotion.setRestriction(entry) : locomotion.removeRestriction(id),
        ),
        optional(
            skill.hasSkill,
            enabled
                ? skill.setRestriction("activationRestrictions", entry)
                : skill.removeRestriction("activationRestrictions", id),
        ),
        optional(
            blocker.hasBlocker,
            enabled ? blocker.setRestriction(entry) : blocker.removeRestriction(id),
        ),
    ].reduce(compose);
}
