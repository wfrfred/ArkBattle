import { sourceFormula } from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { install } from "../../../../../core/effect/index.js";
import { massLoss } from "../../../../../core/effects/attribute.js";
import { fragile } from "../../../../../core/effects/damage.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasSide, type Sided } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import { hasRange, type Range } from "../../../../../core/unit/capability/range/index.js";
import { shiftable, type Shiftable } from "../../../../../core/unit/capability/shifting/index.js";
import {
    hasVitality,
    hpRatio,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, type Unit } from "../../../../../core/unit/index.js";
import { contactAura, type ContactAuraDefinition } from "../../../../common/aura.js";
import { candidates } from "../attack.js";
import type { Parameters } from "./parameters.js";

type Host = Unit & Sided & Occupancy & Range;

export const airborne = targeting.inLayers(["AIR"]);

function field(aura: ContactAuraDefinition<Host>) {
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
                    enabled: true,
                    durable: false,
                    resistable: false,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            };
        },
    });
}

export function talentHooks({ airScale, massThreshold, artsFragile }: Parameters) {
    let hooks = Hooks.empty();
    if (airScale !== 1) {
        hooks = hooks.set(sourceFormula, {
            id: "hoolheyak/airborne",
            priority: 0,
            invoke(state, { request }, parameters) {
                const victim = request.target.get(state);
                if (victim === undefined || !airborne(victim)) {
                    return { state, value: parameters };
                }

                const { attack } = parameters;

                return {
                    state,
                    value: {
                        ...parameters,
                        attack: { ...attack, multiplier: attack.multiplier * airScale },
                    },
                };
            },
        });
    }
    if (massThreshold !== null) {
        hooks = hooks.merge(
            field(
                contactAura(
                    "hoolheyak/mass-loss",
                    massLoss,
                    (battle, source: Host) =>
                        candidates(battle, source).filter(
                            (target) => hpRatio(target) > massThreshold,
                        ),
                    (_battle, _source, target): target is Unit & Shiftable =>
                        shiftable.hasShiftable(target),
                ),
            ),
        );
    }
    if (artsFragile !== null) {
        hooks = hooks.merge(
            field(
                contactAura(
                    "hoolheyak/arts-fragile",
                    fragile("ARTS", artsFragile.ratio),
                    (battle, source: Host) =>
                        candidates(battle, source).filter(
                            (target) => hpRatio(target) < artsFragile.threshold,
                        ),
                    (_battle, _source, target): target is Unit & Vitality => hasVitality(target),
                ),
            ),
        );
    }

    return hooks;
}
