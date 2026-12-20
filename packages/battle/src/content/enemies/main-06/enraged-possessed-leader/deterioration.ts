import { install, type Definition } from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import { hasVitality, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { entered, ref, type Unit } from "../../../../core/unit/index.js";
import { periodicFixedHpLoss, type LossState } from "../../../common/effects/hp-loss.js";

export function deterioration(loss: number) {
    const decay: Definition<LossState, Unit & Vitality> = {
        id: "enraged-possessed-leader/deterioration",
        group: null,
        ...periodicFixedHpLoss(loss, TICKS_PER_SECOND),
    };

    return Hooks.empty().set(entered, {
        id: decay.id,
        priority: 0,
        invoke(battle, self) {
            if (hasVitality(self)) {
                battle = install(battle, ref(self), decay, {
                    source: null,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
