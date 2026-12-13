import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { hpRatio } from "../../../../../core/battle/targeting/index.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { stun } from "../../../../../core/effects/abnormal/index.js";
import {
    barrier,
    isBarrier,
    setBarrierAmount,
    type BarrierEffect,
} from "../../../../../core/effects/protection/index.js";
import { secondsToTicks, TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    canReceiveHp,
    living,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { setHook, removeHook, update, type Unit } from "../../../../../core/unit/index.js";
import { cast } from "./cast.js";
import type { Parameters } from "./parameters.js";
import { allies, inRange, type Talents } from "./talent.js";
import type { Toska } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S1" }>;

type Target = Unit & Vitality;

const markId = "toska/s1-trigger";
const decayId = "toska/barrier-decay";

function shield(
    battle: BattleState,
    source: Ref<Toska>,
    target: Ref<Target>,
    amount: number,
    seconds: number,
) {
    const old = effects
        .forHost(battle, target)
        .filter(isBarrier)
        .find(
            (effect) =>
                effect.source === source &&
                effect.lifecycle !== "ENDING" &&
                effects
                    .forHost(battle, ref(effect))
                    .some((child) => child.definition.id === decayId),
        );
    if (old) {
        amount = Math.max(amount, old.state.amount);
        battle = effects.remove(battle, ref(old));
    }

    const definition = barrier(amount, true, 0, ["PHYSICAL", "ARTS", "TRUE"]);
    const initial: effects.Initial = {
        source,
        scopes: [],
        expiration: { type: "DEADLINE", tick: battle.tick + secondsToTicks(seconds) },
        enabled: true,
        resistable: false,
        durable: true,
    };
    const installed = effects.install(battle, target, definition, initial);
    battle = installed.state;

    if (!installed.value) {
        return battle;
    }

    const current = effects.get(battle, installed.value, definition);
    if (!current || current.lifecycle === "ENDING") {
        return battle;
    }

    const decay: effects.Definition<{ readonly next: number }, BarrierEffect> = {
        id: decayId,
        group: null,
        initialize: (state) => ({ next: state.tick + TICKS_PER_SECOND }),
        onTick(state, self) {
            const active = self.ref.host.get(state);
            if (!active || state.tick < self.state.next) {
                return state;
            }

            state = effects.setState(state, ref(self), { next: state.tick + TICKS_PER_SECOND });

            return setBarrierAmount(
                state,
                self.ref.host,
                Math.max(0, active.state.amount - amount / seconds),
            );
        },
    };

    return effects.install(battle, ref(current), decay, initial).state;
}

function mark(
    source: Ref<Toska>,
    power: number,
    skill: Skill,
    talents: Talents,
): effects.Definition<object, Target> {
    return {
        id: markId,
        group: { id: markId, type: "UNIQUE", partition: (_battle, owner) => owner },
        initialize: () => ({}),
        onInstall: (battle) => talents.applied(battle, source),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                setHook(damage.beforeReceive, {
                    id: `@effect/${self.id}/shield`,
                    priority: 0,
                    accepts: (_state, { request, basis }, pending) =>
                        pending.type !== "CANCELLED" &&
                        request.nature !== "LOSS" &&
                        basis.type !== "ELEMENTAL",
                    invoke(state, { request }, pending) {
                        state = effects.remove(state, ref(self));
                        state = shield(
                            state,
                            source,
                            self.ref.host,
                            power * skill.scale,
                            skill.seconds,
                        );
                        const attacker = request.source?.get(state);
                        if (
                            attacker &&
                            living(attacker) &&
                            hasSide(attacker) &&
                            attacker.side.value !== "ALLY"
                        ) {
                            state = effects.install(state, ref(attacker), stun, {
                                source,
                                scopes: [],
                                expiration: effects.duration(skill.stunTicks),
                                enabled: true,
                                resistable: true,
                                durable: false,
                            }).state;
                        }

                        return { state: talents.triggered(state, source), value: pending };
                    },
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(damage.beforeReceive, `@effect/${self.id}/shield`),
            ),
    };
}

export function createS1(skill: Skill, talents: Talents) {
    return cast<Target>(
        skill,
        "toska/s1",
        { type: "FIXED", durationTicks: 35, triggers: [{ type: "RELEASE", offsetTicks: 11 }] },
        (battle, unit) => {
            const eligible = allies(battle, unit)
                .filter(inRange(unit))
                .filter(
                    (target) =>
                        !effects
                            .forHost(battle, ref(target))
                            .some(
                                (effect) =>
                                    effect.definition.id === markId &&
                                    effect.lifecycle !== "ENDING",
                            ),
                );

            return topK(
                eligible,
                skill.targets,
                (left, right) => hpRatio(left, right) || right.ref.id - left.ref.id,
            ).map(ref);
        },
        (battle, host, self) => {
            for (const target of self.state.round.targets) {
                const unit = host.get(battle);
                if (!unit || !living(unit) || ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                battle = effects.install(
                    battle,
                    target,
                    mark(host, resolveAttack(battle, unit), skill, talents),
                    {
                        source: host,
                        scopes: [],
                        expiration: { type: "INFINITE" },
                        enabled: true,
                        resistable: false,
                        durable: true,
                    },
                ).state;
            }

            return battle;
        },
    );
}
