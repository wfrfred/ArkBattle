import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { ref } from "../../../../core/common/ref.js";
import { install, setState, type Definition } from "../../../../core/effect/index.js";
import type { TilePosition } from "../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { Hooks } from "../../../../core/hook.js";
import { hasClassification } from "../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../core/unit/capability/layer/index.js";
import { hasOccupancy } from "../../../../core/unit/capability/occupancy/index.js";
import * as skills from "../../../../core/unit/capability/skill/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/capability.js";
import { hasTargetable } from "../../../../core/unit/capability/targetable/capability.js";
import { hasVitality, isAlive } from "../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../core/unit/index.js";

const recoveryId = "decel-binder/module-recovery";

interface Recovery {
    readonly present: boolean;
}

function recovery(
    speed: number,
    range: readonly TilePosition[],
): Definition<Recovery, units.Unit & skills.SkillCapability> {
    return {
        id: recoveryId,
        group: null,
        initialize: () => ({ present: false }),
        onTick(battle, self) {
            const owner = self.ref.host.get(battle);
            if (
                owner?.lifecycle !== "ACTIVE" ||
                !hasOccupancy(owner) ||
                owner.occupancy.direction === null
            ) {
                return battle;
            }

            const inRange = targeting.inRange(
                owner.position,
                fromTiles(range, owner.occupancy.direction),
            );
            const present = units
                .all(battle)
                .some(
                    (target) =>
                        target.lifecycle === "ACTIVE" &&
                        isPresent(target) &&
                        hasClassification(target) &&
                        target.definition.classification.side === "ENEMY" &&
                        hasLayer(target) &&
                        hasTargetable(target) &&
                        target.targetable.category === "DEFAULT" &&
                        hasVitality(target) &&
                        isAlive(target) &&
                        inRange(target),
                );
            if (present === self.state.present) {
                return battle;
            }

            battle = setState(battle, ref(self), { present });

            return units.update(
                battle,
                self.ref.host,
                present
                    ? skills.setSpContribution("recoverySpeed", {
                          id: recoveryId,
                          group: null,
                          value: [modifier({ addition: speed })],
                      })
                    : skills.removeSpContribution("recoverySpeed", recoveryId),
            );
        },
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { present: false });

            return units.update(
                battle,
                self.ref.host,
                skills.removeSpContribution("recoverySpeed", recoveryId),
            );
        },
    };
}

export function recoverySpeed(speed: number, range: readonly TilePosition[]): Hooks {
    if (speed === 0) {
        return Hooks.empty();
    }

    const module = recovery(speed, range);

    return Hooks.empty().set(units.entered, {
        id: recoveryId,
        priority: 0,
        invoke(battle, self) {
            const host = ref(self);
            const current = host.get(battle);

            return {
                state:
                    current?.lifecycle === "ACTIVE" && skills.hasSkill(current)
                        ? install(battle, ref(current), module, {
                              source: host,
                              scopes: [],
                              enabled: true,
                              resistable: false,
                              expiration: { type: "INFINITE" },
                          }).state
                        : battle,
                value: undefined,
            };
        },
    });
}
