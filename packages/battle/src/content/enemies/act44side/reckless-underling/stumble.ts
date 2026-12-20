import { duration, install } from "../../../../core/effect/index.js";
import { stun } from "../../../../core/effects/abnormal/index.js";
import { Hooks } from "../../../../core/hook.js";
import { unbalance } from "../../../../core/unit/capability/shifting/index.js";

export function stumble(stunTicks: number) {
    return Hooks.empty().set(unbalance.ended, {
        id: "reckless-underling/stumble",
        priority: 0,
        invoke(battle, { unbalance: motion, reason }) {
            const host = motion.host;
            if (reason === "HOST_UNAVAILABLE" || host.get(battle)?.lifecycle !== "ACTIVE") {
                return { state: battle, value: undefined };
            }

            battle = install(battle, host, stun, {
                source: host,
                scopes: [],
                expiration: duration(stunTicks),
                enabled: true,
                resistable: true,
                durable: false,
            }).state;

            return { state: battle, value: undefined };
        },
    });
}
