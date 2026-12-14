import type { State } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, setState, type Definition, type Effect } from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasElemental,
    isRecovering,
    resolveDamageRatio,
} from "../../../../../core/unit/capability/elemental/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { all, update } from "../../../../../core/unit/index.js";
import { phaseRange } from "../../../common/unit.js";
import type { Eyjafjalla } from "./unit.js";

interface SpeedState {
    readonly boosted: boolean;
}

export function createInjurySpeed(
    speed: number,
    global: boolean,
): Definition<SpeedState, Eyjafjalla> {
    const id = "wandering-medic/injury-speed";

    function refresh(battle: State, self: Effect<SpeedState, Eyjafjalla>) {
        const source = self.ref.host.get(battle)!;
        const boosted =
            isPresent(source) &&
            all(battle)
                .filter(side(source.side.value))
                .filter(isPresent)
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND"]))
                .filter(
                    global
                        ? () => true
                        : targeting.inRange(
                              source.position,
                              fromTiles(phaseRange(source), source.occupancy.direction),
                          ),
                )
                .filter(allowsRestrictions(battle, source))
                .filter(hasElemental)
                .some(
                    (target) =>
                        living(target) &&
                        (isRecovering(target) || resolveDamageRatio(battle, target) > 0),
                );
        if (boosted === self.state.boosted) {
            return battle;
        }

        battle = setState(battle, ref(self), { boosted });
        const key = `@effect/${self.id}/speed`;

        return update(
            battle,
            self.ref.host,
            boosted
                ? actions.setSpeedContribution({
                      id: key,
                      group: null,
                      value: [modifier({ addition: speed })],
                  })
                : actions.removeSpeedContribution(key),
        );
    }

    return {
        id,
        group: { id, type: "DEFAULT", priority: global ? 1 : 0 },
        initialize: () => ({ boosted: false }),
        onEnable: refresh,
        onTick: refresh,
        onDisable(battle, self) {
            if (!self.state.boosted) {
                return battle;
            }

            battle = setState(battle, ref(self), { boosted: false });

            return update(
                battle,
                self.ref.host,
                actions.removeSpeedContribution(`@effect/${self.id}/speed`),
            );
        },
    };
}
