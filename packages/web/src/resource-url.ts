export function resourceBase(baseUrl: string): URL {
    const base = new URL(baseUrl, typeof window === "undefined" ? undefined : window.location.href);
    if (!base.pathname.endsWith("/")) {
        base.pathname += "/";
    }
    base.hash = "";
    base.search = "";
    return base;
}

export function resourceUrl(base: URL, value: unknown): string | undefined {
    if (typeof value !== "string" || value.length === 0) {
        return undefined;
    }
    try {
        const url = new URL(value, base);

        return url.origin === base.origin && url.pathname.startsWith(base.pathname)
            ? url.href
            : undefined;
    } catch {
        return undefined;
    }
}
