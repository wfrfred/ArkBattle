import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import type { Definition } from "../../../../../core/effect/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";

export function damageTaken(scale: number): Definition<object, Unit & Vitality> {
    return {
        id: "tinman/buff-damage-taken",
        group: { id: "tinman/buff-damage-taken", type: "DEFAULT", priority: scale },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(damage.beforeReceive, {
                    id: `effect/${self.id}/tinman/buff-damage-taken`,
                    priority: 0,
                    invoke(state, { request }, previous) {
                        return {
                            state,
                            value:
                                request.attackType === "BUFF" && previous.type === "NORMAL"
                                    ? { ...previous, amount: previous.amount * scale }
                                    : previous,
                        };
                    },
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(damage.beforeReceive, `effect/${self.id}/tinman/buff-damage-taken`),
            ),
    };
}
