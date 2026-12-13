import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { install } from "../../../../core/effect/index.js";
import { invisibleImmunity } from "../../../../core/effects/visibility.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hasSide,
    areHostile,
    type Sided,
} from "../../../../core/unit/capability/classification/index.js";
import { hasOccupancy, type Occupancy } from "../../../../core/unit/capability/occupancy/index.js";
import {
    resolveRange,
    setForwardExtendContribution,
    hasRange,
    type Range,
} from "../../../../core/unit/capability/range/index.js";
import { hasVitality, isAlive } from "../../../../core/unit/capability/vitality/index.js";
import { all, entered, ref, update, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";

export function reveal(enabled: boolean): Hooks {
    if (!enabled) {
        return Hooks.empty();
    }

    const aura = contactAura(
        "sentry-protector/reveal",
        invisibleImmunity,
        (battle, source: Unit & Sided & Range & Occupancy) =>
            all(battle).filter(targeting.inRange(source.position, resolveRange(source))),
        (_battle, source, target): target is Unit =>
            hasSide(target) &&
            areHostile(source, target) &&
            (!hasVitality(target) || isAlive(target)) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target),
    );

    return Hooks.empty().set(entered, {
        id: aura.id,
        priority: 0,
        invoke: (battle, self) => ({
            state:
                hasSide(self) && hasRange(self) && hasOccupancy(self)
                    ? install(battle, ref(self), aura, {
                          source: ref(self),
                          scopes: [],
                          resistable: false,
                          durable: false,
                          expiration: { type: "INFINITE" },
                          enabled: true,
                      }).state
                    : battle,
            value: undefined,
        }),
    });
}

export function extendRange(forward: number): Hooks {
    if (forward === 0) {
        return Hooks.empty();
    }

    const id = "sentry-protector/forward-extend";
    const extend = setForwardExtendContribution({
        id,
        group: null,
        value: [modifier({ addition: forward })],
    });

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state: hasRange(self) ? update(battle, ref(self), extend) : battle,
            value: undefined,
        }),
    });
}
