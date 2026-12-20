import type { State as BattleState } from "../../../../core/battle/index.js";
import { sourceFormula } from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { invincible } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import { setCooldown } from "../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import { polarityDamage, switchPolarity, yin, yang } from "../../../terrain/yin-yang.js";
import { installPhase, rebirth } from "../../mechanics/rebirth.js";
import type { Parameters } from "./parameters.js";

function assign(battle: BattleState, host: Ref<Unit>, mode: typeof yin) {
    return effects.install(battle, host, mode, {
        source: host,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    }).state;
}

const phaseId = "free/reborn";

export function reborn(battle: BattleState, host: Ref<Unit>) {
    return hasEffectiveEffect(battle, host, { id: phaseId });
}

export function talents(p: Parameters) {
    const phase: effects.Definition<object, Unit & offense.Offense> = {
        id: phaseId,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: phaseId,
                    group: null,
                    value: [modifier({ multiplier: p.attackBonus })],
                }),
            ),
        onDisable: (battle, self) =>
            update(battle, self.ref.host, offense.removeAttackContribution(phaseId)),
    };

    return Hooks.empty()
        .set(entered, {
            id: "free/yin-yang",
            priority: 0,
            invoke: (battle, self) => ({
                state: assign(battle, ref(self), p.startsYang ? yang : yin),
                value: undefined,
            }),
        })
        .set(sourceFormula, polarityDamage(p.same, p.different))
        .merge(
            rebirth({
                ticks: p.rebirthTicks,
                ratio: 1,
                rechargeRatio: 0.5,
                retain: (effect) =>
                    effect.definition.id === yin.id || effect.definition.id === yang.id,
                onReturn(battle, host) {
                    battle = switchPolarity(battle, host);
                    const unit = host.get(battle);
                    if (unit?.lifecycle !== "ACTIVE" || !offense.hasOffense(unit)) {
                        return battle;
                    }

                    battle = effects.install(battle, ref(unit), phase, {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        durable: true,
                        resistable: false,
                    }).state;

                    for (const [id, ticks] of [
                        ["CrossAttack", p.cross.initialTicks],
                        [p.rebornShield.id, p.rebornShield.initialTicks],
                    ] as const) {
                        battle = setCooldown(battle, ref(unit.action.actions.get(id)!), {
                            periodTicks: ticks,
                            readyAtTick: battle.tick + ticks,
                        });
                    }

                    return installPhase(battle, host, invincible, p.invincibleTicks).state;
                },
            }),
        );
}
