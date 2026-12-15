import * as modifier from "../../../../../core/common/modifier.js";
import {
    removeSpeedContribution,
    setSpeedContribution,
} from "../../../../../core/unit/capability/action/index.js";
import {
    removeAttackContribution,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import type { Definition } from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import type { Chant } from "./parameters.js";
import type { Eyjafjalla } from "./unit.js";

export function createS1(parameters: Chant) {
    const key = parameters.id;

    return {
        id: key,
        sp: parameters.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: parameters.cost,
            cost: parameters.cost,
            ignoreRestrictions: [],
            initialize: (battle, host) => ({
                state: { repeat: host.get(battle)!.skill.activated },
                duration: { type: "TIME", durationTicks: parameters.durationTicks },
            }),
            onStart(battle, host, self) {
                const speed = setSpeedContribution({
                    id: key,
                    group: null,
                    value: [
                        modifier.create({
                            addition: self.state.repeat
                                ? parameters.repeatAttackSpeed
                                : parameters.firstAttackSpeed,
                        }),
                    ],
                });
                if (!self.state.repeat) {
                    return update(battle, host, speed);
                }

                return update(
                    battle,
                    host,
                    compose(
                        speed,
                        setAttackContribution({
                            id: key,
                            group: null,
                            value: [modifier.create({ multiplier: parameters.repeatAttackBonus })],
                        }),
                    ),
                );
            },
            onEnd: (battle, host, self) =>
                update(
                    battle,
                    host,
                    self.state.repeat
                        ? compose(removeSpeedContribution(key), removeAttackContribution(key))
                        : removeSpeedContribution(key),
                ),
        },
    } satisfies Definition<object, { readonly repeat: boolean }, Eyjafjalla>;
}
