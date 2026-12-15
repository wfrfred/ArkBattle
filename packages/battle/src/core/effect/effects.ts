import { Store } from "../common/collection/store.js";
import { radixMap } from "../common/collection/radix.js";
import { create, type Query } from "../common/query.js";
import type { Ref } from "../common/ref.js";
import { Hooks } from "../hook.js";
import { ref, type Effect, type HostRef } from "./effect.js";
import { started } from "./hook.js";
import type { HostRules } from "./rules.js";

interface HostRecord {
    readonly references: readonly Ref<Effect>[];
    readonly rules: HostRules;
    readonly hooks: Hooks;
}

const emptyRules: HostRules = { admission: [], enable: [], rate: [] };
const emptyHost: HostRecord = { references: [], rules: emptyRules, hooks: Hooks.empty() };

export class Effects {
    readonly #store: Store<Ref<Effect>, Effect>;
    readonly #hosts: ReadonlyMap<HostRef, HostRecord>;

    private constructor(
        store: Store<Ref<Effect>, Effect>,
        hosts: ReadonlyMap<HostRef, HostRecord>,
    ) {
        this.#store = store;
        this.#hosts = hosts;
    }

    static empty(): Effects {
        return new Effects(Store.empty<Ref<Effect>, Effect>(radixMap), new Map());
    }

    get size(): number {
        return this.#store.size;
    }

    get(reference: Ref<Effect>): Effect | undefined {
        return this.#store.get(reference);
    }

    keys(): Query<Ref<Effect>> {
        return this.#store.keys();
    }

    values(): Query<Effect> {
        return this.#store.values();
    }

    forHost(host: HostRef): Query<Effect> {
        const references = this.#hosts.get(host)?.references ?? [];

        return create(() => references[Symbol.iterator]()).map((reference) =>
            this.#store.get(reference)!,
        );
    }

    rulesForHost(host: HostRef): HostRules {
        return this.#hosts.get(host)?.rules ?? emptyRules;
    }

    setHostRules(host: HostRef, rules: HostRules): Effects {
        const previous = this.#hosts.get(host) ?? emptyHost;

        return previous.rules === rules
            ? this
            : this.withHost(this.#store, host, { ...previous, rules });
    }

    hooksForHost(host: HostRef): Hooks {
        return this.#hosts.get(host)?.hooks ?? emptyHost.hooks;
    }

    setHostHooks(host: HostRef, hooks: Hooks): Effects {
        const previous = this.#hosts.get(host) ?? emptyHost;

        return previous.hooks === hooks
            ? this
            : this.withHost(this.#store, host, { ...previous, hooks });
    }

    add(self: Effect): Effects {
        const reference = ref(self);
        const store = this.#store.add(reference, self);
        const host = this.#hosts.get(reference.host) ?? emptyHost;

        return this.withHost(store, reference.host, {
            ...host,
            references: [...host.references, reference],
        });
    }

    replace(self: Effect): Effects {
        const store = this.#store.replace(ref(self), self);

        return store === this.#store ? this : new Effects(store, this.#hosts);
    }

    remove(reference: Ref<Effect>): Effects {
        const store = this.#store.remove(reference);
        const host = this.#hosts.get(reference.host)!;
        const references = host.references.filter((entry) => entry !== reference);
        let hooks = host.hooks;

        for (const entry of hooks.get(started)) {
            if (entry.listener === reference) {
                hooks = hooks.remove(started, entry.id);
            }
        }

        return this.withHost(store, reference.host, { ...host, references, hooks });
    }

    private withHost(
        store: Store<Ref<Effect>, Effect>,
        reference: HostRef,
        host: HostRecord,
    ): Effects {
        const hosts = new Map(this.#hosts);
        const { admission, enable, rate } = host.rules;
        if (
            host.references.length === 0 &&
            admission.length === 0 &&
            enable.length === 0 &&
            rate.length === 0
        ) {
            hosts.delete(reference);
        } else {
            hosts.set(reference, host);
        }

        return new Effects(store, hosts);
    }
}
