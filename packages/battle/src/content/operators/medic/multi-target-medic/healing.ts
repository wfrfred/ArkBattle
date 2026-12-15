import * as increase from "../../../../core/battle/resource/hp/increase.js";
import { ref, type Definition } from "../../../../core/effect/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { setHook, removeHook, update, type Unit } from "../../../../core/unit/index.js";

export function receivedHealing(id: string, scale: number): Definition<object, Unit & Vitality> {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onInstall(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(increase.receiving, {
                    id: `@effect/${self.id}/${id}`,
                    priority: 0,
                    invoke(state, context, pending) {
                        return {
                            state,
                            value:
                                reference.get(state)?.lifecycle === "ACTIVE" &&
                                context.type === "HEALING" &&
                                pending.type === "NORMAL"
                                    ? { ...pending, amount: pending.amount * scale }
                                    : pending,
                        };
                    },
                }),
            );
        },
        onEnd: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(increase.receiving, `@effect/${self.id}/${id}`),
            ),
    };
}
