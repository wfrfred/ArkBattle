import { install, type Definition } from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { shiftable, unbalance } from "../../../../core/unit/capability/shifting/index.js";
import { living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { ref, tick, type Unit } from "../../../../core/unit/index.js";
import { periodicFixedHpLoss, type LossState } from "../../../common/effects/hp-loss.js";

export function bleed(loss: number, intervalTicks: number) {
    const id = "icefield-arts-guard/bleed";
    const bleeding: Definition<LossState, Unit & Vitality> = {
        id,
        group: { id, type: "UNIQUE" },
        ...periodicFixedHpLoss(loss, intervalTicks),
    };

    return Hooks.empty().set(tick, {
        id,
        priority: 0,
        invoke(battle, previous) {
            const self = ref(previous).get(battle)!;
            if (living(self) && shiftable.hasShiftable(self)) {
                const motion = self.shiftable.unbalance;
                if (motion?.lifecycle === "ACTIVE") {
                    battle = install(battle, ref(self), bleeding, {
                        source: null,
                        scopes: [unbalance.ref(motion)],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: false,
                    }).state;
                }
            }

            return { state: battle, value: undefined };
        },
    });
}
