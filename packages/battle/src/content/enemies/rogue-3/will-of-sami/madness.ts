import type { State as BattleState } from "../../../../core/battle/index.js";
import { releaseFromWave } from "../../../../core/battle/schedule/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { shelter } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hpRatio,
    living,
    lossCommitted,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import { removeHook, update, type Unit } from "../../../../core/unit/index.js";

const madness: effects.Definition<object, Unit & Vitality> = {
    id: "will-of-sami/madness",
    group: null,
    initialize: () => ({}),
    onInstall(battle) {
        for (const unit of battle.schedule.waiting.wave) {
            battle = releaseFromWave(battle, unit);
        }

        return battle;
    },
};

export function isMad(battle: BattleState, host: Ref<Unit>) {
    return hasEffectiveEffect(battle, host, madness);
}

export function onHalfHealth(ratio: number) {
    const active = effects.composeEffect(madness, [shelter(ratio)]);

    return Hooks.empty().set(lossCommitted, {
        id: madness.id,
        priority: 0,
        invoke(battle, { request, application }) {
            const host = request.target;
            const unit = host.get(battle);
            if (application.hpLoss > 0 && unit && living(unit) && hpRatio(unit) <= 0.5) {
                battle = update(battle, host, removeHook(lossCommitted, madness.id));
                battle = effects.install(battle, host, active, {
                    source: host,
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
