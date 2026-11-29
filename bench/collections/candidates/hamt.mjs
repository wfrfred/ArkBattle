// Experimental 32-way HAMT. A leaf stores the original integer token; the
// 32-bit hash only selects a path. Bitmap-compressed branches and collision
// buckets are immutable and only changed paths are copied.
const LEAF = 0;
const BRANCH = 1;
const COLLISION = 2;

function hash(key) {
    // Fold all 53 safe-integer bits into 32 bits, then avalanche with fmix32.
    // Integer-token collisions (e.g. 1 and 2**32) still compare complete keys.
    let value = key ^ Math.floor(key / 0x100000000);
    value = Math.imul(value ^ (value >>> 16), 0x85ebca6b);
    value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35);
    return (value ^ (value >>> 16)) >>> 0;
}

function leaf(key, value, hash) {
    return { type: LEAF, key, value, hash };
}

function branch(bitmap, children) {
    return { type: BRANCH, bitmap, children };
}

function collision(hash, leaves) {
    return { type: COLLISION, hash, leaves };
}

function popcount(value) {
    value -= (value >>> 1) & 0x55555555;
    value = (value & 0x33333333) + ((value >>> 2) & 0x33333333);
    return (((value + (value >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

function index(bitmap, bit) {
    return popcount(bitmap & (bit - 1));
}

// Both inputs are complete-hash nodes (leaf or collision), not branches.
function merge(left, right, shift) {
    if (left.hash === right.hash) {
        return collision(left.hash, left.type === LEAF ? [left, right] : [...left.leaves, right]);
    }

    const l = (left.hash >>> shift) & 31;
    const r = (right.hash >>> shift) & 31;
    if (l === r) return branch(1 << l, [merge(left, right, shift + 5)]);
    return branch((1 << l) | (1 << r), l < r ? [left, right] : [right, left]);
}

function lookup(node, key, hash) {
    let shift = 0;
    while (node !== undefined) {
        if (node.type === LEAF) return node.key === key ? node.value : undefined;
        if (node.type === COLLISION) {
            if (node.hash !== hash) return undefined;
            return node.leaves.find((entry) => entry.key === key)?.value;
        }
        const bit = 1 << ((hash >>> shift) & 31);
        if ((node.bitmap & bit) === 0) return undefined;
        node = node.children[index(node.bitmap, bit)];
        shift += 5;
    }
    return undefined;
}

function set(node, key, value, hash, shift, change) {
    if (node === undefined) {
        change.added = true;
        return leaf(key, value, hash);
    }
    if (node.type === LEAF) {
        if (node.key === key) return Object.is(node.value, value) ? node : leaf(key, value, hash);
        change.added = true;
        return merge(node, leaf(key, value, hash), shift);
    }
    if (node.type === COLLISION) {
        if (node.hash !== hash) {
            change.added = true;
            return merge(node, leaf(key, value, hash), shift);
        }
        const i = node.leaves.findIndex((entry) => entry.key === key);
        if (i < 0) {
            change.added = true;
            return collision(hash, [...node.leaves, leaf(key, value, hash)]);
        }
        if (Object.is(node.leaves[i].value, value)) return node;
        const leaves = node.leaves.slice();
        leaves[i] = leaf(key, value, hash);
        return collision(hash, leaves);
    }

    const bit = 1 << ((hash >>> shift) & 31);
    const i = index(node.bitmap, bit);
    if ((node.bitmap & bit) === 0) {
        const children = node.children.slice();
        children.splice(i, 0, leaf(key, value, hash));
        change.added = true;
        return branch(node.bitmap | bit, children);
    }

    const current = node.children[i];
    const next = set(current, key, value, hash, shift + 5, change);
    if (next === current) return node;
    const children = node.children.slice();
    children[i] = next;
    return branch(node.bitmap, children);
}

function remove(node, key, hash, shift) {
    if (node === undefined) return undefined;
    if (node.type === LEAF) return node.key === key ? undefined : node;
    if (node.type === COLLISION) {
        if (node.hash !== hash) return node;
        const i = node.leaves.findIndex((entry) => entry.key === key);
        if (i < 0) return node;
        if (node.leaves.length === 2) return node.leaves[1 - i];
        const leaves = node.leaves.slice();
        leaves.splice(i, 1);
        return collision(hash, leaves);
    }

    const bit = 1 << ((hash >>> shift) & 31);
    if ((node.bitmap & bit) === 0) return node;
    const i = index(node.bitmap, bit);
    const current = node.children[i];
    const next = remove(current, key, hash, shift + 5);
    if (next === current) return node;

    const children = node.children.slice();
    let bitmap = node.bitmap;
    if (next === undefined) {
        children.splice(i, 1);
        bitmap &= ~bit;
    } else {
        children[i] = next;
    }

    if (children.length === 0) return undefined;
    // Complete-hash nodes can skip levels. A branch's bitmap describes a
    // particular hash fragment, so it may not be lifted past that level.
    if (children.length === 1 && children[0].type !== BRANCH) return children[0];
    return branch(bitmap, children);
}

function* entries(node) {
    if (node === undefined) return;
    if (node.type === LEAF) {
        yield [node.key, node.value];
    } else if (node.type === COLLISION) {
        for (const entry of node.leaves) yield [entry.key, entry.value];
    } else {
        for (const child of node.children) yield* entries(child);
    }
}

class Hamt {
    constructor(root = undefined, size = 0) {
        this.root = root;
        this.size = size;
    }

    get(key) {
        return lookup(this.root, key, hash(key));
    }

    set(key, value) {
        const change = { added: false };
        const root = set(this.root, key, value, hash(key), 0, change);
        return root === this.root ? this : new Hamt(root, this.size + Number(change.added));
    }

    delete(key) {
        const root = remove(this.root, key, hash(key), 0);
        return root === this.root ? this : new Hamt(root, this.size - 1);
    }

    entries() {
        return entries(this.root);
    }
}

export const hamtBackends = [{ id: "hamt-32", create: () => new Hamt() }];
