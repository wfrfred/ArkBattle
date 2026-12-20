import { receiving } from "../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hasLocomotion,
    setSpeedContribution,
} from "../../../../core/unit/capability/locomotion/index.js";
import { compose, ref, removeHook, update } from "../../../../core/unit/index.js";
import type { DuckLord } from "./unit.js";

const id = "duck-lord/run";

export function isRunning(self: DuckLord) {
    return self.locomotion.speed.contributions.some((entry) => entry.id === id);
}

export function run(speedBonus: number) {
    const start = compose(
        removeHook(receiving, id),
        setSpeedContribution({ id, group: null, value: [modifier({ multiplier: speedBonus })] }),
    );

    return Hooks.empty().set(receiving, {
        id,
        priority: 0,
        invoke(battle, context, pending) {
            if (
                context.type !== "DAMAGE" ||
                context.request.nature === "LOSS" ||
                pending.type === "CANCELLED"
            ) {
                return { state: battle, value: pending };
            }

            const self = context.request.target.get(battle);
            if (self?.lifecycle === "ACTIVE" && hasLocomotion(self)) {
                battle = update(battle, ref(self), start);
            }

            return { state: battle, value: pending };
        },
    });
}
