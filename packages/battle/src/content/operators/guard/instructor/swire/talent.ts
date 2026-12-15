import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import type { Definition } from "../../../../../core/effect/index.js";
import type { TilePosition } from "../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import {
    hasSide,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import { placement } from "../../../../../core/unit/capability/deployable/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../../core/unit/capability/vitality/index.js";
import * as units from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import { createModeAura } from "../mode-aura.js";
import type { Parameters } from "./parameters.js";

type Host = units.Unit & Sided & Occupancy;

type Recipient = units.Unit & offense.Offense;

export function nearbyMelee(battle: BattleState, source: Host, range: readonly TilePosition[]) {
    return units
        .all(battle)
        .filter(side(source.side.value))
        .filter((target) => ref(target) !== ref(source))
        .filter(living)
        .filter(isPresent)
        .filter(placement(["MELEE", "ALL"]))
        .filter(targeting.inRange(source.position, fromTiles(range, source.occupancy.direction)));
}

function aura(attack: number, range: readonly TilePosition[]) {
    const id = "swire/melee-guidance";
    const child: Definition<object, Recipient> = {
        id,
        group: { id, type: "DEFAULT", priority: attack },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `@effect/${self.id}/${id}`,
                    group: null,
                    value: [modifier({ multiplier: attack })],
                }),
            ),
        onDisable: (battle, self) =>
            units.update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/${id}`),
            ),
    };

    return contactAura(
        "swire/guidance-field",
        child,
        (battle, source: Host) => nearbyMelee(battle, source, range),
        (battle, source, target): target is Recipient =>
            offense.hasOffense(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            allowsRestrictions(battle, source)(target),
    );
}

export function createTalent({ talent, skill }: Parameters) {
    const normal = aura(talent.attack, talent.range);
    const enhanced = aura(
        talent.attack * skill.talentScale,
        skill.type === "S1" ? skill.talentRange : talent.range,
    );

    return createModeAura(
        "swire/talent",
        (unit) => (hasSide(unit) && hasOccupancy(unit) ? ref(unit) : null),
        normal,
        enhanced,
    );
}

export type Talent = ReturnType<typeof createTalent>;
