import { install, type Definition } from "../../../core/effect/index.js";
import { Hooks } from "../../../core/hook.js";
import { entered, ref, type Unit } from "../../../core/unit/index.js";

export const soul: Definition<object, Unit> = {
    id: "soul-vortex/soul",
    group: null,
    initialize: () => ({}),
};

export const soulMark = Hooks.empty().set(entered, {
    id: soul.id,
    priority: 0,
    invoke(battle, self) {
        const host = ref(self);
        const { state } = install(battle, host, soul, {
            source: host,
            scopes: [],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        });

        return { state, value: undefined };
    },
});
