import { cancel } from "../../../../core/battle/resource/hp/decrease.js";
import { install, remove } from "../../../../core/effect/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import { Hooks } from "../../../../core/hook.js";
import { hasVitality } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref } from "../../../../core/unit/index.js";

const blockOnce = receivingEffect(
    "rhine-defense-member/shield",
    null,
    () => ({}),
    0,
    (battle, self, context, pending) => {
        const type = context.basis.type;
        if (pending.amount <= 0 || (type !== "PHYSICAL" && type !== "ARTS")) {
            return { state: battle, value: pending };
        }

        const blocked = cancel(pending, "BLOCKED", context.forbidden);

        return {
            state: blocked.type === "CANCELLED" ? remove(battle, ref(self), "DEPLETED") : battle,
            value: blocked,
        };
    },
);

export const shield = Hooks.empty().set(entered, {
    id: blockOnce.id,
    priority: 0,
    invoke(battle, self) {
        if (hasVitality(self)) {
            const host = ref(self);
            battle = install(battle, host, blockOnce, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: false,
            }).state;
        }

        return { state: battle, value: undefined };
    },
});
