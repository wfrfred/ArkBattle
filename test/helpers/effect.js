import * as effects from "../../dist/core/effect/index.js";
import * as units from "../../dist/core/unit/index.js";
import * as decrease from "../../dist/core/battle/resource/hp/decrease.js";

export const battleEffectInitial = {
    resistable: false,
    durable: false,
    expiration: { type: "INFINITE" },
    enabled: true,
};

export const effectInitial = {
    source: null,
    scopes: [],
    ...battleEffectInitial,
};

export function blockOnce(priority = 0) {
    return {
        id: "test/block-once",
        group: null,
        initialize: () => ({}),
        onInstall(state, self) {
            const reference = effects.ref(self);
            return units.update(state, self.ref.host, units.setHook(decrease.receiving, {
                id: `test/block-once/${self.id}`,
                priority,
                invoke(state, context, pending) {
                    if (reference.get(state)?.lifecycle !== "ACTIVE" || context.type !== "DAMAGE" ||
                        context.request.nature === "LOSS" || pending.type === "CANCELLED" || pending.amount <= 0) {
                        return { state, value: pending };
                    }
                    const value = decrease.cancel(pending, "BLOCKED", context.forbidden);
                    return { state: value.type === "CANCELLED" ? effects.remove(state, reference, "DEPLETED") : state, value };
                },
            }));
        },
        onEnd: (state, self) => units.update(state, self.ref.host,
            units.removeHook(decrease.receiving, `test/block-once/${self.id}`)),
    };
}
