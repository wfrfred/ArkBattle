import { create } from "../../../dist/core/common/query.js";

// A cloned Map is a private mutable draft until its publication in Core.
// Each write swaps an immutable root; cloning and iterator acquisition pin
// the old root without eagerly copying or consuming entries.
export class DraftMap {
    #root;

    constructor(root) {
        this.#root = root;
    }

    clone() {
        return new DraftMap(this.#root);
    }

    get size() {
        return this.#root.size;
    }

    get(key) {
        return this.#root.get(key);
    }

    has(key) {
        return this.#root.has(key);
    }

    set(key, value) {
        this.#root = this.#root.set(key, value);
        return this;
    }

    delete(key) {
        const next = this.#root.delete(key);
        if (next === this.#root) return false;
        this.#root = next;
        return true;
    }

    keys() {
        return this.#root.keys();
    }

    values() {
        return this.#root.values();
    }

    entries() {
        return this.#root.entries();
    }

    forEach(callback, thisArg) {
        for (const [key, value] of this.#root.entries()) callback.call(thisArg, value, key, this);
    }

    [Symbol.iterator]() {
        return this.#root.entries();
    }
}

// The existing Store contract with a persistent backend. Native/unselected
// stores are never redirected here, so their measured code path is unchanged.
export class CandidateStore {
    #entries;

    constructor(entries) {
        this.#entries = entries;
    }

    get size() {
        return this.#entries.size;
    }

    get(key) {
        return this.#entries.get(key);
    }

    keys() {
        return create(() => this.#entries.keys());
    }

    values() {
        return create(() => this.#entries.values());
    }

    add(key, value) {
        if (this.#entries.has(key)) {
            throw new RangeError("duplicate store key");
        }
        return new CandidateStore(this.#entries.set(key, value));
    }

    replace(key, value) {
        if (!this.#entries.has(key)) {
            throw new RangeError("unknown store key");
        }
        const next = this.#entries.set(key, value);
        return next === this.#entries ? this : new CandidateStore(next);
    }

    remove(key) {
        if (!this.#entries.has(key)) {
            throw new RangeError("unknown store key");
        }
        return new CandidateStore(this.#entries.delete(key));
    }
}
