import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { allyUntargetableRestriction } from "../../../../../core/effects/visibility.js";
import { hasProfession, side } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOffense,
    setAttackContribution,
} from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { resolveRange } from "../../../../../core/unit/capability/range/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import { all, optional } from "../../../../../core/unit/index.js";
import { initialChange } from "../../../common/card.js";
import type { Operator } from "../../../common/unit.js";
import type { Parameters } from "./parameters.js";

export function passive(multiplier: number) {
    const id = "thorns-the-lodestar/attack";

    return initialChange(
        id,
        optional(
            hasOffense,
            setAttackContribution({ id, group: null, value: [modifier({ multiplier })] }),
        ),
    );
}

export function allies(battle: BattleState, source: Operator, ignoreAllyRestriction: boolean) {
    return all(battle)
        .filter(living)
        .filter(isPresent)
        .filter(side(source.side.value))
        .filter(hasProfession)
        .filter((unit) => unit.definition.profession.base !== "TRAP")
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(source.position, resolveRange(source)))
        .filter(
            allowsRestrictions(
                battle,
                source,
                (restriction) =>
                    ignoreAllyRestriction && restriction === allyUntargetableRestriction,
            ),
        );
}

export function extension(battle: BattleState, source: Operator, parameters: Parameters) {
    return allies(battle, source, true).some(
        (unit) => unit.ref !== source.ref && unit.definition.profession.base !== "TOKEN",
    )
        ? parameters.extensionTicks
        : 0;
}
