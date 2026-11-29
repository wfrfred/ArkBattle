import { treeBackends } from "./trees.mjs";
import { arrayBackends } from "./arrays.mjs";
import { hamtBackends } from "./hamt.mjs";

/** Native Map baseline: the same copy-on-write policy currently used by Core. */
class CopyMap {
    constructor(map = new Map()) {
        this.map = map;
    }

    get size() {
        return this.map.size;
    }

    get(key) {
        return this.map.get(key);
    }

    has(key) {
        return this.map.has(key);
    }

    set(key, value) {
        if (Object.is(this.map.get(key), value) && this.map.has(key)) return this;
        return new CopyMap(new Map(this.map).set(key, value));
    }

    delete(key) {
        if (!this.map.has(key)) return this;
        const map = new Map(this.map);
        map.delete(key);
        return new CopyMap(map);
    }

    entries() {
        return this.map.entries();
    }

    values() {
        return this.map.values();
    }

    keys() {
        return this.map.keys();
    }
}

// Object identity is separate from insertion order. Tokens are only lookup
// keys; they are not entity IDs or authoritative simulation state. Each
// experiment owns its identity table; no token is allocated by a read.
class KeySpace {
    objects = new WeakMap();
    primitives = new Map();
    next = 0;

    table(key) {
        return (typeof key === "object" && key !== null) || typeof key === "function"
            ? this.objects
            : this.primitives;
    }

    get(key) {
        return this.table(key).get(key);
    }

    ensure(key) {
        const table = this.table(key);
        const found = table.get(key);
        if (found !== undefined) return found;
        const token = this.next++;
        table.set(key, token);
        return token;
    }
}

/**
 * An experimental ordered identity map, not a Core contract change.
 * A persistent lookup index maps a key token to a per-version registration
 * slot; a second persistent structure stores the actual entries in slot order.
 * Replacement changes only the entries structure, never the lookup index.
 * Deleted keys leave their old version intact; re-insertion gets a new slot.
 */
const unwrap = (entry) => entry.value;
const unwrapKey = (entry) => entry.key;
const unwrapEntry = (entry) => [entry.key, entry.value];

class OrderedMap {
    constructor(keys, index, ordered, nextSlot = 0) {
        this.keySpace = keys;
        this.index = index;
        this.ordered = ordered;
        this.nextSlot = nextSlot;
    }

    get size() {
        return this.ordered.size;
    }

    get(key) {
        const token = this.keySpace.get(key);
        const slot = token === undefined ? undefined : this.index.get(token);
        return slot === undefined ? undefined : this.ordered.get(slot).value;
    }

    has(key) {
        const token = this.keySpace.get(key);
        return token !== undefined && this.index.get(token) !== undefined;
    }

    set(key, value) {
        if (key === 0) key = 0; // Map canonicalizes -0 to +0.
        const token = this.keySpace.ensure(key);
        const slot = this.index.get(token);
        if (slot !== undefined) {
            const previous = this.ordered.get(slot);
            if (Object.is(previous.value, value)) return this;
            return new OrderedMap(
                this.keySpace,
                this.index,
                this.ordered.set(slot, { key: previous.key, value }),
                this.nextSlot,
            );
        }
        return new OrderedMap(
            this.keySpace,
            this.index.set(token, this.nextSlot),
            this.ordered.set(this.nextSlot, { key, value }),
            this.nextSlot + 1,
        );
    }

    delete(key) {
        const token = this.keySpace.get(key);
        const slot = token === undefined ? undefined : this.index.get(token);
        if (slot === undefined) return this;
        return new OrderedMap(
            this.keySpace,
            this.index.delete(token),
            this.ordered.delete(slot),
            this.nextSlot,
        );
    }

    entries() {
        return this.ordered.values(unwrapEntry);
    }

    values() {
        return this.ordered.values(unwrap);
    }

    keys() {
        return this.ordered.values(unwrapKey);
    }
}

function candidate(index, order = index) {
    return {
        id: index === order ? index.id : `${index.id}+${order.id}`,
        create: () => new OrderedMap(new KeySpace(), index.create(), order.create()),
    };
}

const radix = arrayBackends.find(({ id }) => id === "radix-32");

export const candidates = [
    { id: "copy-map", create: () => new CopyMap() },
    ...treeBackends.map((backend) => candidate(backend)),
    ...arrayBackends.map((backend) => candidate(backend)),
    // A hash trie has no registration order of its own; use a real ordered
    // vector trie for entries, not an artificially sorted hash iteration.
    ...hamtBackends.map((backend) => candidate(backend, radix)),
];
