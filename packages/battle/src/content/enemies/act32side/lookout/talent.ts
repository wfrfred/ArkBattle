import * as targeting from "../../../../core/battle/targeting/index.js";
import { forHost, install } from "../../../../core/effect/index.js";
import { silenceable } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import {
    all,
    entered,
    ref,
    removeHook,
    removing,
    setHook,
    update,
    type RemovingHook,
} from "../../../../core/unit/index.js";
import { createExposure } from "../../mechanics/exposure.js";
import type { Parameters } from "./parameters.js";

export function exposeOnDeath({ exposeRadius, exposure }: Parameters): Hooks {
    const apply = createExposure(exposure);

    const onDeath: RemovingHook["invoke"] = (battle, { reason, unit }) => {
        if (reason !== "DEATH" || !hasSide(unit)) {
            return { state: battle, value: undefined };
        }

        const targets = all(battle)
            .filter(targeting.damage(unit)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(unit.position, [
                    { type: "CIRCLE", offset: [0, 0], radius: exposeRadius },
                ]),
            )
            .map(ref)
            .toArray();

        for (const target of targets) {
            if (
                !canReceiveHp(battle, target) ||
                forHost(battle, target).some(
                    (effect) =>
                        effect.definition.id === "trap_sheltr_mark" &&
                        effect.lifecycle === "ACTIVE",
                )
            ) {
                continue;
            }

            battle = apply(battle, ref(unit), target);
        }

        return { state: battle, value: undefined };
    };

    const passive = silenceable({
        id: "lookout/expose",
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(removing, {
                    id: `@effect/${self.id}/expose`,
                    priority: 0,
                    invoke: onDeath,
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(removing, `@effect/${self.id}/expose`)),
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
