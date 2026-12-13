import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { update, type Unit } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget } from "../../../../common/actions/attack.js";
import * as paidCast from "../../../../common/actions/paid-cast.js";
import { periodicMaxHpLoss, type LossState } from "../../../../common/effects/hp-loss.js";
import { timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { randomAlly } from "./targeting.js";
import type { Warfarin } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

function plasma(skill: Skill): effects.Definition<LossState, Unit & Vitality> {
    const id = "warfarin/plasma";

    return {
        id,
        group: { id, type: "DEFAULT", priority: skill.attack },
        ...periodicMaxHpLoss(skill.loss, skill.intervalTicks),
        onEnable(battle, self) {
            const target = self.ref.host.get(battle)!;

            return offense.hasOffense(target)
                ? update(
                      battle,
                      ref(target),
                      offense.setAttackContribution({
                          id,
                          group: null,
                          value: [modifier({ multiplier: skill.attack })],
                      }),
                  )
                : battle;
        },
        onDisable(battle, self) {
            const target = self.ref.host.get(battle);

            return target !== undefined && offense.hasOffense(target)
                ? update(battle, ref(target), offense.removeAttackContribution(id))
                : battle;
        },
    };
}

export function createS2(skill: Skill) {
    const buff = plasma(skill);
    const cast = createPrepared<object, { readonly activation: skills.ActivationRef }, Warfarin>({
        id: "warfarin/unstable-plasma",
        normalAttack: false,
        period: { type: "FIXED", ticks: 0 },
        applyWay: "NONE",
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const activation = source.skill.activation;
            if (activation?.lifecycle !== "ACTIVE") {
                return { state: battle, value: null };
            }

            const chosen = randomAlly(battle, source);

            return {
                state: chosen.state,
                value: {
                    hitType: null,
                    timing,
                    targets: [...chosen.value, host],
                    data: { activation: ref(activation) },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self) {
            for (const target of self.state.round.targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (canReceiveHp(battle, target)) {
                    battle = effects.install(battle, target, buff, {
                        source: host,
                        scopes: [],
                        resistable: false,
                        durable: false,
                        enabled: true,
                        expiration: { type: "DEADLINE", tick: battle.tick + skill.durationTicks },
                    }).state;
                }
            }

            return battle;
        },
        onEnd: (battle, _host, self, _action, end) =>
            paidCast.endActivation(battle, self.state.round.data.activation, end),
    });
    const definition: skills.Definition<object, object, Warfarin> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({ state: {}, duration: { type: "INFINITE" } }),
            onStart: (battle, host, self) =>
                paidCast.start(
                    actions.cancelForUnit(battle, host, "CAST"),
                    host,
                    ref(self),
                    cast,
                    "CAST_FAILED",
                ),
            onEnd: (battle, host, self) =>
                paidCast.cancel(
                    battle,
                    host,
                    ref(self),
                    cast,
                    (state) => state.round.data.activation,
                    "CAST_ENDED",
                ),
        },
    };

    return { cast, skill: definition };
}
