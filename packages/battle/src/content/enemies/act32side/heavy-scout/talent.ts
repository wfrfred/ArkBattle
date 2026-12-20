import * as targeting from "../../../../core/battle/targeting/index.js";
import { install } from "../../../../core/effect/index.js";
import { silenceable } from "../../../../core/effects/abnormal/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import { Hooks } from "../../../../core/hook.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import { hasVitality } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref } from "../../../../core/unit/index.js";
import { createExposure, type Exposure } from "../../mechanics/exposure.js";

export function expose(exposure: Exposure): Hooks {
    const apply = createExposure(exposure);
    const passive = silenceable(
        receivingEffect(
            "heavy-scout/expose",
            null,
            () => ({}),
            0,
            (battle, self, context, pending) => {
                const scout = self.ref.host.get(battle);
                const attacker = context.request.source?.get(battle);
                if (
                    scout !== undefined &&
                    hasSide(scout) &&
                    attacker !== undefined &&
                    targeting.damage(scout)(battle)(attacker) &&
                    targeting.inCategories(["DEFAULT"])(attacker)
                ) {
                    battle = apply(battle, self.ref.host, ref(attacker));
                }

                return { state: battle, value: pending };
            },
        ),
    );

    return Hooks.empty().set(entered, {
        id: passive.id,
        priority: 0,
        invoke(battle, self) {
            if (hasVitality(self)) {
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
