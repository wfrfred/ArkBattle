import { install } from "../../../../core/effect/index.js";
import { attackSpeed, berserk } from "../../../../core/effects/berserk.js";
import { Hooks } from "../../../../core/hook.js";
import { entered, ref } from "../../../../core/unit/index.js";
import { hasAction } from "../../../../core/unit/capability/action/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";

export function resolveBerserk(board: Blackboard) {
    return {
        maxBonus: value(board, "min_attack_speed"),
        minHpRatio: value(board, "min_hp_ratio"),
    };
}

export function berserkHooks(parameters: ReturnType<typeof resolveBerserk>): Hooks {
    const speed = berserk(attackSpeed, { ...parameters, sample: "HOST" });

    return Hooks.empty().set(entered, {
        id: "soloblade/berserk",
        priority: 0,
        invoke(battle, self) {
            if (hasAction(self)) {
                const host = ref(self);
                battle = install(battle, host, speed, {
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
