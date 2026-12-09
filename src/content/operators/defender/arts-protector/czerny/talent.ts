import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { Hooks } from "../../../../../core/hook.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

const id = "czerny/arts-counter";

export function talentHooks(talent: Parameters["talent"]): Hooks {
    if (talent === null) {
        return Hooks.empty();
    }

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke: (battle, self) => ({
                state: vitality.hasVitality(self)
                    ? update(
                          battle,
                          ref(self),
                          vitality.setContribution("resistance", {
                              id,
                              group: null,
                              value: [modifier({ addition: talent.resistance })],
                          }),
                      )
                    : battle,
                value: undefined,
            }),
        })
        .set(receiving, {
            id,
            priority: 10,
            invoke(battle, context, pending) {
                if (
                    context.type !== "DAMAGE" ||
                    context.request.nature === "LOSS" ||
                    context.calculated.type !== "ARTS" ||
                    (context.request.attackType !== "NORMAL" &&
                        context.request.attackType !== "SPLASH")
                ) {
                    return { state: battle, value: pending };
                }

                const owner = context.request.target.get(battle);
                const source = context.request.source?.get(battle);
                if (
                    owner?.lifecycle !== "ACTIVE" ||
                    !hasOffense(owner) ||
                    source === undefined ||
                    !vitality.living(source) ||
                    !side("ENEMY")(source)
                ) {
                    return { state: battle, value: pending };
                }

                const request = damage.createRequest({
                    attackHit: null,
                    source: ref(owner),
                    target: ref(source),
                    applyWay: context.request.applyWay,
                    parameters: {
                        type: "ARTS",
                        attack: {
                            power: resolveAttack(battle, owner),
                            multiplier: talent.reflectScale,
                        },
                    },
                });

                return {
                    state: damage.applyDamage(
                        request,
                        damage.calculateDamage(battle, request, null),
                        null,
                    ).state,
                    value: pending,
                };
            },
        });
}
