import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Definition } from "../../../../core/effect/index.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { side, type Sided } from "../../../../core/unit/capability/classification/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, compose, optional, update, type Unit } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

export function recipients(battle: BattleState, source: Unit & Sided) {
    return all(battle)
        .filter(side(source.side.value))
        .filter(living)
        .filter(isPresent)
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(allowsRestrictions(battle, source))
        .filter((target) => target.ref !== source.ref);
}

export function inGiftRange(battle: BattleState, source: Unit & Sided, radius: number) {
    return recipients(battle, source).filter(
        targeting.inRange(source.position, [{ type: "CIRCLE", offset: [0, 0], radius }]),
    );
}

export function gift({ moveBonus, speedBonus }: Parameters["gift"]): Definition<object, Unit> {
    const id = "fallen-snowpriest/gift";

    return {
        id,
        group: { id, type: "DEFAULT", priority: 0 },
        initialize: () => ({}),
        onEnable(battle, self) {
            const key = `@effect/${self.id}/speed`;

            return update(
                battle,
                self.ref.host,
                compose(
                    optional(
                        action.hasAction,
                        action.setSpeedContribution({
                            id: key,
                            group: null,
                            value: [modifier({ addition: speedBonus })],
                        }),
                    ),
                    optional(
                        locomotion.hasLocomotion,
                        locomotion.setSpeedContribution({
                            id: key,
                            group: null,
                            value: [modifier({ multiplier: moveBonus })],
                        }),
                    ),
                ),
            );
        },
        onDisable(battle, self) {
            const key = `@effect/${self.id}/speed`;

            return update(
                battle,
                self.ref.host,
                compose(
                    optional(action.hasAction, action.removeSpeedContribution(key)),
                    optional(locomotion.hasLocomotion, locomotion.removeSpeedContribution(key)),
                ),
            );
        },
    };
}
