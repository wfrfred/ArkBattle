import { Hooks } from "../../../../../core/hook.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { entered, ref, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function talentHooks(talent: Parameters["talent"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    return Hooks.empty().set(entered, {
        id: "jieyun/first-deployment",
        priority: 0,
        invoke(battle, self) {
            if (!offense.hasOffense(self)) {
                return { state: battle, value: undefined };
            }

            const sourceCard = cardForUnit(battle, ref(self));
            if (sourceCard !== null) {
                const { deployment } = sourceCard.get(battle)!;
                const { history } = deployment.get(battle)!;
                if (history.filter(({ card }) => card === sourceCard).length > 1) {
                    return { state: battle, value: undefined };
                }
            }

            return {
                state: update(
                    battle,
                    ref(self),
                    offense.setAttackContribution({
                        id: "jieyun/first-deployment",
                        group: null,
                        value: [modifier({ multiplier: talent.attack })],
                    }),
                ),
                value: undefined,
            };
        },
    });
}
