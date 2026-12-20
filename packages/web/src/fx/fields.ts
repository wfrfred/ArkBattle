export type Fields = Record<string, unknown>;
export type Vec4 = [number, number, number, number];

export function record(value: unknown): Fields {
    return typeof value === "object" && value !== null && !Array.isArray(value)
        ? (value as Fields)
        : {};
}

export function list(value: unknown): unknown[] {
    return Array.isArray(value) ? value : [];
}

export function enabled(value: unknown): Fields | undefined {
    const fields = record(value);
    if (value && fields.enabled !== false && fields.m_Enabled !== false) {
        return fields;
    }
    return undefined;
}

export function num(value: unknown, fallback = 0): number {
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function vec3(value: unknown, fallback = 0) {
    const [x, y, z] = list(value);
    return [num(x, fallback), num(y, fallback), num(z, fallback)];
}

export function isVec4(value: unknown): value is Vec4 {
    return Array.isArray(value) && value.length === 4 && value.every(Number.isFinite);
}

export function keys(value: unknown): Vec4[] {
    return list(value).map((key) => {
        const [time, v, incoming, outgoing] = list(key);
        // Unity's infinite tangents are null in JSON. AUE holds the key at slopes >= 1e29.
        return [num(time), num(v), num(incoming, 1e30), num(outgoing, 1e30)];
    });
}

export function curve(value: unknown, fallback = 0) {
    const m = record(value);
    if (Array.isArray(m.curve)) {
        return { st: 1, sc: num(m.scalar, 1), cx: keys(m.curve) };
    }
    if (Array.isArray(m.maxCurve)) {
        return {
            st: 2,
            sc: num(m.scalar, 1),
            cx: keys(m.maxCurve),
            cn: keys(m.minCurve),
        };
    }
    if (typeof m.max === "number") {
        return { st: 3, sc: num(m.max), mn: num(m.min) };
    }
    return { st: 0, sc: num(value, fallback) };
}

export function canEmit(m: ReturnType<typeof curve>) {
    if (!m.cx) {
        return m.sc > 0 || (m.mn ?? 0) > 0;
    }
    return (
        m.sc !== 0 &&
        [...m.cx, ...(m.cn ?? [])].some(
            ([, v, i, o]) =>
                v !== 0 || (i !== 0 && Math.abs(i) < 1e29) || (o !== 0 && Math.abs(o) < 1e29),
        )
    );
}

export function gradient(value: unknown) {
    const source = record(value);
    // Prefab keys start with time. AUE interpolates the channels preceding the time.
    const c = list(source.color)
        .filter(isVec4)
        .map(([t, r, g, b]) => [r, g, b, t]);
    const a = list(source.alpha).map((key) => {
        const [t, alpha] = list(key);
        return [num(alpha, 1), num(t)];
    });
    return c.length && a.length ? { c, a } : undefined;
}

export function startColor(value: unknown) {
    const m = record(value);
    if (isVec4(m.min) && isVec4(m.max)) {
        return { st: 2, cmin: m.min, cmax: m.max };
    }
    if (m.maxGradient) {
        return { st: 3, gmin: gradient(m.minGradient), gmax: gradient(m.maxGradient) };
    }
    if (m.gradient || m.random) {
        return { st: m.random ? 4 : 1, gmax: gradient(m.gradient ?? m.random) };
    }
    return { st: 0, cmax: isVec4(value) ? value : [1, 1, 1, 1] };
}
