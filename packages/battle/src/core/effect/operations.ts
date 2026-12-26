import { type State as BattleState, type Result } from "../battle/state.js";
import type { Ref } from "../common/ref.js";
import { replaceIn } from "../common/object.js";
import { assertFiniteNumber, assertNonnegativeSafeInteger } from "../common/assert.js";
import { available, end, type Lifetime } from "../lifetime/index.js";
import { register } from "../lifetime/operations.js";
import {
    isComposite,
    validateComponent,
    validateComposition,
    type BaseDefinition,
    type Definition,
    type StackDefinition,
} from "./definition.js";
import type { Contribution } from "../common/contribution.js";
import * as entries from "../common/collection/entries.js";
import type { Restriction } from "../restriction.js";
import {
    allowsAdmission,
    resolveRate,
    type HostRules,
    type AdmissionContext,
    type EnableContext,
    type RateRule,
} from "./rules.js";
import {
    assertCompatible,
    compareGroupPriority,
    initialStackCount,
    mergeStack,
    validateExpiration,
} from "./group.js";
import {
    type Effect,
    type StackEffect,
    type Initial,
    type StackInitial,
    type HostRef,
    createEffectRef,
    ref as effectRef,
} from "./effect.js";
import { elapse, expired, extendTime, fullDuration, refreshTime } from "./expiration.js";
import { dispatchStarted } from "./hook.js";
import {
    all,
    canActivate,
    componentsOf,
    forGroup,
    forHost,
    hasStack,
    isInstalling,
} from "./query.js";

export function install<S extends object, H extends Lifetime | null>(
    battle: BattleState,
    host: HostRef<H>,
    definition: StackDefinition<S, H>,
    initial: StackInitial,
): Result<Ref<StackEffect<object, H>> | null>;
export function install<S extends object, H extends Lifetime | null>(
    battle: BattleState,
    host: HostRef<H>,
    definition: Definition<S, H>,
    initial: Initial,
): Result<Ref<Effect<object, H>> | null>;
export function install(
    battle: BattleState,
    host: HostRef,
    definition: Effect["definition"],
    initial: Initial | StackInitial,
): Result<Ref<Effect> | null> {
    validateComposition(definition);

    return installInstance(battle, host, definition, initial, null);
}

function installInstance(
    battle: BattleState,
    host: HostRef,
    definition: Effect["definition"],
    initial: Initial | StackInitial,
    componentOf: Ref<Effect> | null,
): Result<Ref<Effect> | null> {
    const { source, scopes, expiration, enabled, resistable, durable } = initial;
    const group = definition.group;
    const stackCount = initialStackCount(group, initial.stackCount);
    const groupPriority = group?.type === "DEFAULT" ? group.priority : 0;
    assertFiniteNumber(groupPriority, "effect group priority");
    validateExpiration(group, expiration, resistable);

    if (typeof durable !== "boolean") {
        throw new TypeError("effect durable must be a boolean");
    }

    if (componentOf !== null) {
        validateComponent(definition);
    }

    if (
        (host !== null && !available(battle, host)) ||
        scopes.some((dependency) => !available(battle, dependency))
    ) {
        return { state: battle, value: null };
    }

    if (
        componentOf === null &&
        !allowsAdmission(battle, { host, source, definition, resistable })
    ) {
        return { state: battle, value: null };
    }

    const partition = group?.partition === undefined ? "SHARED" : group.partition(battle, source);

    if (group !== null) {
        const members = forGroup(battle, host, group.id, partition);
        const retained = members.find(() => true);
        if (retained !== undefined) {
            assertCompatible(retained.definition.group!, group);

            if (
                group.type === "DEFAULT" &&
                ((componentOf !== null && members.some((other) => isComposite(other.definition))) ||
                    (isComposite(definition) &&
                        members.some((other) => other.componentOf !== null)))
            ) {
                throw new TypeError("composite roots and components cannot share a DEFAULT group");
            }
            if (group.type === "UNIQUE") {
                return { state: battle, value: null };
            }
            if (group.type !== "DEFAULT" && retained.resistable !== resistable) {
                throw new TypeError("effect group cannot merge different resistable values");
            }
            if (group.type !== "DEFAULT" && retained.durable !== durable) {
                throw new TypeError("effect group cannot merge different durable values");
            }
            if (hasStack(retained) && initial.stackCount !== undefined) {
                return {
                    state: updateStack(
                        battle,
                        retained,
                        mergeStack(retained, initial, battle.tick),
                    ),
                    value: effectRef(retained),
                };
            }
            if (group.type === "EXTEND" || group.type === "EXTEND_TIME") {
                const amount = fullDuration(expiration, battle.tick);
                const next =
                    group.type === "EXTEND"
                        ? refreshTime(retained.expiration, amount, battle.tick)
                        : extendTime(retained.expiration, amount, battle.tick);

                return {
                    state:
                        next === retained.expiration
                            ? battle
                            : replaceEffect(battle, { ...retained, expiration: next }),
                    value: effectRef(retained),
                };
            }
        }
    }

    const id = battle.execution.nextEffectId;
    const reference = createEffectRef(host);
    const self: Effect = {
        id,
        ref: reference,
        config,
        definition,
        state: definition.initialize(battle),
        source,
        componentOf,
        resistable,
        durable,
        partition,
        groupPriority,
        expiration,
        enabled,
        lifecycle: "INSTALLING",
        ...(stackCount === undefined ? {} : { stackCount }),
    };
    battle = replaceIn(battle, ["execution", "nextEffectId"], id + 1);
    battle = replaceIn(battle, ["effects"], battle.effects.add(self));
    battle = register(battle, reference, host === null ? scopes : [host, ...scopes]);
    battle = (definition as BaseDefinition).onInstall?.(battle, self) ?? battle;

    if (componentOf === null && isInstalling(battle, reference)) {
        battle = dispatchStarted(battle, reference);
    }

    if (isComposite(definition)) {
        for (const component of definition.components) {
            if (!isInstalling(battle, reference)) {
                break;
            }

            battle = installInstance(
                battle,
                host,
                component,
                {
                    source,
                    scopes: [reference],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                },
                reference,
            ).state;
        }
    }
    if (isInstalling(battle, reference)) {
        battle = settleExpiration(battle, reference);
        const latest = reference.get(battle);
        if (latest?.lifecycle === "INSTALLING") {
            battle = replaceEffect(battle, { ...latest, lifecycle: "INACTIVE" });

            if (!expired(latest.expiration, battle.tick)) {
                battle =
                    group?.type === "DEFAULT"
                        ? reconcileGroupActivity(battle, latest)
                        : updateLifecycle(battle, reference);
            }
        }
    }

    return { state: battle, value: reference };
}

export function setState<T extends Effect>(
    battle: BattleState,
    reference: Ref<T>,
    state: NoInfer<T["state"]>,
): BattleState {
    const self = reference.get(battle);
    if (self === undefined) {
        throw new RangeError("unknown effect");
    }

    return state === self.state ? battle : replaceEffect(battle, { ...self, state });
}

export function setExpiration<T extends Effect>(
    battle: BattleState,
    reference: Ref<T>,
    expiration: NoInfer<T["expiration"]>,
): BattleState {
    const self = reference.get(battle);
    if (self === undefined) {
        throw new RangeError("unknown effect");
    }

    validateExpiration(self.definition.group, expiration, self.resistable);

    return self.expiration === expiration ? battle : replaceEffect(battle, { ...self, expiration });
}

export function decreaseStack(
    battle: BattleState,
    reference: Ref<StackEffect>,
    amount: number,
): BattleState {
    assertNonnegativeSafeInteger(amount, "effect stack consumption");
    const self = reference.get(battle);
    if (self === undefined || self.lifecycle === "ENDING" || amount === 0) {
        return battle;
    }

    return amount >= self.stackCount
        ? remove(battle, reference)
        : updateStack(battle, self, { ...self, stackCount: self.stackCount - amount });
}

export function setGroupPriority(
    battle: BattleState,
    reference: Ref<Effect>,
    priority: number,
): BattleState {
    assertFiniteNumber(priority, "effect group priority");
    const self = reference.get(battle);
    if (self === undefined || self.lifecycle === "INSTALLING" || self.lifecycle === "ENDING") {
        return battle;
    }
    if (self.definition.group?.type !== "DEFAULT") {
        throw new TypeError("only DEFAULT effects have a group priority");
    }
    if (self.groupPriority === priority) {
        return battle;
    }

    const next = { ...self, groupPriority: priority };

    return reconcileGroupActivity(replaceEffect(battle, next), next);
}

export function setEnabled(
    battle: BattleState,
    reference: Ref<Effect>,
    enabled: boolean,
): BattleState {
    const self = reference.get(battle);
    if (self === undefined || self.lifecycle === "ENDING" || self.enabled === enabled) {
        return battle;
    }

    battle = replaceEffect(battle, { ...self, enabled });

    return updateLifecycle(battle, reference);
}

export function reconcile(battle: BattleState, host: HostRef): BattleState {
    if (host !== null && !available(battle, host)) {
        return battle;
    }

    return reconcileActivity(battle, forHost(battle, host));
}

function updateHostRules<K extends keyof HostRules>(
    battle: BattleState,
    host: HostRef,
    key: K,
    change: (current: HostRules[K]) => HostRules[K],
): BattleState {
    const rules = battle.effects.rulesForHost(host);
    const next = change(rules[key]);
    if (next === rules[key]) {
        return battle;
    }

    battle = replaceIn(
        battle,
        ["effects"],
        battle.effects.setHostRules(host, { ...rules, [key]: next }),
    );

    return key === "enable" ? reconcile(battle, host) : battle;
}

export function setAdmissionRestriction(
    battle: BattleState,
    host: HostRef,
    entry: Contribution<Restriction<AdmissionContext>>,
): BattleState {
    if (host !== null && !available(battle, host)) {
        return battle;
    }

    return updateHostRules(battle, host, "admission", (current) => entries.set(current, entry));
}

export function removeAdmissionRestriction(
    battle: BattleState,
    host: HostRef,
    id: string,
): BattleState {
    return updateHostRules(battle, host, "admission", (current) => entries.remove(current, id));
}

export function setEnableRestriction(
    battle: BattleState,
    host: HostRef,
    entry: Contribution<Restriction<EnableContext>>,
): BattleState {
    if (host !== null && !available(battle, host)) {
        return battle;
    }

    return updateHostRules(battle, host, "enable", (current) => entries.set(current, entry));
}

export function removeEnableRestriction(
    battle: BattleState,
    host: HostRef,
    id: string,
): BattleState {
    return updateHostRules(battle, host, "enable", (current) => entries.remove(current, id));
}

export function setRateContribution(
    battle: BattleState,
    host: HostRef,
    entry: Contribution<RateRule>,
): BattleState {
    if (host !== null && !available(battle, host)) {
        return battle;
    }

    return updateHostRules(battle, host, "rate", (current) => entries.set(current, entry));
}

export function removeRateContribution(
    battle: BattleState,
    host: HostRef,
    id: string,
): BattleState {
    return updateHostRules(battle, host, "rate", (current) => entries.remove(current, id));
}

const config: Effect["config"] = {
    end: {
        prepare(battle, _reference, initial) {
            const self: Effect = { ...initial, lifecycle: "ENDING" };
            battle = replaceEffect(battle, self);

            if (initial.lifecycle === "ACTIVE") {
                battle = (initial.definition as BaseDefinition).onDisable?.(battle, self) ?? battle;
            }

            battle = reconcileComponents(battle, initial);

            return initial.definition.group?.type === "DEFAULT"
                ? reconcileGroupActivity(battle, initial)
                : battle;
        },
        finalize(battle, reference, _initial, reason) {
            const self = reference.get(battle)!;
            battle = (self.definition as BaseDefinition).onEnd?.(battle, self, reason) ?? battle;

            return replaceIn(battle, ["effects"], battle.effects.remove(reference));
        },
        dependencyEnd: "CANCELLED",
    },
};

export function remove(
    battle: BattleState,
    reference: Ref<Effect>,
    reason = "EXPLICIT",
): BattleState {
    return end(battle, reference, reason);
}

export function removeMatching(
    battle: BattleState,
    host: HostRef,
    matches: (effect: Effect) => boolean,
    reason: string,
    continuing: (battle: BattleState) => boolean = () => true,
): BattleState {
    // Removing the winner first may enable another candidate that is about to be removed.
    const candidates = [...forHost(battle, host)]
        .filter(
            (effect) =>
                effect.componentOf === null && effect.lifecycle !== "ENDING" && matches(effect),
        )
        .sort(compareGroupPriority)
        .map(effectRef);

    for (const reference of candidates) {
        if (!continuing(battle)) {
            break;
        }

        const effect = reference.get(battle);
        if (
            effect !== undefined &&
            effect.lifecycle !== "ENDING" &&
            effect.componentOf === null &&
            matches(effect)
        ) {
            battle = remove(battle, reference, reason);
        }
    }

    return battle;
}

export function clear(
    battle: BattleState,
    host: HostRef,
    retain?: (effect: Effect) => boolean,
): BattleState {
    return removeMatching(
        battle,
        host,
        (effect) => !effect.durable && !(retain?.(effect) ?? false),
        "CLEARED",
    );
}

export function advance(battle: BattleState): BattleState {
    const candidates = all(battle);

    for (const candidate of candidates) {
        const reference = effectRef(candidate);
        let self = reference.get(battle);
        if (self?.lifecycle === "ACTIVE" || self?.lifecycle === "INACTIVE") {
            const previousExpiration = self.expiration;
            const expiration =
                previousExpiration.type === "DURATION"
                    ? elapse(previousExpiration, resolveRate(battle, self))
                    : previousExpiration;
            if (expiration !== previousExpiration) {
                self = { ...self, expiration };
                battle = replaceEffect(battle, self);
            }
            if (self.lifecycle === "ACTIVE") {
                battle =
                    (self.definition as BaseDefinition).onTick?.(
                        battle,
                        self,
                        previousExpiration,
                    ) ?? battle;
            }

            battle = settleExpiration(battle, reference);
        }
    }

    return battle;
}

function replaceEffect(battle: BattleState, self: Effect): BattleState {
    return replaceIn(battle, ["effects"], battle.effects.replace(self));
}

function updateStack(battle: BattleState, previous: StackEffect, next: StackEffect): BattleState {
    battle = replaceEffect(battle, next);

    return previous.stackCount === next.stackCount
        ? battle
        : ((next.definition as StackDefinition).onStackChange?.(
              battle,
              next,
              previous.stackCount,
          ) ?? battle);
}

function settleExpiration(battle: BattleState, reference: Ref<Effect>): BattleState {
    const self = reference.get(battle);
    if (
        self === undefined ||
        self.lifecycle === "ENDING" ||
        !expired(self.expiration, battle.tick)
    ) {
        return battle;
    }
    if (
        hasStack(self) &&
        self.definition.group.expirationPolicy === "DECAY" &&
        self.expiration.type === "DURATION" &&
        self.stackCount > 1
    ) {
        return updateStack(battle, self, {
            ...self,
            stackCount: self.stackCount - 1,
            expiration: { ...self.expiration, remaining: self.expiration.duration },
        });
    }

    return remove(battle, reference, "EXPIRED");
}

function updateLifecycle(battle: BattleState, reference: Ref<Effect>): BattleState {
    const self = reference.get(battle);
    if (self === undefined || self.lifecycle === "ENDING" || self.lifecycle === "INSTALLING") {
        return battle;
    }

    const definition = self.definition as BaseDefinition;
    const active = canActivate(battle, self);
    if (active === (self.lifecycle === "ACTIVE")) {
        return battle;
    }
    if (active && expired(self.expiration, battle.tick)) {
        battle = settleExpiration(battle, reference);
        const latest = reference.get(battle);

        return latest !== undefined &&
            latest.lifecycle !== "ENDING" &&
            !expired(latest.expiration, battle.tick)
            ? updateLifecycle(battle, reference)
            : battle;
    }

    const next: Effect = { ...self, lifecycle: active ? "ACTIVE" : "INACTIVE" };
    battle = replaceEffect(battle, next);
    const callback = active ? definition.onEnable : definition.onDisable;

    battle = callback?.(battle, next) ?? battle;

    return reconcileComponents(battle, next);
}

function reconcileComponents(battle: BattleState, self: Effect): BattleState {
    if (!isComposite(self.definition)) {
        return battle;
    }

    const references = Array.from(componentsOf(battle, effectRef(self)), effectRef);

    for (const reference of references) {
        const component = reference.get(battle);
        if (component === undefined || component.lifecycle === "ENDING") {
            continue;
        }

        battle =
            component.definition.group?.type === "DEFAULT"
                ? reconcileGroupActivity(battle, component)
                : updateLifecycle(battle, reference);
    }

    return battle;
}

function reconcileGroupActivity(battle: BattleState, self: Effect): BattleState {
    return reconcileActivity(
        battle,
        forGroup(battle, self.ref.host, self.definition.group!.id, self.partition),
    );
}

function reconcileActivity(battle: BattleState, candidates: Iterable<Effect>): BattleState {
    const references = Array.from(candidates, effectRef);

    for (const reference of references) {
        if (reference.get(battle)?.lifecycle === "ACTIVE") {
            battle = updateLifecycle(battle, reference);
        }
    }
    for (const reference of references) {
        if (reference.get(battle)?.lifecycle === "INACTIVE") {
            battle = updateLifecycle(battle, reference);
        }
    }

    return battle;
}
