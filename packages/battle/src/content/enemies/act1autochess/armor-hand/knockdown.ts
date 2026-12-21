import type { Spawn } from "../../../../core/battle/schedule/index.js";
import * as effects from "../../../../core/effect/index.js";
import { stun } from "../../../../core/effects/abnormal/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import * as layer from "../../../../core/unit/capability/layer/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { reassign } from "../../../../core/unit/capability/route/index.js";
import { isAlive } from "../../../../core/unit/capability/vitality/index.js";
import { compose, ref, remove, update } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import { returnHome } from "./return.js";
import type { ArmorHand, Definition } from "./unit.js";

export function knockdown(parameters: Parameters, home: Spawn, next: () => Definition) {
    const id = "armor-hand/knockdown";
    const vulnerable = receivingEffect(
        "armor-hand/vulnerable",
        null,
        () => ({}),
        0,
        (state, _self, _context, pending) => ({
            state,
            value:
                pending.type === "NORMAL"
                    ? { ...pending, amount: pending.amount * parameters.damageScale }
                    : pending,
        }),
    );
    const down: effects.Definition<object, ArmorHand> = {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;
            const hand = host.get(battle)!;
            battle = update(
                battle,
                host,
                compose(
                    layer.setContribution({
                        id,
                        group: { id: "layer", priority: 0 },
                        value: "GROUND",
                    }),
                    locomotion.setMode("WALK"),
                    locomotion.setRestriction({ id, group: null, value: { allows: () => false } }),
                    reassign(ref(hand.route.main), { ...hand.route.main.plan, destination: null }),
                ),
            );

            // The inner stun ends the outer damage window even when innate immunity suppresses control.
            const outer = ref(self);

            return effects.install(
                battle,
                host,
                {
                    ...stun,
                    onEnd: (state) => effects.remove(state, outer, "STUN_ENDED"),
                },
                {
                    source: host,
                    scopes: [outer],
                    enabled: true,
                    expiration: effects.duration(parameters.stunTicks),
                    resistable: true,
                    durable: false,
                },
            ).state;
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    layer.removeContribution(id),
                    locomotion.setMode("FLY"),
                    locomotion.removeRestriction(id),
                ),
            ),
        onEnd(battle, self) {
            const host = self.ref.host;
            const hand = host.get(battle);
            if (hand?.lifecycle !== "ACTIVE" || !isAlive(hand)) {
                return battle;
            }

            battle = returnHome(battle, hand, home, next());

            return remove(battle, host, { reason: "DEATH", killer: host });
        },
    };

    return effects.composeEffect(down, [vulnerable]);
}
