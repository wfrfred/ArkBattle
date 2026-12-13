import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { composeEffect, duration, install } from "../../../../../core/effect/index.js";
import { barrier } from "../../../../../core/effects/protection/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../../core/unit/capability/vitality/index.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { behavior, selection, slot, targets } from "../../direct-healing.js";
import { timing } from "./attack.js";
import { resistance } from "./aura.js";
import type { Parameters } from "./parameters.js";
import type { Nightingale } from "./unit.js";

export function createS2(skill: Extract<Parameters["skill"], { type: "S2" }>, normalLimit: number) {
    const id = "nightingale/arts-shield";
    const bonus = resistance(id, modifier({ addition: skill.resistance }), {
        id,
        type: "DEFAULT",
        priority: 0,
        partition: (_battle, source) => source,
    });

    return replacement.create<object, object, Nightingale>({
        ...slot,
        skill,
        normal: behavior<Nightingale>(timing, 1, normalLimit),
        enhanced: {
            ...selection<Nightingale>(timing, skill.limit),
            hasTarget: (battle, self) => targets(battle, self, skill.limit).length > 0,
            output(battle, host, execution) {
                const amount = resolveAttack(battle, host.get(battle)!) * skill.scale;
                const shield = composeEffect(barrier(amount, true, 0, ["ARTS"]), [bonus]);

                for (const target of execution.state.round.targets) {
                    const source = host.get(battle);
                    if (
                        source?.lifecycle !== "ACTIVE" ||
                        ref(execution).get(battle)?.lifecycle !== "ACTIVE"
                    ) {
                        break;
                    }
                    if (!canReceiveHp(battle, target)) {
                        continue;
                    }

                    const healed = healing.heal(battle, {
                        source: host,
                        target,
                        parameters: { power: resolveAttack(battle, source), multiplier: 1 },
                    });
                    battle = healed.state;

                    if (healed.value.type === "APPLIED" && canReceiveHp(battle, target)) {
                        battle = install(battle, target, shield, {
                            source: host,
                            scopes: [],
                            enabled: true,
                            resistable: false,
                            durable: false,
                            expiration: duration(skill.durationTicks),
                        }).state;
                    }
                }

                return battle;
            },
        },
    });
}
