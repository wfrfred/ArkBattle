import { cardForUnit } from "../../../../../../core/battle/deployment/index.js";
import * as targeting from "../../../../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../../../../core/geometry/range.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import { composeEffect, ref, type Definition } from "../../../../../../core/effect/index.js";
import {
    frozenAnti,
    silenceAnti,
    stunAnti,
} from "../../../../../../core/effects/abnormal/index.js";
import { invincible } from "../../../../../../core/effects/protection/index.js";
import { camouflageRestriction } from "../../../../../../core/effects/visibility.js";
import * as action from "../../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import * as locomotion from "../../../../../../core/unit/capability/locomotion/index.js";
import { side } from "../../../../../../core/unit/capability/classification/index.js";
import { all, compose, update, type Unit } from "../../../../../../core/unit/index.js";
import { contactAura } from "../../../../../common/aura.js";
import type { Parameters } from "../parameters.js";
import type { Mudrock } from "../unit.js";

type Target = Unit & locomotion.Locomotion;

type S3 = Extract<Parameters["skill"], { type: "S3" }>;

export function createShelter({ range, moveSpeed }: S3) {
    const slowId = "mudrock/s3-slow";
    const slow: Definition<object, Target> = {
        id: slowId,
        group: {
            id: slowId,
            type: "DEFAULT",
            priority: -1,
            partition: (battle, source) =>
                source === null ? null : (cardForUnit(battle, source) ?? source),
        },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.setSpeedContribution({
                    id: `@effect/${self.id}/mudrock-slow`,
                    group: null,
                    value: [modifier({ finalScaler: 1 + moveSpeed })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.removeSpeedContribution(`@effect/${self.id}/mudrock-slow`),
            ),
    };

    const aura = contactAura<object, Mudrock, Target>(
        "mudrock/s3-aura",
        slow,
        (battle, source) =>
            all(battle)
                .filter(side("ENEMY"))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(range, source.occupancy.direction),
                    ),
                ),
        (battle, source, target): target is Target =>
            targeting.damage(
                source,
                (restriction) => restriction === camouflageRestriction,
            )(battle)(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            locomotion.hasLocomotion(target),
    );

    const lock: Definition<object, Mudrock> = {
        id: "mudrock/s3-lock",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const id = `@effect/${self.id}/mudrock-shelter`;
            const restriction = { id, group: null, value: { allows: () => false } };
            battle = update(
                battle,
                self.ref.host,
                compose(action.setRestriction(restriction), blocker.setRestriction(restriction)),
            );

            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                return battle;
            }

            return action.cancelForUnit(battle, self.ref.host, "MODE_CHANGED");
        },
        onDisable(battle, self) {
            const id = `@effect/${self.id}/mudrock-shelter`;

            return update(
                battle,
                self.ref.host,
                compose(action.removeRestriction(id), blocker.removeRestriction(id)),
            );
        },
    };

    const shelter: Definition<object, Mudrock> = {
        id: "mudrock/s3-shelter",
        group: null,
        initialize: () => ({}),
    };

    return composeEffect(shelter, [invincible, stunAnti, frozenAnti, silenceAnti, lock, aura]);
}
