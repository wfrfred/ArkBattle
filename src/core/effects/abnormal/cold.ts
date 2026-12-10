import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import type { Restriction } from "../../restriction.js";
import { assertNonnegativeSafeInteger } from "../../common/assert.js";
import * as modifier from "../../common/modifier.js";
import {
    allowsAdmission,
    forHost,
    install,
    reconcile,
    ref,
    remove,
    setExpiration,
    setEnabled,
    setState,
    type Definition,
    type Effect,
} from "../../effect/index.js";
import { duration, fullDuration, refreshTime, type Expiration } from "../../effect/expiration.js";
import { available } from "../../lifetime/index.js";
import * as action from "../../unit/capability/action/capability.js";
import {
    removeSpeedContribution,
    setSpeedContribution,
} from "../../unit/capability/action/attributes.js";
import * as vitality from "../../unit/capability/vitality/index.js";
import { compose, optional, type Change } from "../../unit/change.js";
import { update as updateUnit } from "../../unit/operations.js";
import type { Unit } from "../../unit/unit.js";
import { hasImmunity, setImmunity, removeImmunity, anti, type AntiDefinition } from "./rules.js";
import { controlRestrictions, interruptForEffect } from "./restrictions.js";

export const frozenRestriction: Restriction<unknown> = { allows: () => false };

const coldSpeed: Pick<Definition<object, Unit>, "onEnable" | "onDisable"> = {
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

const coldSpeedDebuff: Definition<object, Unit> = {
    id: "control/cold/for-enemy/speed-debuff",
    group: null,
    initialize: () => ({}),
    ...coldSpeed,
};

const frozenControl = (key: string, enabled: boolean) =>
    controlRestrictions(key, enabled, frozenRestriction);

function frozenWithResistance(key: string, enabled: boolean): Change<Unit> {
    return compose(
        frozenControl(key, enabled),
        optional(
            vitality.hasVitality,
            enabled
                ? vitality.setContribution("resistance", {
                      id: key,
                      group: { id: "@control/frozen", priority: 0 },
                      value: [modifier.create({ addition: -15 })],
                  })
                : vitality.removeContribution("resistance", key),
        ),
    );
}

function createFrozen(
    id: string,
    changes: (key: string, enabled: boolean) => Change<Unit>,
): Definition<object, Unit> {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(state, self) {
            state = updateUnit(state, self.ref.host, changes(`@effect/${self.id}/frozen`, true));
            state = reconcile(state, self.ref.host);

            return interruptForEffect(state, self);
        },
        onDisable(state, self) {
            state = updateUnit(state, self.ref.host, changes(`@effect/${self.id}/frozen`, false));

            return reconcile(state, self.ref.host);
        },
    };
}

export type FrozenDefinition = Definition<object, Unit>;

export const frozenForEnemy: FrozenDefinition = createFrozen(
    "control/frozen/for-enemy",
    frozenWithResistance,
);

export const frozenForAlly: FrozenDefinition = createFrozen(
    "control/frozen/for-ally",
    frozenControl,
);

export interface ColdForEnemyState {
    readonly triggered: boolean;
    readonly derivedFreeze: Ref<Effect> | null;
    readonly speedDebuff: Ref<Effect> | null;
}

export type ColdForEnemyEffect = Effect<ColdForEnemyState, Unit>;

export type ColdForEnemyDefinition = Definition<ColdForEnemyState, Unit>;

function isColdForEnemy(effect: Effect): effect is ColdForEnemyEffect {
    return effect.definition.id === coldForEnemy.id;
}

function live(battle: BattleState, reference: Ref<Effect> | null): reference is Ref<Effect> {
    return reference !== null && available(battle, reference);
}

// Frozen immunity does not recreate an ended speed debuff while its derived freeze survives.
function syncColdSpeed(battle: BattleState, self: ColdForEnemyEffect): BattleState {
    const reference = ref(self);
    if (self.lifecycle !== "ACTIVE" || !available(battle, reference)) {
        return battle;
    }

    const { derivedFreeze, speedDebuff } = self.state;
    if (
        hasImmunity(battle, self.ref.host, coldImmunity) ||
        (live(battle, derivedFreeze) && derivedFreeze.get(battle)?.lifecycle === "ACTIVE")
    ) {
        return live(battle, speedDebuff) ? remove(battle, speedDebuff, "SUPPRESSED") : battle;
    }
    if (live(battle, derivedFreeze) || live(battle, speedDebuff)) {
        return battle;
    }

    const result = install(battle, self.ref.host, coldSpeedDebuff, {
        source: self.source,
        scopes: [reference],
        expiration: { type: "INFINITE" },
        resistable: false,
        durable: false,
        enabled: true,
    });
    const current = reference.get(result.state);

    return current === undefined || current.lifecycle === "ENDING"
        ? result.state
        : setState(result.state, reference, { ...current.state, speedDebuff: result.value });
}

function syncColdSpeeds(battle: BattleState, host: Ref<Unit>): BattleState {
    for (const candidate of forHost(battle, host).filter(isColdForEnemy)) {
        const current = ref(candidate).get(battle);
        if (current !== undefined) {
            battle = syncColdSpeed(battle, current);
        }
    }

    return battle;
}

function triggerable(effect: ColdForEnemyEffect): boolean {
    return effect.lifecycle === "ACTIVE" && effect.componentOf === null && !effect.state.triggered;
}

function installDerivedFreeze(
    battle: BattleState,
    reference: Ref<ColdForEnemyEffect>,
): BattleState {
    const self = reference.get(battle);
    if (self?.lifecycle !== "ACTIVE" || !available(battle, reference)) {
        return battle;
    }

    const result = install(battle, self.ref.host, frozenForEnemy, {
        source: self.source,
        scopes: [reference],
        expiration: { type: "INFINITE" },
        resistable: true,
        durable: false,
        enabled: true,
    });
    const current = reference.get(result.state);
    if (current === undefined || current.lifecycle === "ENDING") {
        return result.state;
    }

    const next = { ...current.state, derivedFreeze: result.value };
    battle = setState(result.state, reference, next);

    // Interruption can disable the parent before the derived freeze Ref is published.
    if (current.lifecycle !== "ACTIVE" || !available(battle, reference)) {
        return live(battle, result.value) ? setEnabled(battle, result.value, false) : battle;
    }

    return syncColdSpeed(battle, { ...current, state: next });
}

export const coldForEnemy: ColdForEnemyDefinition = {
    id: "control/cold/for-enemy",
    group: null,
    initialize: () => ({ triggered: false, derivedFreeze: null, speedDebuff: null }),
    onEnable(battle, self) {
        if (live(battle, self.state.derivedFreeze)) {
            battle = setEnabled(battle, self.state.derivedFreeze, true);
        }

        const reference = ref(self);
        const current = reference.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            return battle;
        }

        battle = syncColdSpeed(battle, current);
        const refreshed = reference.get(battle);
        if (refreshed === undefined || !triggerable(refreshed)) {
            return battle;
        }

        const other = forHost(battle, current.ref.host)
            .filter(isColdForEnemy)
            .find((candidate) => candidate.ref !== reference && triggerable(candidate));
        if (other === undefined) {
            return battle;
        }

        // A reentrant interruption must not let a new Cold steal either trigger.
        const first = ref(other);
        battle = setState(battle, first, { ...other.state, triggered: true });
        battle = setState(battle, reference, { ...refreshed.state, triggered: true });
        battle = installDerivedFreeze(battle, first);

        return installDerivedFreeze(battle, reference);
    },
    onDisable(battle, self) {
        if (live(battle, self.state.speedDebuff)) {
            battle = remove(battle, self.state.speedDebuff, "SUPPRESSED");
        }

        return live(battle, self.state.derivedFreeze)
            ? setEnabled(battle, self.state.derivedFreeze, false)
            : battle;
    },
};

function activeRoot(battle: BattleState, host: Ref<Unit>, definition: Effect["definition"]) {
    return forHost(battle, host).find(
        (effect) =>
            effect.componentOf === null &&
            effect.lifecycle === "ACTIVE" &&
            effect.definition.id === definition.id &&
            available(battle, ref(effect)),
    );
}

function refreshFromCold(battle: BattleState, existing: Effect, incoming: Effect): BattleState {
    return setExpiration(
        battle,
        ref(existing),
        refreshTime(
            existing.expiration,
            fullDuration(incoming.expiration, battle.tick),
            battle.tick,
        ),
    );
}

function convertColdForAlly(
    battle: BattleState,
    incoming: Effect<object, Unit>,
    freeze: Effect | undefined,
): BattleState {
    const host = incoming.ref.host;
    if (freeze === undefined) {
        battle = install(battle, host, frozenForAlly, {
            source: incoming.source,
            scopes: [],
            expiration: incoming.expiration,
            resistable: incoming.resistable,
            durable: incoming.durable,
            enabled: true,
        }).state;
    } else if (
        allowsAdmission(battle, {
            host,
            source: incoming.source,
            definition: frozenForAlly,
            resistable: incoming.resistable,
        })
    ) {
        battle = refreshFromCold(battle, freeze, incoming);
    }

    // Native FinishBuffsById runs even when Frozen Anti rejects the conversion.
    for (const effect of forHost(battle, host)) {
        if (
            effect.componentOf === null &&
            effect.definition.id === coldForAlly.id &&
            available(battle, ref(effect))
        ) {
            battle = remove(battle, ref(effect), "CONVERTED");
        }
    }

    return battle;
}

export type ColdForAllyDefinition = Definition<object, Unit>;

export const coldForAlly: ColdForAllyDefinition = {
    id: "control/cold/for-ally",
    group: null,
    initialize: () => ({}),
    ...coldSpeed,
    onInstall(battle, self) {
        if (self.componentOf !== null) {
            return battle;
        }

        const host = self.ref.host;
        const previous = activeRoot(battle, host, coldForAlly);
        const freeze = activeRoot(battle, host, frozenForAlly);
        if (
            (previous !== undefined || freeze !== undefined) &&
            !hasImmunity(battle, host, frozenImmunity)
        ) {
            return convertColdForAlly(battle, self, freeze);
        }
        if (previous !== undefined) {
            battle = refreshFromCold(battle, previous, self);

            return remove(battle, ref(self), "OVERRIDDEN");
        }

        return battle;
    },
};

export type ColdImmunityDefinition = Definition<object, Unit>;

export const coldImmunity: ColdImmunityDefinition = {
    id: "immunity/cold",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) => syncColdSpeeds(battle, self.ref.host),
    onDisable: (battle, self) => syncColdSpeeds(battle, self.ref.host),
};

export type FrozenImmunityDefinition = Definition<object, Unit>;

export const frozenImmunity: FrozenImmunityDefinition = {
    id: "immunity/frozen",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        syncColdSpeeds(
            setImmunity(battle, self, [frozenForEnemy.id, frozenForAlly.id]),
            self.ref.host,
        ),
    onDisable: (battle, self) => syncColdSpeeds(removeImmunity(battle, self), self.ref.host),
};

function apply<S extends object>(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
    definition: Definition<S, Unit>,
): BattleState {
    assertNonnegativeSafeInteger(durationTicks, "cold duration ticks");

    if (durationTicks === 0 || target.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const expiration: Expiration = duration(durationTicks);

    return install(battle, target, definition, {
        source,
        scopes: [],
        expiration,
        resistable: true,
        durable: false,
        enabled: true,
    }).state;
}

export function applyColdForEnemy(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
): BattleState {
    return apply(battle, target, source, durationTicks, coldForEnemy);
}

export function applyColdForAlly(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
): BattleState {
    return apply(battle, target, source, durationTicks, coldForAlly);
}

export const coldAnti: AntiDefinition = anti("anti/cold", [coldForEnemy.id, coldForAlly.id]);

export const frozenAnti: AntiDefinition = anti("anti/frozen", [
    frozenForEnemy.id,
    frozenForAlly.id,
]);
