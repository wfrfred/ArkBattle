import { assertNonnegativeSafeInteger } from "./assert.js";

type TupleIndex<K> = K extends `${infer I extends number}` ? I : never;

type PathKey<T> = [T] extends [readonly unknown[]]
    ? number extends T["length"]
        ? number
        : TupleIndex<keyof T>
    : Extract<T, readonly unknown[]> extends never
      ? keyof T
      : never;

type ValidPath<T, P extends readonly PropertyKey[]> = [T] extends [object]
    ? P extends readonly [
          infer K extends keyof T & PathKey<T>,
          ...infer Rest extends readonly PropertyKey[],
      ]
        ? Rest extends readonly []
            ? readonly [K]
            : readonly [K, ...ValidPath<T[K], Rest>]
        : never
    : never;

type PathWriter<T, P extends readonly PropertyKey[]> = P extends readonly [
    infer K,
    ...infer Rest extends readonly PropertyKey[],
]
    ? K extends keyof T
        ? Rest extends readonly []
            ? (value: Required<T>[K]) => void
            : PathWriter<T[K], Rest>
        : never
    : never;

// 下标可能指向多个位置时，写入值必须适用于每个位置。
type PathValue<T, P extends readonly PropertyKey[]> =
    PathWriter<T, P> extends (value: infer V) => void ? V : never;

export function replaceIn<T extends object, const P extends readonly PropertyKey[]>(
    state: T,
    path: P & ValidPath<T, P>,
    value: NoInfer<PathValue<T, P>>,
): T;
export function replaceIn(state: object, path: readonly PropertyKey[], value: unknown): object {
    return replaceAt(state, path, value, 0);
}

function replaceAt(
    state: object,
    path: readonly PropertyKey[],
    value: unknown,
    depth: number,
): object {
    const key = path[depth]!;
    const array = Array.isArray(state);
    if (array) {
        assertNonnegativeSafeInteger(key, "array index");

        if (!Object.hasOwn(state, key)) {
            throw new RangeError(`missing array element at index ${key}`);
        }
    }

    const current = (state as Readonly<Record<PropertyKey, unknown>>)[key];
    const next =
        depth === path.length - 1 ? value : replaceAt(current as object, path, value, depth + 1);

    if (Object.is(current, next)) {
        return state;
    }
    if (array) {
        const copy: unknown[] = state.slice();
        copy[key as number] = next;

        return copy;
    }

    return { ...state, [key]: next };
}
