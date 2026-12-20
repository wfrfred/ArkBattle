import { create as modifier } from "../../../../core/common/modifier.js";
import { install, type Definition } from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hasTargetable,
    removeTauntContribution,
    setTauntContribution,
    type Targetable,
} from "../../../../core/unit/capability/targetable/capability.js";
import { entered, ref, update, type Unit } from "../../../../core/unit/index.js";

export function taunt(bonus: number): Hooks {
    const passive: Definition<object, Unit & Targetable> = {
        id: "guerrilla-shieldguard/taunt",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setTauntContribution({
                    id: `@effect/${self.id}/taunt`,
                    group: null,
                    value: [modifier({ addition: bonus })],
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeTauntContribution(`@effect/${self.id}/taunt`)),
    };

    return Hooks.empty().set(entered, {
        id: passive.id,
        priority: 0,
        invoke(battle, self) {
            if (hasTargetable(self)) {
                const host = ref(self);
                battle = install(battle, host, passive, {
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
}
