import * as targeting from "../../../../../../core/battle/targeting/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import { chain, topK } from "../../../../../../core/common/collection/order.js";
import { ref } from "../../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import * as skills from "../../../../../../core/unit/capability/skill/index.js";
import { createRelease, type AttackTiming } from "../../../../../common/actions/attack.js";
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
        applyWay: "RANGED",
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
                    .filter(
                        targeting.inRange(
                            unit.position,
                            fromTiles(unit.range.tiles, unit.occupancy.direction),
                        ),
                    ),
                1,
                chain(targeting.hpRatio, targeting.distance(unit.position)),
            );

            return target === undefined ? battle : launch(battle, host, ref(target)).state;
        },
        onEnd(battle, _host, self, _action, end) {
            const { activation } = self.state.round.data;

            return end.type === "FINISHED"
                ? skills.finish(battle, activation)
                : skills.cancel(battle, activation, end.reason);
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
                    { state: battle, value: { type: "TRUE", amount } },
                    null,
                ).state;

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                const unit = host.get(battle);
                if (
                    unit?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                const started = actions.start(battle, ref(unit.action.actions.get(action)!));

                return started.value === null
                    ? skills.cancel(started.state, ref(active), "INTERRUPTED")
                    : started.state;
            },
            onEnd(battle, host, active) {
                const execution = host.get(battle)?.action.actions.get(action)?.execution;

                return execution?.lifecycle === "ACTIVE" &&
                    execution.state.round.data.activation === ref(active)
                    ? actions.cancel(battle, ref(execution), "INTERRUPTED")
                    : battle;
            },
        },
    };

    return { action, skill: definition };
}
