import * as targeting from "../../../../../core/battle/targeting/index.js";
import type { Modifier } from "../../../../../core/common/modifier.js";
import type { Definition } from "../../../../../core/effect/index.js";
import { side, type Sided } from "../../../../../core/unit/capability/classification/index.js";
import type { Occupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import { resolveRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { all, update, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";

type Source = Unit & Sided & Occupancy & Range;

type Recipient = Unit & vitality.Vitality;

export function resistance(
    id: string,
    modifier: Modifier,
    group: Definition["group"],
): Definition<object, Recipient> {
    return {
        id,
        group,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.setContribution("resistance", {
                    id: `@effect/${self.id}/${id}`,
                    group: null,
                    value: [modifier],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                vitality.removeContribution("resistance", `@effect/${self.id}/${id}`),
            ),
    };
}

export function aura(id: string, child: Definition<object, Recipient>) {
    return contactAura(
        id,
        child,
        (battle, source: Source) =>
            all(battle)
                .filter(side(source.side.value))
                .filter(targeting.inRange(source.position, resolveRange(source))),
        (battle, source, target): target is Recipient =>
            vitality.living(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            allowsRestrictions(battle, source)(target),
    );
}
