import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK, sort } from "../../../../core/common/collection/order.js";
import type { Ref } from "../../../../core/common/ref.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import type { WorldPosition } from "../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import type { Range } from "../../../../core/unit/capability/range/index.js";
import { isAlive, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { hatred } from "../../../common/targeting.js";

export const NORMAL_SPLASH_RADIUS = 1.1;

type Caster = Unit & Sided & Occupancy & Range;

type Target = Unit & Vitality;

export function primaryCandidates(battle: BattleState, self: Caster) {
    return all(battle)
        .filter(targeting.damage(self)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(
            targeting.inRange(self.position, fromTiles(self.range.tiles, self.occupancy.direction)),
        );
}

export function selectPrimary(battle: BattleState, self: Caster) {
    return topK(primaryCandidates(battle, self), 1, hatred(battle)).map(ref);
}

export function splashTargets(
    battle: BattleState,
    self: Unit & Sided,
    origin: WorldPosition,
    radius: number,
    ignoreCamouflage: boolean,
) {
    return all(battle)
        .filter(
            targeting.damage(
                self,
                ignoreCamouflage
                    ? (restriction) => restriction === camouflageRestriction
                    : undefined,
            )(battle),
        )
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(origin, [{ type: "CIRCLE", offset: [0, 0], radius }]));
}

export function directSplashTargets(
    battle: BattleState,
    self: Caster,
    main: Ref<Target>,
    origin: WorldPosition,
    radius: number,
): readonly Ref<Target>[] {
    const current = main.get(battle);
    const targets: readonly Ref<Target>[] = sort(
        splashTargets(battle, self, current?.position ?? origin, radius, false),
        hatred(battle),
    ).map(ref);

    return current?.lifecycle === "ACTIVE" && isAlive(current) && !targets.includes(main)
        ? [...targets, main]
        : targets;
}
