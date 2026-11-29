// Experimental numeric-key backends; not a Core collection API. Both trees
// copy only the modified path (and siblings involved in rebalancing).

const height = (node) => node?.height ?? 0;
const avlCount = (node) => node?.count ?? 0;
const identity = (value) => value;

function avlNode(key, value, left, right) {
    return {
        key,
        value,
        left,
        right,
        height: 1 + Math.max(height(left), height(right)),
        count: 1 + avlCount(left) + avlCount(right),
    };
}

function avlBalance(key, value, left, right) {
    if (height(left) > height(right) + 1) {
        if (height(left.left) >= height(left.right)) {
            return avlNode(left.key, left.value, left.left, avlNode(key, value, left.right, right));
        }
        const pivot = left.right;
        return avlNode(
            pivot.key,
            pivot.value,
            avlNode(left.key, left.value, left.left, pivot.left),
            avlNode(key, value, pivot.right, right),
        );
    }
    if (height(right) > height(left) + 1) {
        if (height(right.right) >= height(right.left)) {
            return avlNode(
                right.key,
                right.value,
                avlNode(key, value, left, right.left),
                right.right,
            );
        }
        const pivot = right.left;
        return avlNode(
            pivot.key,
            pivot.value,
            avlNode(key, value, left, pivot.left),
            avlNode(right.key, right.value, pivot.right, right.right),
        );
    }
    return avlNode(key, value, left, right);
}

function avlSet(node, key, value) {
    if (node === null) return avlNode(key, value, null, null);
    if (key === node.key) {
        return Object.is(value, node.value) ? node : avlNode(key, value, node.left, node.right);
    }
    if (key < node.key) {
        const left = avlSet(node.left, key, value);
        return left === node.left ? node : avlBalance(node.key, node.value, left, node.right);
    }
    const right = avlSet(node.right, key, value);
    return right === node.right ? node : avlBalance(node.key, node.value, node.left, right);
}

function avlDelete(node, key) {
    if (node === null) return null;
    if (key < node.key) {
        const left = avlDelete(node.left, key);
        return left === node.left ? node : avlBalance(node.key, node.value, left, node.right);
    }
    if (key > node.key) {
        const right = avlDelete(node.right, key);
        return right === node.right ? node : avlBalance(node.key, node.value, node.left, right);
    }
    if (node.left === null) return node.right;
    if (node.right === null) return node.left;
    let successor = node.right;
    while (successor.left !== null) successor = successor.left;
    return avlBalance(
        successor.key,
        successor.value,
        node.left,
        avlDelete(node.right, successor.key),
    );
}

class AvlStore {
    #root;

    constructor(root = null) {
        this.#root = root;
    }

    get size() {
        return avlCount(this.#root);
    }

    get(key) {
        let node = this.#root;
        while (node !== null) {
            if (key === node.key) return node.value;
            node = key < node.key ? node.left : node.right;
        }
        return undefined;
    }

    set(key, value) {
        const root = avlSet(this.#root, key, value);
        return root === this.#root ? this : new AvlStore(root);
    }

    delete(key) {
        const root = avlDelete(this.#root, key);
        return root === this.#root ? this : new AvlStore(root);
    }

    *#iterate(project) {
        const stack = [];
        let node = this.#root;
        while (node !== null || stack.length > 0) {
            while (node !== null) {
                stack.push(node);
                node = node.left;
            }
            node = stack.pop();
            yield project === undefined ? [node.key, node.value] : project(node.value);
            node = node.right;
        }
    }

    entries() {
        return this.#iterate();
    }

    values(project = identity) {
        return this.#iterate(project);
    }
}

// Standard B-tree, not a B+ tree: entries may live in internal nodes.
// Minimum degree t means  t-1..2t-1 keys per non-root node. Insertion
// splits overflow on the way back up; deletion borrows/merges underflow.
function bNode(keys, values, children, count) {
    if (count === undefined) {
        count = keys.length;
        if (children !== null) {
            for (const child of children) count += child.count;
        }
    }
    return { keys, values, children, count };
}

const emptyBNode = bNode([], [], null);

function lowerBound(keys, key) {
    let lo = 0;
    let hi = keys.length;
    while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (keys[mid] < key) lo = mid + 1;
        else hi = mid;
    }
    return lo;
}

function split(node, degree) {
    const middle = degree - 1;
    return {
        key: node.keys[middle],
        value: node.values[middle],
        left: bNode(
            node.keys.slice(0, middle),
            node.values.slice(0, middle),
            node.children?.slice(0, middle + 1) ?? null,
        ),
        right: bNode(
            node.keys.slice(middle + 1),
            node.values.slice(middle + 1),
            node.children?.slice(middle + 1) ?? null,
        ),
    };
}

function bSet(node, key, value, degree) {
    const i = lowerBound(node.keys, key);
    if (node.keys[i] === key) {
        if (Object.is(node.values[i], value)) return node;
        const values = node.values.slice();
        values[i] = value;
        return bNode(node.keys, values, node.children, node.count);
    }
    if (node.children === null) {
        const keys = node.keys.slice();
        const values = node.values.slice();
        keys.splice(i, 0, key);
        values.splice(i, 0, value);
        return bNode(keys, values, null);
    }
    const before = node.children[i];
    const child = bSet(before, key, value, degree);
    if (child === before) return node;
    const children = node.children.slice();
    const count = node.count + child.count - before.count;
    if (child.keys.length < 2 * degree) {
        children[i] = child;
        return bNode(node.keys, node.values, children, count);
    }
    const next = split(child, degree);
    const keys = node.keys.slice();
    const values = node.values.slice();
    keys.splice(i, 0, next.key);
    values.splice(i, 0, next.value);
    children.splice(i, 1, next.left, next.right);
    return bNode(keys, values, children, count);
}

function repairChild(node, keys, values, index, child, degree) {
    const children = node.children.slice();
    children[index] = child;
    const count = node.count - 1;
    const min = degree - 1;
    if (child.keys.length >= min) return bNode(keys, values, children, count);

    // Parent entries must be copied before they are changed by borrowing or
    // merging; bDelete may already have copied them to replace a separator.
    if (keys === node.keys) keys = keys.slice();
    if (values === node.values) values = values.slice();
    const left = children[index - 1];
    const right = children[index + 1];
    if (left !== undefined && left.keys.length > min) {
        const last = left.keys.length - 1;
        children[index] = bNode(
            [keys[index - 1], ...child.keys],
            [values[index - 1], ...child.values],
            child.children === null ? null : [left.children[last + 1], ...child.children],
        );
        keys[index - 1] = left.keys[last];
        values[index - 1] = left.values[last];
        children[index - 1] = bNode(
            left.keys.slice(0, last),
            left.values.slice(0, last),
            left.children?.slice(0, -1) ?? null,
        );
    } else if (right !== undefined && right.keys.length > min) {
        children[index] = bNode(
            [...child.keys, keys[index]],
            [...child.values, values[index]],
            child.children === null ? null : [...child.children, right.children[0]],
        );
        keys[index] = right.keys[0];
        values[index] = right.values[0];
        children[index + 1] = bNode(
            right.keys.slice(1),
            right.values.slice(1),
            right.children?.slice(1) ?? null,
        );
    } else {
        const separator = index > 0 ? index - 1 : index;
        const a = children[separator];
        const b = children[separator + 1];
        const merged = bNode(
            [...a.keys, keys[separator], ...b.keys],
            [...a.values, values[separator], ...b.values],
            a.children === null ? null : [...a.children, ...b.children],
        );
        keys.splice(separator, 1);
        values.splice(separator, 1);
        children.splice(separator, 2, merged);
    }
    return bNode(keys, values, children, count);
}

function bDelete(node, key, degree) {
    const i = lowerBound(node.keys, key);
    if (node.keys[i] === key) {
        const keys = node.keys.slice();
        const values = node.values.slice();
        if (node.children === null) {
            keys.splice(i, 1);
            values.splice(i, 1);
            return bNode(keys, values, null);
        }
        // Replace an internal entry with its predecessor, then repair the
        // predecessor's subtree just as for a normal deletion.
        let predecessor = node.children[i];
        while (predecessor.children !== null) predecessor = predecessor.children.at(-1);
        const previousKey = predecessor.keys.at(-1);
        keys[i] = previousKey;
        values[i] = predecessor.values.at(-1);
        const child = bDelete(node.children[i], previousKey, degree);
        return repairChild(node, keys, values, i, child, degree);
    }
    if (node.children === null) return node;
    const child = bDelete(node.children[i], key, degree);
    if (child === node.children[i]) return node;
    return repairChild(node, node.keys, node.values, i, child, degree);
}

class BTreeStore {
    #root;
    #degree;

    constructor(degree, root = emptyBNode) {
        this.#root = root;
        this.#degree = degree;
    }

    get size() {
        return this.#root.count;
    }

    get(key) {
        let node = this.#root;
        for (;;) {
            const i = lowerBound(node.keys, key);
            if (node.keys[i] === key) return node.values[i];
            if (node.children === null) return undefined;
            node = node.children[i];
        }
    }

    set(key, value) {
        let root = bSet(this.#root, key, value, this.#degree);
        if (root === this.#root) return this;
        if (root.keys.length === 2 * this.#degree) {
            const next = split(root, this.#degree);
            root = bNode([next.key], [next.value], [next.left, next.right], root.count);
        }
        return new BTreeStore(this.#degree, root);
    }

    delete(key) {
        let root = bDelete(this.#root, key, this.#degree);
        if (root === this.#root) return this;
        if (root.keys.length === 0 && root.children !== null) root = root.children[0];
        return new BTreeStore(this.#degree, root);
    }

    *#iterate(project) {
        // Iterative in-order walk; avoid forwarding each yield through a
        // stack of recursive generators.
        const stack = [];
        let node = this.#root;
        for (;;) {
            while (node.children !== null) {
                stack.push({ node, index: 0 });
                node = node.children[0];
            }
            for (let i = 0; i < node.keys.length; i++) {
                yield project === undefined
                    ? [node.keys[i], node.values[i]]
                    : project(node.values[i]);
            }
            while (stack.length > 0 && stack.at(-1).index === stack.at(-1).node.keys.length) {
                stack.pop();
            }
            if (stack.length === 0) return;
            const frame = stack.at(-1);
            const i = frame.index++;
            yield project === undefined
                ? [frame.node.keys[i], frame.node.values[i]]
                : project(frame.node.values[i]);
            node = frame.node.children[i + 1];
        }
    }

    entries() {
        return this.#iterate();
    }

    values(project = identity) {
        return this.#iterate(project);
    }
}

export const treeBackends = [
    { id: "avl", create: () => new AvlStore() },
    { id: "btree-8", create: () => new BTreeStore(8) },
    { id: "btree-16", create: () => new BTreeStore(16) },
];
