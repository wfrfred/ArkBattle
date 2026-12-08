import { blockerOf } from "../../../../core/battle/blocking/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { Hooks } from "../../../../core/hook.js";
import { blocker, blockable } from "../../../../core/unit/capability/blocking/index.js";
import * as targetable from "../../../../core/unit/capability/targetable/capability.js";
import { ref, update } from "../../../../core/unit/index.js";
import { ownerOf } from "../../common/summon-owner.js";
import { belongsTo } from "./owner.js";

export function blockedDamage(scale: number) {
    return Hooks.empty().set(damage.sourceFormula, {
        id: "tactician/blocked-damage",
        priority: 0,
        invoke(battle, { request }, parameters) {
            const target = request.target.get(battle);
            const source = request.source;
            const blockingUnit =
                target !== undefined && blockable.hasBlockable(target)
                    ? blockerOf(battle, ref(target))?.get(battle)
                    : undefined;

            return {
                state: battle,
                value:
                    source !== null &&
                    blockingUnit !== undefined &&
                    belongsTo(blockingUnit, ownerOf(battle, source))
                        ? {
                              ...parameters,
                              attack: {
                                  ...parameters.attack,
                                  multiplier: parameters.attack.multiplier * scale,
                              },
                          }
                        : parameters,
            };
        },
    });
}

export function blockedTaunt(taunt: number) {
    if (taunt === 0) {
        return Hooks.empty();
    }

    return Hooks.empty()
        .set(blocker.acquired, {
            id: "tactician/blocked-taunt",
            priority: 0,
            invoke(battle, { relation }) {
                const unit = relation.blocked.get(battle);

                return {
                    state:
                        unit !== undefined &&
                        targetable.hasTargetable(unit) &&
                        blockerOf(battle, relation.blocked) === relation.blocker
                            ? update(
                                  battle,
                                  ref(unit),
                                  targetable.setTauntContribution({
                                      id: `tactician/blocked-taunt/${relation.blocker.id}`,
                                      group: null,
                                      value: [modifier({ addition: taunt })],
                                  }),
                              )
                            : battle,
                    value: undefined,
                };
            },
        })
        .set(blocker.released, {
            id: "tactician/blocked-taunt",
            priority: 0,
            invoke(battle, { relation }) {
                const unit = relation.blocked.get(battle);

                return {
                    state:
                        unit !== undefined &&
                        targetable.hasTargetable(unit) &&
                        blockerOf(battle, relation.blocked) !== relation.blocker
                            ? update(
                                  battle,
                                  ref(unit),
                                  targetable.removeTauntContribution(
                                      `tactician/blocked-taunt/${relation.blocker.id}`,
                                  ),
                              )
                            : battle,
                    value: undefined,
                };
            },
        });
}
