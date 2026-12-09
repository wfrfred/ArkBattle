import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { forHost, install, type Definition } from "../../../../../core/effect/index.js";
import {
    hasImmunity,
    paralysisImmunity,
    paralysisMechanism,
    palsying,
    palsyingStarted,
} from "../../../../../core/effects/abnormal/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasSide, type Sided } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { hasVitality, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    entered,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";

type Host = Unit & Sided & Range & Occupancy;

function receiver(scale: number): Definition<object, Unit & Vitality> {
    const id = "miss-christine/paralysis-damage";

    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                setHook(palsyingStarted, {
                    id: `@effect/${self.id}/paralysis-damage`,
                    priority: 0,
                    invoke(current) {
                        const active = ref(self).get(current);
                        const source = self.source?.get(current);
                        if (
                            active?.lifecycle !== "ACTIVE" ||
                            source?.lifecycle !== "ACTIVE" ||
                            !hasOffense(source)
                        ) {
                            return { state: current, value: undefined };
                        }

                        const request = damage.createRequest({
                            attackHit: null,
                            source: ref(source),
                            target: self.ref.host,
                            applyWay: "NONE",
                            parameters: {
                                type: "ELEMENTAL",
                                attack: {
                                    power: resolveAttack(current, source),
                                    multiplier: scale,
                                },
                            },
                        });

                        return {
                            state: damage.applyDamage(
                                request,
                                damage.calculateDamage(current, request, null),
                                null,
                            ).state,
                            value: undefined,
                        };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(palsyingStarted, `@effect/${self.id}/paralysis-damage`),
            ),
    };
}

export function talentHooks(scale: number | null): Hooks {
    if (scale === null) {
        return Hooks.empty();
    }

    const aura = contactAura(
        "miss-christine/paralysis-aura",
        receiver(scale),
        (battle, source: Host) =>
            all(battle)
                .filter(targeting.damage(source)(battle))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(
                    targeting.inRange(
                        source.position,
                        fromTiles(source.range.tiles, source.occupancy.direction),
                    ),
                ),
        (_battle, _source, target): target is Unit & Vitality => hasVitality(target),
    );

    return Hooks.empty().set(entered, {
        id: aura.id,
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
                    enabled: true,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            };
        },
    });
}

export function palsyingDamage(scale: number): Hooks {
    if (scale === 1) {
        return Hooks.empty();
    }

    return Hooks.empty().set(damage.sourceFormula, {
        id: "miss-christine/palsying-damage-boost",
        priority: 0,
        invoke(battle, { request }, attack) {
            const boosted = forHost(battle, request.target).some(
                (effect) =>
                    effect.lifecycle === "ACTIVE" &&
                    ((effect.definition.id === paralysisMechanism.id &&
                        !hasImmunity(battle, request.target, paralysisImmunity)) ||
                        effect.definition === palsying),
            );

            return {
                state: battle,
                value: boosted
                    ? {
                          ...attack,
                          attack: {
                              ...attack.attack,
                              multiplier: attack.attack.multiplier * scale,
                          },
                      }
                    : attack,
            };
        },
    });
}
