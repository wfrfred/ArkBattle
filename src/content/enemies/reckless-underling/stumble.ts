import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import { duration, install, type Definition } from "../../../core/effect/index.js";
import { stun } from "../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../core/hook.js";
import {
    shiftable,
    unbalance,
    type Unbalance,
} from "../../../core/unit/capability/shifting/index.js";
import { ref, tick, type Unit } from "../../../core/unit/index.js";

export function stumble(stunTicks: number) {
    const id = "reckless-underling/stumble";
    const waiting: Definition<object, Unit> = {
        id,
        group: { id, type: "UNIQUE" },
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            const host = self.ref.host;
            if (reason !== "CANCELLED" || host.get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return install(battle, host, stun, {
                source: host,
                scopes: [],
                expiration: duration(stunTicks),
                enabled: true,
                resistable: true,
                durable: false,
            }).state;
        },
    };

    function observe(battle: BattleState, motion: Ref<Unbalance>) {
        return install(battle, motion.host, waiting, {
            source: motion.host,
            scopes: [motion],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: true,
        }).state;
    }

    return Hooks.empty()
        .set(tick, {
            id,
            priority: 0,
            invoke(battle, previous) {
                const self = ref(previous).get(battle)!;
                const motion = shiftable.hasShiftable(self) ? self.shiftable.unbalance : null;
                if (motion?.lifecycle === "ACTIVE") {
                    battle = observe(battle, unbalance.ref(motion));
                }

                return { state: battle, value: undefined };
            },
        })
        .set(unbalance.forcedMoved, {
            id,
            priority: 0,
            invoke: (battle, event) => ({
                state: observe(battle, event.unbalance),
                value: undefined,
            }),
        });
}
