import { beforeReceive } from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { advance, periodic, type PeriodicTimer } from "../../../../core/common/timer.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { blockable } from "../../../../core/unit/capability/blocking/index.js";
import * as movement from "../../../../core/unit/capability/locomotion/index.js";
import {
    hasOffense,
    setAttackContribution,
} from "../../../../core/unit/capability/offense/index.js";
import { shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { hpRatio, living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    entered,
    ref,
    removeHook,
    setHook,
    tick,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { blinkImmunity } from "../../../operators/defender/guardian/shu/s3/blink.js";
import type { Parameters } from "./parameters.js";

interface Guard {
    readonly timer: PeriodicTimer;
    readonly reduction: number;
}

export function huge({ stationaryReduction, movingReduction, durationFactor }: Parameters) {
    const id = "ju-beast/huge";
    const guard: effects.Definition<Guard, Unit & Vitality & movement.Locomotion> = {
        id,
        group: null,
        initialize: () => ({ timer: periodic(secondsToTicks(0.1)), reduction: 0 }),
        onEnable(battle, self) {
            const host = self.ref.host;
            const reference = ref(self);
            battle = effects.setRateContribution(battle, host, {
                id,
                group: null,
                value: {
                    applies: (_, effect) => effect.componentOf === null && effect.resistable,
                    factor: () => 1 / durationFactor,
                },
            });

            return update(
                battle,
                host,
                setHook(beforeReceive, {
                    id,
                    priority: 0,
                    invoke(state, { basis }, pending) {
                        if (
                            pending.type !== "NORMAL" ||
                            (basis.type !== "PHYSICAL" && basis.type !== "ARTS")
                        ) {
                            return { state, value: pending };
                        }

                        const { reduction } = reference.get(state)!.state;

                        return {
                            state,
                            value: { ...pending, amount: pending.amount * (1 - reduction) },
                        };
                    },
                }),
            );
        },
        onDisable(battle, self) {
            const host = self.ref.host;
            battle = effects.removeRateContribution(battle, host, id);

            return update(battle, host, removeHook(beforeReceive, id));
        },
        onTick(battle, self) {
            const { timer, triggered } = advance(self.state.timer, 1);
            let { reduction } = self.state;
            if (triggered) {
                const owner = self.ref.host.get(battle)!;
                reduction =
                    movement.isMoving(battle, owner) || shiftable.isUnbalanced(owner)
                        ? movingReduction
                        : stationaryReduction;
            }

            return effects.setState(battle, ref(self), { timer, reduction });
        },
    };

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (living(self) && movement.hasLocomotion(self)) {
                const host = ref(self);
                const initial = {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                } as const;
                battle = effects.install(battle, host, blinkImmunity, initial).state;
                battle = effects.install(battle, host, guard, initial).state;
            }

            return { state: battle, value: undefined };
        },
    });
}

export function overload({ attackBonus, speedFactor, volume }: Parameters["overload"]) {
    const id = "ju-beast/overload";
    const boost = compose(
        removeHook(tick, id),
        setAttackContribution({ id, group: null, value: [modifier({ multiplier: attackBonus })] }),
        movement.setSpeedContribution({
            id,
            group: null,
            value: [modifier({ finalScaler: speedFactor })],
        }),
        blockable.setVolumeContribution({ id, group: null, value: volume }),
    );

    return Hooks.empty().set(tick, {
        id,
        priority: 0,
        invoke(battle, previous) {
            const owner = ref(previous).get(battle)!;
            if (
                living(owner) &&
                hpRatio(owner) <= 0.5 &&
                hasOffense(owner) &&
                movement.hasLocomotion(owner) &&
                blockable.hasBlockable(owner)
            ) {
                battle = update(battle, ref(owner), boost);
            }

            return { state: battle, value: undefined };
        },
    });
}
