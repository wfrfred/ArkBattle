// Experimental numeric persistent backends. Values are not undefined; absent
// slots use undefined. The ordered-map adapter owns object-key identity.

const identity = (value) => value;

function lowerBound(values, key) {
    let left = 0;
    let right = values.length;
    while (left < right) {
        const middle = Math.floor((left + right) / 2);
        if (values[middle] < key) left = middle + 1;
        else right = middle;
    }
    return left;
}

function addIndex(indices, index) {
    const at = lowerBound(indices, index);
    const next = indices.slice();
    next.splice(at, 0, index);
    return next;
}

function removeIndex(indices, index) {
    const at = lowerBound(indices, index);
    const next = indices.slice();
    next.splice(at, 1);
    return next;
}

function copyDirectory(pages, indices) {
    // Dense pages take the native array-copy path. Sparse page IDs (including
    // safe-integer properties beyond JS array indices) copy only present pages.
    if (pages.length === indices.length && (indices.at(-1) ?? -1) < pages.length) {
        return pages.slice();
    }
    const next = [];
    for (const index of indices) next[index] = pages[index];
    return next;
}

class ChunkedArray {
    constructor(width, pages = [], indices = [], size = 0) {
        this.width = width;
        this.pages = pages;
        this.indices = indices;
        this.size = size;
    }

    get(key) {
        const index = Math.floor(key / this.width);
        return this.pages[index]?.values[key % this.width];
    }

    set(key, value) {
        const index = Math.floor(key / this.width);
        const slot = key % this.width;
        const page = this.pages[index];
        const before = page?.values[slot];
        if (Object.is(before, value)) return this;

        const values = page?.values.slice() ?? new Array(this.width);
        values[slot] = value;
        const added = before === undefined ? 1 : 0;
        const pages = copyDirectory(this.pages, this.indices);
        pages[index] = { values, used: (page?.used ?? 0) + added };
        return new ChunkedArray(
            this.width,
            pages,
            page === undefined ? addIndex(this.indices, index) : this.indices,
            this.size + added,
        );
    }

    delete(key) {
        const index = Math.floor(key / this.width);
        const slot = key % this.width;
        const page = this.pages[index];
        if (page?.values[slot] === undefined) return this;

        const pages = copyDirectory(this.pages, this.indices);
        let indices = this.indices;
        if (page.used === 1) {
            delete pages[index];
            indices = removeIndex(indices, index);
        } else {
            const values = page.values.slice();
            delete values[slot];
            pages[index] = { values, used: page.used - 1 };
        }
        return new ChunkedArray(this.width, pages, indices, this.size - 1);
    }

    *entries() {
        for (const index of this.indices) {
            const base = index * this.width;
            const values = this.pages[index].values;
            for (let slot = 0; slot < values.length; slot++) {
                if (values[slot] !== undefined) yield [base + slot, values[slot]];
            }
        }
    }

    *values(project = identity) {
        for (const index of this.indices) {
            const values = this.pages[index].values;
            for (let slot = 0; slot < values.length; slot++) {
                const value = values[slot];
                if (value !== undefined) yield project(value);
            }
        }
    }
}

const BRANCHES = 32;
// 32^11 exceeds Number.MAX_SAFE_INTEGER. Arithmetic avoids the 32-bit
// truncation of JavaScript bitwise operators and preserves sparse large keys.
const STRIDES = Array.from({ length: 12 }, (_, depth) => BRANCHES ** depth);
const digit = (key, depth) => Math.floor(key / STRIDES[depth]) % BRANCHES;

function write(node, depth, key, value) {
    const slot = digit(key, depth);
    const next = node?.slice() ?? [];
    next[slot] = depth === 0 ? value : write(node?.[slot], depth - 1, key, value);
    return next;
}

function erase(node, depth, key) {
    const slot = digit(key, depth);
    const next = node.slice();
    const child = depth === 0 ? undefined : erase(node[slot], depth - 1, key);
    if (child === undefined) delete next[slot];
    else next[slot] = child;
    return next.some((value) => value !== undefined) ? next : undefined;
}

function* orderedEntries(node, depth, base) {
    if (node === undefined) return;
    for (let slot = 0; slot < node.length; slot++) {
        const value = node[slot];
        if (value === undefined) continue;
        const key = base + slot * STRIDES[depth];
        if (depth === 0) yield [key, value];
        else yield* orderedEntries(value, depth - 1, key);
    }
}

class RadixArray {
    constructor(root = undefined, depth = 0, size = 0) {
        this.root = root;
        this.depth = depth;
        this.size = size;
    }

    get(key) {
        if (key >= STRIDES[this.depth + 1]) return undefined;
        let value = this.root;
        for (let depth = this.depth; depth >= 0; depth--) {
            if (value === undefined) return undefined;
            value = value[digit(key, depth)];
        }
        return value;
    }

    set(key, value) {
        const before = this.get(key);
        if (Object.is(before, value)) return this;

        let root = this.root;
        let depth = this.depth;
        while (key >= STRIDES[depth + 1]) {
            if (root !== undefined) root = [root];
            depth++;
        }
        return new RadixArray(
            write(root, depth, key, value),
            depth,
            this.size + (before === undefined ? 1 : 0),
        );
    }

    delete(key) {
        if (this.get(key) === undefined) return this;
        let root = erase(this.root, this.depth, key);
        if (root === undefined) return new RadixArray();

        let depth = this.depth;
        // Drop redundant zero-prefix levels after high keys disappear.
        while (
            depth > 0 &&
            root[0] !== undefined &&
            !root.some((value, index) => index !== 0 && value !== undefined)
        ) {
            root = root[0];
            depth--;
        }
        return new RadixArray(root, depth, this.size - 1);
    }

    entries() {
        return orderedEntries(this.root, this.depth, 0);
    }

    *values(project = identity) {
        if (this.root === undefined) return;
        // One iterator, independent of the number of internal trie nodes.
        // Keep traversal positions on a depth-sized stack, rather than
        // allocating key/value pairs or delegated iterators per child.
        const nodes = [this.root];
        const positions = [0];
        let level = 0;
        while (level >= 0) {
            const node = nodes[level];
            const slot = positions[level]++;
            if (slot >= node.length) {
                level--;
                continue;
            }
            const value = node[slot];
            if (value === undefined) continue;
            if (level === this.depth) {
                yield project(value);
            } else {
                level++;
                nodes[level] = value;
                positions[level] = 0;
            }
        }
    }
}

export const arrayBackends = [
    ...[32, 64, 128].map((width) => ({
        id: `chunk-${width}`,
        create: () => new ChunkedArray(width),
    })),
    { id: "radix-32", create: () => new RadixArray() },
];
