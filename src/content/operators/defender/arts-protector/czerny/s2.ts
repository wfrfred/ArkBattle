import type { State as BattleState } from "../../../../../core/battle/index.js";
import { receiving, type ReceivingHook } from "../../../../../core/battle/resource/hp/decrease.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import * as targetable from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { createRelease, resetAttack, roundHit } from "../../../../common/actions/attack.js";
import { strike } from "../attack.js";
import { moduleHookId, reflectArts } from "../trait.js";
import type { Parameters } from "./parameters.js";
import type { Czerny } from "./unit.js";

interface State {
    readonly stacks: number;
}

interface Round {
    readonly targets: readonly Ref<Unit & vitality.Vitality>[];
}

const stackId = "czerny/received-stack";

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    moduleScale: number | undefined,
    normal: string,
    special: string,
) {
    const final = createRelease<object, Round, Czerny>({
        id: "czerny/final-attack",
        normalAttack: false,
        applyWay: "MELEE",
        period: { type: "FIXED", ticks: 0 },
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const source = host.get(battle)!;
            const targets = all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(skill.finalRange, source.occupancy.direction),
                    ),
                )
                .map(ref)
                .toArray();

            return {
                state: battle,
                value: {
                    hitType: "ARTS",
                    timing: {
                        type: "FIXED",
                        durationTicks: 45,
                        triggers: [{ type: "RELEASE", offsetTicks: 15 }],
                    },
                    data: { targets },
                },
            };
        },
        output(battle, host, self) {
            for (const target of self.state.round.data.targets) {
                if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = strike(
                    battle,
                    host,
                    target,
                    "ARTS",
                    skill.finalScale,
                    roundHit(self.state.round),
                    moduleScale,
                );
            }

            return battle;
        },
    });

    function stack(host: Ref<Czerny>, active: Ref<skills.Activation<State>>): ReceivingHook {
        return {
            id: stackId,
            priority: -10,
            invoke(battle, context, pending) {
                const current = active.get(battle);
                if (
                    current?.lifecycle !== "ACTIVE" ||
                    context.type !== "DAMAGE" ||
                    context.request.nature === "LOSS" ||
                    (context.request.attackType !== "NORMAL" &&
                        context.request.attackType !== "SPLASH") ||
                    current.state.stacks >= skill.maxStacks
                ) {
                    return { state: battle, value: pending };
                }

                const stacks = current.state.stacks + 1;
                battle = skills.setActivationState(battle, active, { stacks });

                return {
                    state: update(
                        battle,
                        host,
                        offense.setAttackContribution({
                            id: stackId,
                            group: null,
                            value: [modifier({ multiplier: stacks * skill.attackPerHit })],
                        }),
                    ),
                    value: pending,
                };
            },
        };
    }

    const begin = compose(
        vitality.setMaxHpContribution({
            id: skill.id,
            group: null,
            value: [modifier({ multiplier: skill.maxHp })],
        }),
        targetable.setTauntContribution({
            id: skill.id,
            group: null,
            value: [modifier({ addition: skill.taunt })],
        }),
    );
    const end = compose(
        vitality.removeMaxHpContribution(skill.id),
        targetable.removeTauntContribution(skill.id),
        offense.removeAttackContribution(stackId),
        removeHook(receiving, stackId),
        removeHook(receiving, moduleHookId),
    );

    const definition: skills.Definition<object, State, Czerny> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: { stacks: 0 },
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = update(battle, host, begin);

                if (moduleScale !== undefined) {
                    battle = update(
                        battle,
                        host,
                        setHook(receiving, reflectArts(moduleHookId, moduleScale)),
                    );
                }

                battle = update(battle, host, setHook(receiving, stack(host, ref(active))));

                return resetAttack(battle, host, special);
            },
            onTick(battle, host, active) {
                if (battle.tick - active.startedAtTick !== skill.finalDelay) {
                    return battle;
                }

                battle = resetAttack(battle, host, final);
                const source = host.get(battle);

                return source?.lifecycle === "ACTIVE" &&
                    ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? actions.start(battle, ref(source.action.actions.get(final)!)).state
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(update(battle, host, end), host, normal),
        },
    };

    function select(battle: BattleState, self: Czerny) {
        const active = self.skill.activation;
        if (active?.lifecycle !== "ACTIVE") {
            return { state: battle, value: [normal] };
        }

        return {
            state: battle,
            value: battle.tick - active.startedAtTick >= skill.finalDelay ? [] : [special],
        };
    }

    return { final, skill: definition, select };
}
