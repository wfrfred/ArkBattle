import { install } from "../../../core/effect/index.js";
import { silenceable } from "../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../core/hook.js";
import { hasSide } from "../../../core/unit/capability/classification/index.js";
import { hasOffense } from "../../../core/unit/capability/offense/index.js";
import {
    entered,
    ref,
    removeHook,
    removing,
    setHook,
    update,
    type RemovingHook,
} from "../../../core/unit/index.js";
import { createBlast } from "./projectile.js";

export function deathBlast(attackScale: number): Hooks {
    const launch = createBlast(attackScale);

    const onDeath: RemovingHook["invoke"] = (battle, { reason, unit }) => {
        if (reason === "DEATH" && hasSide(unit) && hasOffense(unit)) {
            battle = launch(battle, unit);
        }

        return { state: battle, value: undefined };
    };

    const passive = silenceable({
        id: "infused-originium-slug/boom",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                setHook(removing, {
                    id: `@effect/${self.id}/boom`,
                    priority: 0,
                    invoke: onDeath,
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(removing, `@effect/${self.id}/boom`)),
    });

    return Hooks.empty().set(entered, {
        id: passive.id,
        priority: 0,
        invoke(battle, self) {
            const host = ref(self);
            const { state } = install(battle, host, passive, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                resistable: false,
                durable: true,
            });

            return { state, value: undefined };
        },
    });
}
