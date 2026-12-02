import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import type { Classification } from "../../../../core/unit/capability/classification/index.js";
import { hasLayer } from "../../../../core/unit/capability/layer/index.js";
import { hasTargetable } from "../../../../core/unit/capability/targetable/capability.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";

export const NORMAL_SPLASH_RADIUS = 1;

export function blastTargets(
    battle: BattleState,
    selector: Unit & Classification,
    origin: WorldPosition,
    main: Ref<Unit & Vitality>,
    direct: boolean,
    radius: number,
) {
    const candidates: Ref<Unit & Vitality>[] = direct ? [main] : [];
    candidates.push(
        ...all(battle)
            .filter(hasTargetable)
            .filter(
                targeting.damage(
                    selector,
                    (restriction) => restriction === camouflageRestriction,
                )(battle),
            )
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(hasLayer)
            .filter(targeting.inRange(origin, [{ type: "CIRCLE", offset: [0, 0], radius: radius }]))
            .map(ref)
            .filter((reference) => reference !== main)
            .toArray(),
    );

    return candidates;
}
