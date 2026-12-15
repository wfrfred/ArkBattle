import type { State as BattleState } from "../../core/battle/index.js";
import * as observers from "../../core/battle/unit-hook.js";
import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "../../core/common/assert.js";
import { diff } from "../../core/common/collection/diff.js";
import { ref, type Ref } from "../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../core/effect/index.js";
import { isPresent } from "../../core/unit/capability/presence/index.js";
import { all, type Unit } from "../../core/unit/index.js";

export interface EntryAuraState {
    readonly recipients: readonly Ref<Effect>[];
    readonly pendingReconnects: ReadonlyMap<Ref<Unit>, Ref<Effect>>;
}

export type EntryAuraDefinition = Definition<EntryAuraState, Unit>;

export type EntryAuraEffect = Effect<EntryAuraState, Unit>;

export function entryAura<S extends object, H extends object>(
    id: string,
    child: Definition<S, Unit & H>,
    eligible: (battle: BattleState, source: Unit, target: Unit) => target is Unit & H,
): EntryAuraDefinition {
    if (child.group !== null && child.group.type !== "DEFAULT") {
        throw new TypeError("entry aura children must have independent identities");
    }

    function attach(battle: BattleState, parent: Ref<EntryAuraEffect>, reference: Ref<Unit>) {
        const self = parent.get(battle);
        const source = self?.ref.host.get(battle);
        const target = reference.get(battle);
        if (
            self?.lifecycle !== "ACTIVE" ||
            !self.enabled ||
            source?.lifecycle !== "ACTIVE" ||
            target?.lifecycle !== "ACTIVE" ||
            !eligible(battle, source, target)
        ) {
            return battle;
        }

        if (
            self.state.pendingReconnects.has(reference) ||
            self.state.recipients.some((recipient) => {
                const current = recipient.get(battle);

                return (
                    recipient.host === reference &&
                    current !== undefined &&
                    current.lifecycle !== "ENDING"
                );
            })
        ) {
            return battle;
        }

        const definition: Definition<S, Unit & H> = {
            ...child,
            onInstall(battle, self) {
                const current = parent.get(battle)!;
                // ENDING recipients still need their onEnd to settle ownership.
                const recipients = current.state.recipients.filter(
                    (previous) => previous.get(battle) !== undefined,
                );
                battle = setState(battle, parent, {
                    ...current.state,
                    recipients: [...recipients, ref(self)],
                });

                return child.onInstall?.(battle, self) ?? battle;
            },
            onEnd(battle, self, reason) {
                battle = child.onEnd?.(battle, self, reason) ?? battle;

                const current = parent.get(battle);
                const recipient = ref(self);
                if (
                    reason !== "CLEARED" ||
                    current?.lifecycle !== "ACTIVE" ||
                    !current.enabled ||
                    !current.state.recipients.includes(recipient)
                ) {
                    return battle;
                }

                return setState(battle, parent, {
                    recipients: current.state.recipients.filter(
                        (previous) => previous !== recipient,
                    ),
                    pendingReconnects: new Map(current.state.pendingReconnects).set(
                        reference,
                        recipient,
                    ),
                });
            },
        };

        return install(battle, ref(target), definition, {
            source: self.ref.host,
            scopes: [parent],
            resistable: false,
            durable: false,
            expiration: { type: "INFINITE" },
            enabled: true,
        }).state;
    }

    return {
        id,
        group: null,
        initialize: () => ({ recipients: [], pendingReconnects: new Map() }),
        onEnable(battle, self) {
            const identity = ref(self);
            battle = observers.setHook(battle, observers.entered, {
                id: `@effect/${self.id}/entered`,
                priority: 0,
                invoke: (state, target) => ({
                    state: attach(state, identity, ref(target)),
                    value: undefined,
                }),
            });

            for (const target of all(battle)) {
                battle = attach(battle, identity, ref(target));
            }

            return battle;
        },
        onTick(battle, self) {
            const parent = ref(self);

            for (const [target, cleared] of self.state.pendingReconnects) {
                const current = parent.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    !current.enabled ||
                    current.state.pendingReconnects.get(target) !== cleared
                ) {
                    continue;
                }

                const pendingReconnects = new Map(current.state.pendingReconnects);
                pendingReconnects.delete(target);
                battle = setState(battle, parent, { ...current.state, pendingReconnects });
                battle = attach(battle, parent, target);
            }

            return battle;
        },
        onDisable(battle, self) {
            battle = observers.removeHook(battle, observers.entered, `@effect/${self.id}/entered`);
            battle = setState(battle, ref(self), { recipients: [], pendingReconnects: new Map() });

            for (const recipient of self.state.recipients) {
                battle = remove(battle, recipient, "AURA_ENDED");
            }

            return battle;
        },
    };
}

export interface ContactSampling {
    readonly intervalTicks: number;
    readonly firstDelayTicks: number;
}

export interface ContactAuraState {
    readonly firstSampleTick: number;
    readonly contacts: ReadonlyMap<Ref<Unit>, Ref<Effect> | null>;
    readonly generation: number;
}

export type ContactAuraDefinition<H extends Unit> = Definition<ContactAuraState, H>;

export type ContactAuraEffect<H extends Unit> = Effect<ContactAuraState, H>;

export function contactAura<S extends object, H extends Unit, T extends object>(
    id: string,
    child: Definition<S, Unit & T>,
    overlapping: (battle: BattleState, source: H) => Iterable<Unit>,
    eligible: (battle: BattleState, source: H, target: Unit) => target is Unit & T,
    sampling: ContactSampling = { intervalTicks: 1, firstDelayTicks: 0 },
): ContactAuraDefinition<H> {
    const { intervalTicks, firstDelayTicks } = sampling;
    assertPositiveSafeInteger(intervalTicks, "contact sampling interval");
    assertNonnegativeSafeInteger(firstDelayTicks, "first contact sampling delay");

    if (child.group !== null && child.group.type !== "DEFAULT") {
        throw new TypeError("contact aura children must have independent identities");
    }

    function active(battle: BattleState, parent: Ref<ContactAuraEffect<H>>, generation: number) {
        const effect = parent.get(battle);
        const host = effect?.ref.host.get(battle);

        return effect?.lifecycle === "ACTIVE" &&
            effect.enabled &&
            effect.state.generation === generation &&
            host?.lifecycle === "ACTIVE"
            ? { effect, host }
            : null;
    }

    function refresh(battle: BattleState, self: ContactAuraEffect<H>): BattleState {
        const parent = ref(self);
        const { generation } = self.state;
        const before = active(battle, parent, generation);
        if (before === null) {
            return battle;
        }

        const wanted = isPresent(before.host)
            ? Array.from(overlapping(battle, before.host))
                  .filter((target) => target.lifecycle === "ACTIVE" && isPresent(target))
                  .map(ref)
            : [];
        const { removed, added } = diff(before.effect.state.contacts.keys(), wanted);

        for (const target of removed) {
            const latest = active(battle, parent, generation);
            if (latest === null) {
                return battle;
            }

            const attached = latest.effect.state.contacts.get(target);
            if (attached === undefined) {
                continue;
            }

            const remaining = new Map(latest.effect.state.contacts);
            remaining.delete(target);
            battle = setState(battle, parent, { ...latest.effect.state, contacts: remaining });

            if (attached !== null) {
                battle = remove(battle, attached);
            }
        }

        for (const target of added) {
            const latest = active(battle, parent, generation);
            if (latest === null) {
                return battle;
            }

            const recipient = target.get(battle);
            if (
                latest.effect.state.contacts.has(target) ||
                !isPresent(latest.host) ||
                recipient?.lifecycle !== "ACTIVE" ||
                !isPresent(recipient) ||
                !eligible(battle, latest.host, recipient)
            ) {
                continue;
            }

            battle = setState(battle, parent, {
                ...latest.effect.state,
                contacts: new Map(latest.effect.state.contacts).set(target, null),
            });
            const definition: Definition<S, Unit & T> = {
                ...child,
                onInstall(battle, self) {
                    const current = parent.get(battle)!;
                    battle = setState(battle, parent, {
                        ...current.state,
                        contacts: new Map(current.state.contacts).set(target, ref(self)),
                    });

                    return child.onInstall?.(battle, self) ?? battle;
                },
                onEnd(battle, self, reason) {
                    battle = child.onEnd?.(battle, self, reason) ?? battle;

                    const current = active(battle, parent, generation);
                    if (
                        reason !== "CLEARED" ||
                        current?.effect.state.contacts.get(target) !== ref(self)
                    ) {
                        return battle;
                    }

                    const contacts = new Map(current.effect.state.contacts);
                    contacts.delete(target);

                    return setState(battle, parent, { ...current.effect.state, contacts });
                },
            };
            battle = install(battle, ref(recipient), definition, {
                source: latest.effect.source,
                scopes: [parent],
                resistable: false,
                durable: false,
                expiration: { type: "INFINITE" },
                enabled: true,
            }).state;
        }

        return battle;
    }

    return {
        id,
        group: null,
        initialize: (battle) => ({
            firstSampleTick: battle.tick + firstDelayTicks,
            contacts: new Map(),
            generation: 0,
        }),
        onEnable: refresh,
        onTick(battle, self) {
            const elapsed = battle.tick - self.state.firstSampleTick;

            return elapsed >= 0 && elapsed % intervalTicks === 0 ? refresh(battle, self) : battle;
        },
        onDisable(battle, self) {
            battle = setState(battle, ref(self), {
                firstSampleTick: self.state.firstSampleTick,
                contacts: new Map(),
                generation: self.state.generation + 1,
            });

            for (const child of self.state.contacts.values()) {
                if (child !== null) {
                    battle = remove(battle, child);
                }
            }

            return battle;
        },
    };
}
