export function by<T, V>(
    project: (value: T) => V,
    predicate: (value: V) => boolean,
): (value: T) => boolean {
    return (value) => predicate(project(value));
}

export function and<T>(...predicates: readonly ((value: T) => boolean)[]): (value: T) => boolean {
    return (value) => predicates.every((predicate) => predicate(value));
}
