import type { State as BattleState } from "../../core/battle/index.js";
import * as observers from "../../core/battle/unit-hook.js";
import { diff } from "../../core/common/collection/diff.js";
import { ref, type Ref } from "../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
    type Group,
} from "../../core/effect/index.js";
import { isPresent } from "../../core/unit/capability/presence/index.js";
import { all, type Unit } from "../../core/unit/index.js";

export interface State {
    readonly recipients: readonly Ref<Effect>[];
}

export function entryAura<S extends object, H extends object>(
    id: string,
    child: Definition<S, Unit & H> & {
        readonly group: Extract<Group, { type: "DEFAULT" }> | null;
    },
    eligible: (battle: BattleState, source: Unit, target: Unit) => target is Unit & H,
): Definition<State, Unit> {
    function attach(battle: BattleState, parent: Ref<Effect<State, Unit>>, reference: Ref<Unit>) {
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

        const installed = install(battle, ref(target), child, {
            source: self.ref.host,
            scopes: [parent],
            resistable: false,
            durable: false,
            expiration: { type: "INFINITE" },
            enabled: true,
        });
        const recipient = installed.value;
        battle = installed.state;

        if (recipient === null) {
            return battle;
        }

        const attached = recipient.get(battle);
        if (attached === undefined || attached.lifecycle === "ENDING") {
            return battle;
        }

        const current = parent.get(battle);
        if (
            current?.lifecycle !== "ACTIVE" ||
            !current.enabled ||
            current.ref.host.get(battle)?.lifecycle !== "ACTIVE"
        ) {
            return remove(battle, recipient, "AURA_ENDED");
        }

        const recipients = current.state.recipients.filter((previous) => {
            const current = previous.get(battle);

            return current !== undefined && current.lifecycle !== "ENDING";
        });
        if (recipients.some((previous) => previous.host === reference)) {
            return remove(battle, recipient, "AURA_ENDED");
        }

        return setState(battle, parent, { recipients: [...recipients, recipient] });
    }

    return {
        id,
        group: null,
        initialize: () => ({ recipients: [] }),
        onEnable(battle, self) {
            const identity = ref(self);
            battle = observers.setHook(battle, observers.entered, {
                id: `${id}/${self.id}`,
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
        onDisable(battle, self) {
            battle = observers.removeHook(battle, observers.entered, `${id}/${self.id}`);
            battle = setState(battle, ref(self), { recipients: [] });

            for (const recipient of self.state.recipients) {
                battle = remove(battle, recipient, "AURA_ENDED");
            }

            return battle;
        },
    };
}

export interface ContactState {
    readonly contacts: ReadonlyMap<Ref<Unit>, Ref<Effect> | null>;
    readonly generation: number;
}

export function contactAura<S extends object, H extends Unit, T extends object>(
    id: string,
    child: Definition<S, Unit & T>,
    overlapping: (battle: BattleState, source: H) => Iterable<Unit>,
    eligible: (battle: BattleState, source: H, target: Unit) => target is Unit & T,
): Definition<ContactState, H> {
    if (child.group !== null && child.group.type !== "DEFAULT") {
        throw new TypeError("contact aura children must have independent identities");
    }

    function active(battle: BattleState, parent: Ref<Effect<ContactState, H>>, generation: number) {
        const effect = parent.get(battle);
        const host = effect?.ref.host.get(battle);

        return effect?.lifecycle === "ACTIVE" &&
            effect.enabled &&
            effect.state.generation === generation &&
            host?.lifecycle === "ACTIVE"
            ? { effect, host }
            : null;
    }

    function refresh(battle: BattleState, self: Effect<ContactState, H>): BattleState {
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
            battle = setState(battle, parent, { generation, contacts: remaining });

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
                generation,
                contacts: new Map(latest.effect.state.contacts).set(target, null),
            });
            const installed = install(battle, ref(recipient), child, {
                source: latest.effect.source,
                scopes: [parent],
                resistable: false,
                durable: false,
                expiration: { type: "INFINITE" },
                enabled: true,
            });
            battle = installed.state;

            const attached = installed.value;
            if (attached === null) {
                continue;
            }

            const current = active(battle, parent, generation);
            if (current?.effect.state.contacts.get(target) !== null) {
                battle = remove(battle, attached);
                continue;
            }

            const instance = attached.get(battle);
            if (instance !== undefined && instance.lifecycle !== "ENDING") {
                battle = setState(battle, parent, {
                    generation,
                    contacts: new Map(current.effect.state.contacts).set(target, attached),
                });
            }
        }

        return battle;
    }

    return {
        id,
        group: null,
        initialize: () => ({ contacts: new Map(), generation: 0 }),
        onEnable: refresh,
        onTick: refresh,
        onDisable(battle, self) {
            battle = setState(battle, ref(self), {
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
