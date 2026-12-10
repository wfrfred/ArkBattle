import type { State as BattleState } from "../../../battle/state.js";
import type { Unit } from "../../unit.js";
import * as attribute from "../../attribute.js";
import { create as modifier } from "../../../common/modifier.js";
import {
    hitRateDefinition,
    damageTypeKey,
    penetrationDefinitions,
    type Offense,
    type HitRateType,
    type PenetrationKind,
    type PenetrationType,
    type Penetration,
} from "./capability.js";

export function resolveAttack(battle: BattleState, self: Unit & Offense): number {
    return attribute.resolve(self.definition.offense.attack, self.offense.attack, battle, self);
}

export function resolveHitRate(
    battle: BattleState,
    self: Unit & Offense,
    type: HitRateType,
): number {
    return attribute.resolve(
        hitRateDefinition,
        self.offense.hitRate[damageTypeKey(type)],
        battle,
        self,
    );
}

const defaultPenetration = {
    fixed: attribute.initialize(penetrationDefinitions.fixed),
    proportional: attribute.initialize(penetrationDefinitions.proportional),
};

export function resolvePenetration(
    battle: BattleState,
    self: (Unit & Offense) | undefined,
    type: PenetrationType,
    addition?: Penetration,
): Penetration {
    const key = damageTypeKey(type);

    const resolve = (kind: PenetrationKind) => {
        const definition = penetrationDefinitions[kind];
        const extras =
            addition === undefined ? undefined : [modifier({ addition: addition[kind] })];

        return self === undefined
            ? attribute.resolve(definition, defaultPenetration[kind], battle, undefined, extras)
            : attribute.resolve(
                  definition,
                  self.offense.penetration[key][kind],
                  battle,
                  self,
                  extras,
              );
    };

    return { fixed: resolve("fixed"), proportional: resolve("proportional") };
}
