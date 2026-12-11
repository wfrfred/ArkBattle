import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as decrease from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import {
    install,
    ref,
    setState,
    type Definition as EffectDefinition,
} from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { setHook, removeHook, update, type Unit } from "../../../../../core/unit/index.js";
import { createPrepared, resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { behavior } from "../action.js";
import { timing, slot } from "./attack.js";
import { aura } from "./aura.js";
import type { Parameters } from "./parameters.js";
import type { RoseSalt } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S2" }>;

type Recipient = Unit & Vitality;

function loss(
    amount: number,
    skill: Skill,
): EffectDefinition<{ readonly nextPulse: number; readonly amount: number }, Recipient> {
    return {
        id: "rose-salt/deferred-loss",
        group: null,
        initialize: (battle) => ({ amount, nextPulse: battle.tick + skill.intervalTicks }),
        onTick(battle, self) {
            if (battle.tick < self.state.nextPulse || !canReceiveHp(battle, self.ref.host)) {
                return battle;
            }

            battle = setState(battle, ref(self), {
                ...self.state,
                nextPulse: self.state.nextPulse + skill.intervalTicks,
            });
            const source = self.source?.get(battle) === undefined ? null : self.source;
            const { amount } = self.state;
            const request = damage.createRequest({
                attackHit: null,
                source,
                killer: self.source,
                target: self.ref.host,
                nature: "LOSS",
                applyWay: "NONE",
                attackType: "NORMAL",
                hitRecovery: false,
                parameters: { type: "TRUE", attack: { power: amount } },
            });

            return damage.applyDamage(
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
        },
    };
}

function defer(skill: Skill): EffectDefinition<object, Recipient> {
    const id = "rose-salt/damage-delay";

    return {
        id,
        group: null,
        initialize: () => ({}),
        onInstall(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(decrease.receiving, {
                    id: `@effect/${self.id}/${id}`,
                    priority: -1000,
                    invoke(state, context, pending) {
                        if (
                            reference.get(state)?.lifecycle !== "ACTIVE" ||
                            context.type !== "DAMAGE" ||
                            context.request.nature === "LOSS" ||
                            pending.type !== "NORMAL" ||
                            pending.amount <= 0 ||
                            (context.calculated.type !== "PHYSICAL" &&
                                context.calculated.type !== "ARTS")
                        ) {
                            return { state, value: pending };
                        }

                        const delayed = pending.amount * skill.ratio;
                        if (delayed === 0) {
                            return { state, value: pending };
                        }

                        state = install(
                            state,
                            self.ref.host,
                            loss((delayed * skill.intervalTicks) / skill.lossTicks, skill),
                            {
                                source: self.source,
                                scopes: [],
                                resistable: false,
                                durable: false,
                                enabled: true,
                                expiration: {
                                    type: "DEADLINE",
                                    tick: state.tick + skill.lossTicks,
                                },
                            },
                        ).state;

                        return { state, value: { ...pending, amount: pending.amount - delayed } };
                    },
                }),
            );
        },
        onEnd: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(decrease.receiving, `@effect/${self.id}/${id}`),
            ),
    };
}

export function createS2(skill: Skill, normal: Pick<actions.Definition, "id">) {
    const attack = createPrepared<object, object, RoseSalt>({
        ...slot,
        id: "rose-salt/long-acting",
        ...behavior<RoseSalt>({ ...timing, durationTicks: 45 }, 1),
    });
    const field = aura("rose-salt/damage-delay-field", defer(skill));
    const bonus = actions.setIntervalContribution({
        id: skill.id,
        group: null,
        value: [modifier({ addition: skill.intervalDeltaTicks })],
    });
    const opening = startup.create("rose-salt/skill-startup", 10);
    const definition = {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: opening.id,
            cost: skill.cost,
            requirement: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = resetAttack(update(battle, host, bonus), host, attack);

                if (ref(active).get(battle)?.lifecycle !== "ACTIVE") {
                    return battle;
                }

                return install(battle, host, field, {
                    source: host,
                    scopes: [ref(active)],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            },
            onEnd: (battle, host) =>
                resetAttack(
                    update(battle, host, actions.removeIntervalContribution(skill.id)),
                    host,
                    normal,
                ),
        },
    } satisfies Definition<object, object, RoseSalt>;

    const select: NonNullable<RoseSalt["definition"]["action"]["select"]> = (battle, self) => {
        const active = self.skill.activation;
        if (active?.lifecycle !== "ACTIVE") {
            return { state: battle, value: [normal.id] };
        }

        return { state: battle, value: [attack.id] };
    };

    return { opening, attack, skill: definition, select };
}
