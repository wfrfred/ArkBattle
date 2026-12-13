import type { State as BattleState } from "../../../../../../core/battle/index.js";
import * as damage from "../../../../../../core/battle/resource/hp/damage/index.js";
import { receiving } from "../../../../../../core/battle/resource/hp/decrease.js";
import { ref, type Ref } from "../../../../../../core/common/ref.js";
import * as effects from "../../../../../../core/effect/index.js";
import { isInvincible } from "../../../../../../core/effects/protection/index.js";
import { TICKS_PER_SECOND } from "../../../../../../core/tick.js";
import { side } from "../../../../../../core/unit/capability/classification/index.js";
import { living, type Vitality } from "../../../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../../core/unit/index.js";
import type { S3 } from "../parameters.js";

type Host = Unit & Vitality;

type Pulse = effects.Definition<{ readonly nextTick: number }, Host>;

function everySecond(
    trigger: (battle: BattleState, host: Ref<Host>) => BattleState,
): Pick<Pulse, "initialize" | "onTick"> {
    return {
        initialize: (battle) => ({ nextTick: battle.tick + TICKS_PER_SECOND }),
        onTick(battle, self) {
            if (battle.tick < self.state.nextTick) {
                return battle;
            }

            battle = effects.setState(battle, ref(self), {
                nextTick: battle.tick + TICKS_PER_SECOND,
            });

            return trigger(battle, self.ref.host);
        },
    };
}

function burn(power: number): Pulse {
    const id = "hoederer/burn";

    return {
        id,
        group: { id, type: "UNIQUE", partition: (_battle, source) => source },
        ...everySecond(
            (battle, target) =>
                damage.deal(
                    battle,
                    damage.createRequest({
                        source: null,
                        killer: null,
                        target,
                        attackHit: null,
                        attackType: "BUFF",
                        applyWay: "NONE",
                        hitRecovery: true,
                        parameters: { type: "TRUE", attack: { power } },
                    }),
                ).state,
        ),
    };
}

const enemy = side("ENEMY");

export function smoke(skill: S3): Pulse {
    const child = burn(skill.burn);
    const amount = skill.loss;

    return {
        id: "hoederer/smoke",
        group: null,
        ...everySecond((battle, host) => {
            const request = damage.createRequest({
                source: host,
                target: host,
                attackHit: null,
                applyWay: "NONE",
                nature: "LOSS",
                hitRecovery: false,
                parameters: { type: "TRUE", attack: { power: amount } },
            });

            return damage.apply({
                state: battle,
                request,
                value: {
                    basis: { type: "TRUE", power: amount },
                    initial: { type: "NORMAL", amount },
                },
            }).state;
        }),
        onEnable(battle, self) {
            const host = self.ref.host;

            function ignite(battle: BattleState, other: Ref<Unit> | null) {
                const target = other?.get(battle);
                if (
                    !target ||
                    !living(target) ||
                    !enemy(target) ||
                    isInvincible(battle, ref(target))
                ) {
                    return battle;
                }

                return effects.install(battle, ref(target), child, {
                    source: host,
                    scopes: [ref(self)],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state;
            }

            return update(
                battle,
                host,
                compose(
                    setHook(damage.sourceOutput, {
                        id: `@effect/${self.id}/dealt`,
                        priority: 0,
                        accepts: (_battle, { request }) => request.nature !== "LOSS",
                        invoke: (battle, { request }, value) => ({
                            state: ignite(battle, request.target),
                            value,
                        }),
                    }),
                    setHook(receiving, {
                        id: `@effect/${self.id}/received`,
                        priority: 0,
                        invoke: (battle, context, value) => ({
                            state:
                                context.type === "DAMAGE" && context.request.nature !== "LOSS"
                                    ? ignite(battle, context.request.source)
                                    : battle,
                            value,
                        }),
                    }),
                ),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    removeHook(damage.sourceOutput, `@effect/${self.id}/dealt`),
                    removeHook(receiving, `@effect/${self.id}/received`),
                ),
            ),
    };
}
