export const battleEffectInitial = {
    expiration: { type: "INFINITE" },
    enabled: true,
};

export const effectInitial = {
    source: null,
    scopes: [],
    ...battleEffectInitial,
};
