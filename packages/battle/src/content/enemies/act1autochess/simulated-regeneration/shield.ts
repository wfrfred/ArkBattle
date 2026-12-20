import * as decrease from "../../../../core/battle/resource/hp/decrease.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import * as effects from "../../../../core/effect/index.js";
import { blockFree } from "../../../../core/effects/abnormal/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import { side } from "../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { ref } from "../../../../core/unit/index.js";
import { circle } from "../../common/aura.js";
import { propRebirth } from "../../mechanics/rebirth.js";
import type { Parameters } from "./parameters.js";

const id = "enemy_acpupp[aura][interval]";

function shield(blocks: number) {
    return receivingEffect(
        id,
        { id, type: "DEFAULT", priority: -1 },
        () => ({ remaining: blocks }),
        0,
        (battle, self, context, pending) => {
            if (
                pending.amount <= 0 ||
                (context.basis.type !== "PHYSICAL" && context.basis.type !== "ARTS")
            ) {
                return { state: battle, value: pending };
            }

            const blocked = decrease.cancel(pending, "BLOCKED", context.forbidden);
            if (blocked.type === "CANCELLED") {
                battle =
                    self.state.remaining === 1
                        ? effects.remove(battle, effects.ref(self), "DEPLETED")
                        : effects.setState(battle, effects.ref(self), {
                              remaining: self.state.remaining - 1,
                          });
            }

            return { state: battle, value: blocked };
        },
    );
}

export function regeneration({ prop, blocks }: Parameters) {
    const protection = shield(blocks);
    const nearby = circle(1.8);

    return propRebirth({
        ...prop,
        bornTicks: 1,
        ratio: 0.5,
        onBorn(battle, host, scope) {
            const source = host.get(battle);
            if (source?.lifecycle !== "ACTIVE") {
                return battle;
            }

            // Ability0 在整个傀儡模式独立提供禁挡，BornAnim 结束只撤去过渡保护。
            battle = effects.install(battle, host, blockFree, {
                source: host,
                scopes: [scope],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: true,
                resistable: false,
            }).state;
            const targets = nearby(battle, source)
                .filter(side(source.side.value))
                .filter(living)
                .filter(isPresent)
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(allowsRestrictions(battle, source))
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (target === host || target.get(battle)?.lifecycle !== "ACTIVE") {
                    continue;
                }

                battle = effects.install(battle, target, protection, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    durable: false,
                    resistable: false,
                }).state;
            }

            return battle;
        },
    });
}
