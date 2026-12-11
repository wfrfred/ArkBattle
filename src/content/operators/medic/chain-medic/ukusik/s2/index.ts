import * as targeting from "../../../../../../core/battle/targeting/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import { chain, topK } from "../../../../../../core/common/collection/order.js";
import { ref } from "../../../../../../core/common/ref.js";
import { resolveRange } from "../../../../../../core/unit/capability/range/index.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { createRelease, type AttackTiming } from "../../../../../common/actions/attack.js";
import * as paidCast from "../../../../../common/actions/paid-cast.js";
import { launcher } from "../../projectile.js";
import { recipients } from "../../targeting.js";
import { healingChain } from "../attack.js";
import { attachment } from "./effect.js";
import type { Parameters } from "../parameters.js";
import type { Ukusik } from "../unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

const timing: AttackTiming = {
    type: "FIXED",
    durationTicks: 45,
    triggers: [{ type: "RELEASE", offsetTicks: 18 }],
};

function createCast(parameters: Parameters, skill: Skill) {
    const launch = launcher(
        "projectile_chr_turdus_s2",
        healingChain(parameters),
        1,
        attachment(skill),
    );

    return createRelease<object, { readonly activation: skills.ActivationRef }, Ukusik>({
        id: "ukusik/cast-sustaining-chain",
        normalAttack: false,
        period: { type: "FIXED", ticks: 0 },
        applyWay: "NONE",
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const active = host.get(battle)?.skill.activation;

            return {
                state: battle,
                value:
                    active?.lifecycle === "ACTIVE"
                        ? { hitType: null, timing, data: { activation: ref(active) } }
                        : null,
            };
        },
        output(battle, host) {
            const unit = host.get(battle)!;
            const [target] = topK(
                recipients(battle, unit)
                    .filter(targeting.inLayers(["GROUND"]))
                    .filter(targeting.inRange(unit.position, resolveRange(unit))),
                1,
                chain(targeting.hpRatio, targeting.distance(unit.position)),
            );

            return target === undefined ? battle : launch(battle, host, ref(target)).state;
        },
        onEnd(battle, _host, self, _action, end) {
            const { activation } = self.state.round.data;

            return paidCast.endActivation(battle, activation, end);
        },
    });
}

export function createS2(parameters: Parameters, skill: Skill) {
    const action = createCast(parameters, skill);
    const definition: skills.Definition<object, object, Ukusik> = {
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
            onStart(battle, host, active) {
                const amount = host.get(battle)!.vitality.health.hp * skill.hpLossRatio;
                const request = damage.createRequest({
                    attackHit: null,
                    source: host,
                    target: host,
                    applyWay: "NONE",
                    nature: "LOSS",
                    hitRecovery: false,
                    parameters: { type: "TRUE", attack: { power: amount } },
                });
                battle = damage.applyDamage(
                    request,
                    {
                        state: battle,
                        value: {
                            type: "TRUE",
                            power: amount,
                            formulaAmount: amount,
                            output: { type: "NORMAL", amount },
                        },
                    },
                    null,
                ).state;

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                return paidCast.start(battle, host, ref(active), action, "INTERRUPTED");
            },
            onEnd(battle, host, active) {
                return paidCast.cancel(
                    battle,
                    host,
                    ref(active),
                    action,
                    (state) => state.round.data.activation,
                    "INTERRUPTED",
                );
            },
        },
    };

    return { action, skill: definition };
}
