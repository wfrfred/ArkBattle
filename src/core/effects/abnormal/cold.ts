import type { State as BattleState } from "../../battle/state.js";
import type { Ref } from "../../common/ref.js";
import type { Restriction } from "../../restriction.js";
import { assertNonnegativeSafeInteger } from "../../common/assert.js";
import * as modifier from "../../common/modifier.js";
import {
    allowsAdmission,
    forHost,
    install,
    ref,
    remove,
    setExpiration,
    setEnabled,
    setState,
    type Definition,
    type Effect,
} from "../../effect/index.js";
import { fullDuration, refreshTime, type Expiration } from "../../effect/expiration.js";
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
import { hasImmunity, setImmunity, removeImmunity, anti } from "./rules.js";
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

const c2eColdDebuff: Definition<object, Unit> = {
    id: "control/cold/c2e/debuff",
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

            return interruptForEffect(state, self);
        },
        onDisable: (state, self) =>
            updateUnit(state, self.ref.host, changes(`@effect/${self.id}/frozen`, false)),
    };
}

// The same c2e Frozen behavior applies to a direct timed root and to an
// independent infinite root scoped to a particular Cold instance.
export const c2eFrozen = createFrozen("control/frozen/c2e", frozenWithResistance);

export const e2cFrozen = createFrozen("control/frozen/e2c", frozenControl);

interface C2eColdState {
    readonly triggered: boolean;
    readonly holder: Ref<Effect> | null;
    readonly debuff: Ref<Effect> | null;
}

function isC2eCold(effect: Effect): effect is Effect<C2eColdState, Unit> {
    return effect.definition.id === c2eCold.id;
}

function live(battle: BattleState, reference: Ref<Effect> | null): reference is Ref<Effect> {
    return reference !== null && available(battle, reference);
}

// The debuff is created/ended, not toggled by a stateless cold/frozen formula.
// If a Holder exists but FROZEN is immune, preserve whether the debuff was
// already present; once ended it is not recreated while that Holder remains.
function refreshColdOutput(battle: BattleState, self: Effect<C2eColdState, Unit>): BattleState {
    const reference = ref(self);
    if (self.lifecycle !== "ACTIVE" || !available(battle, reference)) {
        return battle;
    }

    const { holder, debuff } = self.state;
    if (
        hasImmunity(battle, self.ref.host, coldImmunity) ||
        (live(battle, holder) && holder.get(battle)?.lifecycle === "ACTIVE")
    ) {
        return live(battle, debuff) ? remove(battle, debuff, "SUPPRESSED") : battle;
    }
    if (live(battle, holder) || live(battle, debuff)) {
        return battle;
    }

    const result = install(battle, self.ref.host, c2eColdDebuff, {
        source: self.source,
        scopes: [reference],
        expiration: { type: "INFINITE" },
        resistable: false,
        enabled: true,
    });
    const current = reference.get(result.state);

    return current === undefined || current.lifecycle === "ENDING"
        ? result.state
        : setState(result.state, reference, { ...current.state, debuff: result.value });
}

function refreshColdOutputs(battle: BattleState, host: Ref<Unit>): BattleState {
    for (const candidate of forHost(battle, host).filter(isC2eCold)) {
        const current = ref(candidate).get(battle);
        if (current !== undefined) {
            battle = refreshColdOutput(battle, current);
        }
    }

    return battle;
}

function triggerable(effect: Effect<C2eColdState, Unit>): boolean {
    return effect.lifecycle === "ACTIVE" && effect.componentOf === null && !effect.state.triggered;
}

function installHolder(
    battle: BattleState,
    reference: Ref<Effect<C2eColdState, Unit>>,
): BattleState {
    const self = reference.get(battle);
    if (self?.lifecycle !== "ACTIVE" || !available(battle, reference)) {
        return battle;
    }

    const result = install(battle, self.ref.host, c2eFrozen, {
        source: self.source,
        scopes: [reference],
        expiration: { type: "INFINITE" },
        resistable: true,
        enabled: true,
    });
    const current = reference.get(result.state);
    if (current === undefined || current.lifecycle === "ENDING") {
        return result.state;
    }

    const next = { ...current.state, holder: result.value };
    battle = setState(result.state, reference, next);

    // Installing a Holder interrupts actions. The parent's output can have
    // been disabled by an interruption callback before it knew this Ref.
    if (current.lifecycle !== "ACTIVE" || !available(battle, reference)) {
        return live(battle, result.value) ? setEnabled(battle, result.value, false) : battle;
    }

    return refreshColdOutput(battle, { ...current, state: next });
}

export const c2eCold: Definition<C2eColdState, Unit> = {
    id: "control/cold/c2e",
    group: null,
    initialize: () => ({ triggered: false, holder: null, debuff: null }),
    onEnable(battle, self) {
        // A manually disabled raw instance does not participate in pairing.
        // Its independently derived output follows that ordinary enablement.
        if (live(battle, self.state.holder)) {
            battle = setEnabled(battle, self.state.holder, true);
        }

        const reference = ref(self);
        const current = reference.get(battle);
        if (current?.lifecycle !== "ACTIVE") {
            return battle;
        }

        battle = refreshColdOutput(battle, current);
        const refreshed = reference.get(battle);
        if (refreshed === undefined || !triggerable(refreshed)) {
            return battle;
        }

        const other = forHost(battle, current.ref.host)
            .filter(isC2eCold)
            .find((candidate) => candidate.ref !== reference && triggerable(candidate));
        if (other === undefined) {
            return battle;
        }

        // Consume the accepted pair before either Holder can trigger a
        // reentrant action cancellation or a new Cold application.
        const first = ref(other);
        battle = setState(battle, first, { ...other.state, triggered: true });
        battle = setState(battle, reference, { ...refreshed.state, triggered: true });
        battle = installHolder(battle, first);

        return installHolder(battle, reference);
    },
    onDisable(battle, self) {
        if (live(battle, self.state.debuff)) {
            battle = remove(battle, self.state.debuff, "SUPPRESSED");
        }

        return live(battle, self.state.holder)
            ? setEnabled(battle, self.state.holder, false)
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

export const e2cCold: Definition<object, Unit> = {
    id: "control/cold/e2c",
    group: null,
    initialize: () => ({}),
    ...coldSpeed,
    onInstall(battle, self) {
        if (self.componentOf !== null) {
            return battle;
        }

        const host = self.ref.host;
        const previous = activeRoot(battle, host, e2cCold);
        const freeze = activeRoot(battle, host, e2cFrozen);
        if (
            (previous !== undefined || freeze !== undefined) &&
            !hasImmunity(battle, host, frozenImmunity)
        ) {
            if (freeze === undefined) {
                battle = install(battle, host, e2cFrozen, {
                    source: self.source,
                    scopes: [],
                    expiration: self.expiration,
                    resistable: self.resistable,
                    enabled: true,
                }).state;
            } else if (
                allowsAdmission(battle, {
                    host,
                    source: self.source,
                    definition: e2cFrozen,
                    resistable: self.resistable,
                })
            ) {
                battle = setExpiration(
                    battle,
                    ref(freeze),
                    refreshTime(
                        freeze.expiration,
                        fullDuration(self.expiration, battle.tick),
                        battle.tick,
                    ),
                );
            }

            // The native creation node proceeds to FinishBuffsById even if
            // Frozen Anti rejects the attempted installation.
            for (const effect of forHost(battle, host)) {
                if (
                    effect.componentOf === null &&
                    effect.definition.id === e2cCold.id &&
                    available(battle, ref(effect))
                ) {
                    battle = remove(battle, ref(effect), "CONVERTED");
                }
            }
        } else if (previous !== undefined) {
            // With Frozen Immune the conversion is skipped; Cold applies its
            // own non-shortening refresh policy.
            battle = setExpiration(
                battle,
                ref(previous),
                refreshTime(
                    previous.expiration,
                    fullDuration(self.expiration, battle.tick),
                    battle.tick,
                ),
            );
            battle = remove(battle, ref(self), "OVERRIDDEN");
        }

        return battle;
    },
};

export const coldImmunity: Definition<object, Unit> = {
    id: "immunity/cold",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) => refreshColdOutputs(battle, self.ref.host),
    onDisable: (battle, self) => refreshColdOutputs(battle, self.ref.host),
};

export const frozenImmunity: Definition<object, Unit> = {
    id: "immunity/frozen",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        refreshColdOutputs(setImmunity(battle, self, [c2eFrozen.id, e2cFrozen.id]), self.ref.host),
    onDisable: (battle, self) => refreshColdOutputs(removeImmunity(battle, self), self.ref.host),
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

    const expiration: Expiration = {
        type: "DURATION",
        duration: durationTicks,
        remaining: durationTicks,
        rate: [],
    };

    return install(battle, target, definition, {
        source,
        scopes: [],
        expiration,
        resistable: true,
        enabled: true,
    }).state;
}

export function applyC2eCold(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
): BattleState {
    return apply(battle, target, source, durationTicks, c2eCold);
}

export function applyE2cCold(
    battle: BattleState,
    target: Ref<Unit>,
    source: Ref<Unit> | null,
    durationTicks: number,
): BattleState {
    return apply(battle, target, source, durationTicks, e2cCold);
}

export const coldAnti = anti("anti/cold", [c2eCold.id, e2cCold.id]);

export const frozenAnti = anti("anti/frozen", [c2eFrozen.id, e2cFrozen.id]);
