import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { inRange } from "../../../../../core/battle/targeting/index.js";
import * as observers from "../../../../../core/battle/unit-hook.js";
import { fromTiles, type Range } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasClassification } from "../../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/capability.js";
import { hasTargetable } from "../../../../../core/unit/capability/targetable/capability.js";
import {
    hasVitality,
    hpRatio,
    resolveMaxHp,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import * as unitHooks from "../../../../../core/unit/hook.js";
import { ref, type Unit } from "../../../../../core/unit/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import type { Parameters } from "./parameters.js";

function selfHealing(
    host: Ref<Unit & Vitality>,
    range: Range,
    ratio: number,
): unitHooks.RemovedHook {
    return {
        id: `estelle/self-healing/${host.id}`,
        priority: 0,
        accepts(state, { unit: fallen, reason }) {
            const owner = host.get(state);

            return (
                reason === "DEATH" &&
                owner?.lifecycle === "ACTIVE" &&
                isPresent(owner) &&
                isPresent(fallen) &&
                hasClassification(fallen) &&
                fallen.definition.classification.side === "ENEMY" &&
                hasTargetable(fallen) &&
                fallen.targetable.category === "DEFAULT" &&
                inRange(owner.position, range)(fallen)
            );
        },
        invoke(state) {
            const owner = host.get(state)!;
            const power = ratio * resolveMaxHp(owner.definition.vitality, owner.vitality);
            const request: healing.Request = {
                source: host,
                target: host,
                parameters: { power, multiplier: 1 },
            };

            return {
                state: healing.applyHealing(
                    request,
                    healing.calculateHealing(state, request, null),
                    null,
                ).state,
                value: undefined,
            };
        },
    };
}

export function createHooks({ healing: talent, protection }: Parameters) {
    let hooks = Hooks.empty();
    if (talent !== null) {
        const range = fromTiles(talent.range, "RIGHT");
        hooks = hooks
            .set(unitHooks.entered, {
                id: "estelle/self-healing",
                priority: 0,
                invoke: (state, unit) => ({
                    state: hasVitality(unit)
                        ? observers.setHook(
                              state,
                              observers.removed,
                              selfHealing(ref(unit), range, talent.ratio),
                          )
                        : state,
                    value: undefined,
                }),
            })
            .set(unitHooks.removing, {
                id: "estelle/remove-self-healing",
                priority: 0,
                invoke: (state, { unit }) => ({
                    state: observers.removeHook(
                        state,
                        observers.removed,
                        `estelle/self-healing/${unit.ref.id}`,
                    ),
                    value: undefined,
                }),
            });
    }

    if (protection !== null) {
        hooks = hooks.set(damage.beforeReceive, {
            id: "estelle/physical-resistance",
            priority: 0,
            accepts(state, { request, calculated }, pending) {
                const owner = request.target.get(state);

                return (
                    pending.type === "NORMAL" &&
                    calculated.type === "PHYSICAL" &&
                    request.nature !== "LOSS" &&
                    owner !== undefined &&
                    hpRatio(owner) > protection.threshold
                );
            },
            invoke: (state, _context, pending) => ({
                state,
                value: { ...pending, amount: pending.amount * (1 - protection.reduction) },
            }),
        });
    }

    return hooks;
}
