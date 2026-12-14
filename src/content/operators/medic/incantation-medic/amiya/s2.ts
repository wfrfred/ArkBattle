import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { sort } from "../../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as locomotion from "../../../../../core/unit/capability/locomotion/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { compose, optional, update, type Unit } from "../../../../../core/unit/index.js";
import { createRelease, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import { hatred } from "../../../../common/targeting.js";
import * as uses from "../../../common/skill-uses.js";
import { candidates, visionAttack } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { enter, recover } from "./talent.js";
import type { Amiya } from "./unit.js";

type Vision = Extract<Parameters["skill"], { type: "S2" }>;

function debuff(skill: Vision): effects.Definition<object, Unit> {
    const id = "amiya-medic/vision-debuff";

    return {
        id,
        group: { id, type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                compose(
                    optional(
                        actions.hasAction,
                        actions.setSpeedContribution({
                            id,
                            group: null,
                            value: [modifier({ addition: skill.attackSpeed })],
                        }),
                    ),
                    optional(
                        locomotion.hasLocomotion,
                        locomotion.setSpeedContribution({
                            id,
                            group: null,
                            value: [modifier({ multiplier: skill.moveSpeed })],
                        }),
                    ),
                ),
            );
        },
        onDisable(battle, self) {
            return update(
                battle,
                self.ref.host,
                compose(
                    optional(actions.hasAction, actions.removeSpeedContribution(id)),
                    optional(locomotion.hasLocomotion, locomotion.removeSpeedContribution(id)),
                ),
            );
        },
    };
}

interface Opening {
    readonly targets: readonly Ref<Unit & Vitality>[];
}

function createOpening(skill: Vision) {
    const penalty = debuff(skill);

    return createRelease<object, Opening, Amiya>({
        id: "amiya-medic/vision-begin",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (state) => ({ state, value: {} }),
        prepare(battle, host) {
            const targets = sort(candidates(battle, host.get(battle)!), hatred(battle)).map(ref);

            return {
                state: battle,
                value: {
                    hitType: "ARTS",
                    data: { targets },
                    timing: {
                        type: "FIXED",
                        durationTicks: 55,
                        triggers: [{ type: "RELEASE", offsetTicks: 33 }],
                    },
                },
            };
        },
        onStart(battle, host) {
            const stacks = candidates(battle, host.get(battle)!)
                .take(skill.maxStacks)
                .toArray().length;

            return update(
                battle,
                host,
                offense.setAttackContribution({
                    id: skill.id,
                    group: null,
                    value: [modifier({ multiplier: skill.attackPerTarget * stacks })],
                }),
            );
        },
        output(battle, host, self) {
            const { round } = self.state;

            for (const target of round.data.targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = effects.install(battle, target, penalty, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    durable: false,
                    resistable: false,
                    expiration: effects.duration(skill.debuffTicks),
                }).state;
                const source = host.get(battle);
                if (
                    source?.lifecycle !== "ACTIVE" ||
                    ref(self).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    break;
                }

                const request = damage.createRequest({
                    source: host,
                    target,
                    attackHit: roundHit(round),
                    applyWay: "MELEE",
                    parameters: {
                        type: "ARTS",
                        attack: {
                            power: offense.resolveAttack(battle, source),
                            multiplier: skill.scale,
                        },
                    },
                });
                battle = damage.deal(battle, request).state;
            }

            return battle;
        },
    });
}

export function createS2(p: Parameters, skill: Vision) {
    const attack = visionAttack();
    const opening = createOpening(skill);
    const applyTalent = enter(p);
    const definition: skills.Definition<uses.State, object, Amiya> = {
        id: skill.id,
        sp: skill.sp,
        onEnter(battle, host, self) {
            battle = update(battle, host, uses.track(self, skill.uses));

            return applyTalent(battle, host);
        },
        initialize: (state) => ({ state, value: { uses: 0 } }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            accepts: (battle, _host, self) => uses.available(battle, self, skill.uses),
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = resetAttack(battle, host, attack);

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                battle = recover(battle, host, ref(active), p.talent);

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return actions.start(battle, ref(host.get(battle)!.action.actions.get(opening.id)!))
                    .state;
            },
            onEnd(battle, host) {
                battle = update(battle, host, offense.removeAttackContribution(skill.id));

                return resetAttack(battle, host, "normal-attack");
            },
        },
    };

    return { definition, opening, attack };
}
