import * as ep from "../../../../../core/battle/resource/ep/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref } from "../../../../../core/common/ref.js";
import { install, type Definition } from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import {
    hasSide,
    side,
    type Sided,
} from "../../../../../core/unit/capability/classification/index.js";
import {
    hasElemental,
    resolveDamageRatio,
    type Elemental,
} from "../../../../../core/unit/capability/elemental/index.js";
import { allowsRestrictions } from "../../../../../core/unit/capability/targetable/capability.js";
import {
    all,
    entered,
    setHook,
    removeHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { living, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";

import { contactAura } from "../../../../common/aura.js";

type Host = Unit & Sided & Occupancy & Range;

type Recipient = Unit & Elemental & Vitality;

function protection(ratio: number): Definition<object, Recipient> {
    const id = "harold/field-protection";

    return {
        id,
        group: { id, type: "DEFAULT", priority: ratio },
        initialize: () => ({}),
        onInstall(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(ep.receiving, {
                    id: `@effect/${self.id}/${id}`,
                    priority: 0,
                    invoke(state, { request }, pending) {
                        const target = request.target.get(state);
                        if (
                            reference.get(state)?.lifecycle !== "ACTIVE" ||
                            pending.type !== "NORMAL" ||
                            target === undefined ||
                            resolveDamageRatio(state, target) <= 0.5
                        ) {
                            return { state, value: pending };
                        }

                        return {
                            state,
                            value: { ...pending, amount: pending.amount * (1 - ratio) },
                        };
                    },
                }),
            );
        },
        onEnd: (battle, self) =>
            update(battle, self.ref.host, removeHook(ep.receiving, `@effect/${self.id}/${id}`)),
    };
}

function field(ratio: number) {
    return contactAura(
        "harold/field",
        protection(ratio),
        (battle, source: Host) =>
            all(battle)
                .filter(side(source.side.value))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(source.range.tiles, source.occupancy.direction),
                    ),
                ),
        (battle, source, target): target is Recipient =>
            living(target) &&
            hasElemental(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            allowsRestrictions(battle, source)(target),
    );
}

export function createHooks(ratio: number) {
    if (ratio === 0) {
        return Hooks.empty();
    }

    const aura = field(ratio);

    return Hooks.empty().set(entered, {
        id: aura.id,
        priority: 0,
        invoke(battle, self) {
            if (!hasSide(self) || !hasRange(self) || !hasOccupancy(self)) {
                return { state: battle, value: undefined };
            }

            const host = ref(self);

            return {
                state: install(battle, host, aura, {
                    source: host,
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            };
        },
    });
}
