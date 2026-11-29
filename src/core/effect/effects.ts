import { Store } from "../common/collection/store.js";
import { radixMap } from "../common/collection/radix.js";
import { create, type Query } from "../common/query.js";
import type { Ref } from "../common/ref.js";
import { ref, type Effect, type HostRef } from "./effect.js";

export class Effects {
    readonly #store: Store<Ref<Effect>, Effect>;
    readonly #hosts: ReadonlyMap<HostRef, readonly Ref<Effect>[]>;

    private constructor(
        store: Store<Ref<Effect>, Effect>,
        hosts: ReadonlyMap<HostRef, readonly Ref<Effect>[]>,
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
        const references = this.#hosts.get(host) ?? [];

        return create(() => references[Symbol.iterator]()).map((reference) =>
            this.#store.get(reference)!,
        );
    }

    add(self: Effect): Effects {
        const reference = ref(self);
        const store = this.#store.add(reference, self);
        const references = this.#hosts.get(reference.host) ?? [];
        const hosts = new Map(this.#hosts);
        hosts.set(reference.host, [...references, reference]);

        return new Effects(store, hosts);
    }

    replace(self: Effect): Effects {
        const store = this.#store.replace(ref(self), self);

        return store === this.#store ? this : new Effects(store, this.#hosts);
    }

    remove(reference: Ref<Effect>): Effects {
        const store = this.#store.remove(reference);
        const references = this.#hosts.get(reference.host)!.filter((entry) => entry !== reference);
        const hosts = new Map(this.#hosts);
        if (references.length === 0) {
            hosts.delete(reference.host);
        } else {
            hosts.set(reference.host, references);
        }

        return new Effects(store, hosts);
    }
}
