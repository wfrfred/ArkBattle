import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import type * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { create, faceTarget, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import { heal, lowestHp, wounded } from "../healing.js";
import { applyMercy, sleepingFirst, strike, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import type { Blemishine } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S3" }>;

function createAttack(skill: Skill) {
    return create<Blemishine>({
        id: "blemishine/s3-attack",
        normalAttack: true,
        applyWay: "MELEE",
        period: { type: "ATTACK_SPEED" },
        hitType: "PHYSICAL",
        timing: { ...timing, triggers: [{ type: "RELEASE", offsetTicks: 17 }] },
        onStart: faceTarget,
        select: (battle, host) => ({
            state: battle,
            value: sleepingFirst(battle, host.get(battle)!, false),
        }),
        output(battle, host, self) {
            const target = self.state.round.targets[0];
            if (!vitality.canReceiveHp(battle, target)) {
                return battle;
            }

            const request = damage.createRequest({
                source: host,
                target,
                attackType: "NORMAL",
                attackHit: roundHit(self.state.round),
                applyWay: "NONE",
                parameters: {
                    type: "ARTS",
                    attack: {
                        power: offense.resolveAttack(battle, host.get(battle)!),
                        multiplier: skill.artsScale,
                    },
                },
            });
            const formulated = damage.formula(battle, request, host, {
                exclude: [[damage.sourceFormula, null]],
            });
            battle = applyMercy(formulated);

            return ref(self).get(battle)?.lifecycle === "ACTIVE"
                ? strike(battle, host, self, 1)
                : battle;
        },
    });
}

function createHeal(
    skill: Skill,
): actions.Definition<object, Ref<Unit & vitality.Vitality>, Blemishine> {
    return {
        id: "blemishine/s3-heal",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const candidates = wounded(battle, host.get(battle)!, skill.range).filter(
                (target) => ref(target) !== host,
            );

            return { state: battle, value: lowestHp(battle, candidates, 1)[0] ?? null };
        },
        // Both damage outputs can trigger the same Heal before it yields its slot.
        onStart: (battle, host, self) => heal(battle, host, self, [self.state], skill.healScale),
        onTick: (battle, _host, self) => actions.finish(battle, ref(self)),
    };
}

export function createS3(skill: Skill, normal: string) {
    const attack = createAttack(skill);
    const healing = createHeal(skill);
    const { id, sp, cost } = skill;
    const bonus = (amount: number) => ({
        id,
        group: null,
        value: [modifier({ multiplier: amount })],
    });
    const definition: skills.Definition<object, object, Blemishine> = {
        id,
        sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            cost,
            requirement: cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, self) {
                const activation = ref(self);
                battle = resetAttack(battle, host, attack);

                if (activation.get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                const slot = ref(host.get(battle)!.action.actions.get(healing)!);

                return update(
                    battle,
                    host,
                    compose(
                        offense.setAttackContribution(bonus(skill.attack)),
                        vitality.setContribution("defense", bonus(skill.defense)),
                        setHook(damage.sourceOutput, {
                            id: "blemishine/heal-on-output",
                            priority: 0,
                            accepts: (battle) => activation.get(battle)?.lifecycle === "ACTIVE",
                            invoke: (battle, _context, amount) => ({
                                state: actions.start(battle, slot).state,
                                value: amount,
                            }),
                        }),
                    ),
                );
            },
            onEnd(battle, host) {
                battle = update(
                    battle,
                    host,
                    compose(
                        offense.removeAttackContribution(id),
                        vitality.removeContribution("defense", id),
                        removeHook(damage.sourceOutput, "blemishine/heal-on-output"),
                    ),
                );

                return resetAttack(battle, host, normal);
            },
        },
    };

    return { attack, healing, skill: definition };
}
