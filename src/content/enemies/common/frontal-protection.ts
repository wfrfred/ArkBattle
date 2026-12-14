import { receiving } from "../../../core/battle/resource/hp/decrease.js";
import { World } from "../../../core/geometry/coordinate.js";
import { Hooks } from "../../../core/hook.js";
import { hasFacing, sign } from "../../../core/unit/capability/facing/index.js";

export function frontalProtection(ratio: number) {
    return Hooks.empty().set(receiving, {
        id: "enemy/frontal-protection",
        priority: 0,
        invoke(battle, context, pending) {
            if (
                pending.type !== "NORMAL" ||
                context.type !== "DAMAGE" ||
                context.request.nature === "LOSS" ||
                (context.basis.type !== "PHYSICAL" && context.basis.type !== "ARTS")
            ) {
                return { state: battle, value: pending };
            }

            const source = context.request.source?.get(battle);
            const self = context.request.target.get(battle);
            if (source === undefined || self === undefined || !hasFacing(self)) {
                return { state: battle, value: pending };
            }

            const columns = World.toTile(source.position)[0] - World.toTile(self.position)[0];

            return {
                state: battle,
                value:
                    columns * sign(self.facing.direction) > 0
                        ? { ...pending, amount: pending.amount * (1 - ratio) }
                        : pending,
            };
        },
    });
}
