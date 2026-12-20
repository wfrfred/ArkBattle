import { receiving } from "../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { hasAction, setSpeedContribution } from "../../../../core/unit/capability/action/index.js";
import {
    hasTargetable,
    setTauntContribution,
} from "../../../../core/unit/capability/targetable/capability.js";
import { compose, entered, ref, update } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function shield({ protection, speedBonus }: Parameters) {
    const id = "aberrant-beast/shield";

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke(battle, self) {
                if (hasAction(self) && hasTargetable(self)) {
                    battle = update(
                        battle,
                        ref(self),
                        compose(
                            setTauntContribution({
                                id,
                                group: null,
                                value: [modifier({ addition: 1 })],
                            }),
                            setSpeedContribution({
                                id,
                                group: null,
                                value: [modifier({ addition: speedBonus })],
                            }),
                        ),
                    );
                }

                return { state: battle, value: undefined };
            },
        })
        .set(receiving, {
            id,
            priority: 0,
            invoke(battle, context, pending) {
                return {
                    state: battle,
                    value:
                        pending.type === "NORMAL" &&
                        context.type === "DAMAGE" &&
                        context.request.nature !== "LOSS" &&
                        (context.basis.type === "PHYSICAL" || context.basis.type === "ARTS")
                            ? { ...pending, amount: pending.amount * (1 - protection) }
                            : pending,
                };
            },
        });
}
