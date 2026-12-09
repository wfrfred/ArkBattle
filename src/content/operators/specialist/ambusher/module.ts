import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { ref } from "../../../../core/common/ref.js";
import { install, type Definition } from "../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import { fromTiles } from "../../../../core/geometry/range.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hasSide,
    side,
    type Sided,
} from "../../../../core/unit/capability/classification/index.js";
import * as locomotion from "../../../../core/unit/capability/locomotion/index.js";
import { hasOccupancy, type Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import { hasRange, type Range } from "../../../../core/unit/capability/range/index.js";
import { all, entered, update, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";

type Host = Unit & Sided & Occupancy & Range;

type Target = Unit & locomotion.Locomotion;

function createAura(id: string, scale: number) {
    const slow: Definition<object, Target> = {
        id,
        group: { id, type: "DEFAULT", priority: -1 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.setSpeedContribution({
                    id: `@effect/${self.id}/ambusher-slow`,
                    group: null,
                    value: [modifier({ finalScaler: scale })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                locomotion.removeSpeedContribution(`@effect/${self.id}/ambusher-slow`),
            ),
    };

    return contactAura<object, Host, Target>(
        "ambusher/module-aura",
        slow,
        (battle, source) =>
            all(battle)
                .filter(side("ENEMY"))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(source.range.tiles, source.occupancy.direction),
                    ),
                ),
        (battle, source, target): target is Target =>
            targeting.damage(
                source,
                (restriction) => restriction === camouflageRestriction,
            )(battle)(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND"])(target) &&
            locomotion.hasLocomotion(target),
    );
}

export function moduleHooks(id: string, scale: number | null): Hooks {
    if (scale === null) {
        return Hooks.empty();
    }

    const aura = createAura(id, scale);

    return Hooks.empty().set(entered, {
        id: "ambusher/module-aura",
        priority: 0,
        invoke(battle, self) {
            if (!hasSide(self) || !hasOccupancy(self) || !hasRange(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: install(battle, host, aura, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}
