import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { receiving, targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import type { Definition } from "../../../../../core/effect/index.js";
import { groupTag } from "../../../../../core/unit/capability/classification/index.js";
import { hasOffense, resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { removeHook, setHook, update, type Unit } from "../../../../../core/unit/index.js";
import { killId } from "./attack.js";

export const kazimierz = groupTag("kazimierz");

export function reaction(
    id: string,
    respond: (battle: BattleState, owner: Ref<Unit>, request: damage.Request) => BattleState,
): Definition<object, Unit & Vitality> & { readonly group: null } {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            const owner = self.source!;

            return update(
                battle,
                self.ref.host,
                setHook(receiving, {
                    id: `@effect/${self.id}/reaction`,
                    priority: 0,
                    invoke: (battle, context, pending) => ({
                        state:
                            context.type === "DAMAGE" &&
                            context.request.nature !== "LOSS" &&
                            context.request.source !== null &&
                            canReceiveHp(battle, context.request.target)
                                ? respond(battle, owner, context.request)
                                : battle,
                        value: pending,
                    }),
                }),
            );
        },
        onDisable: (battle, self) =>
            update(battle, self.ref.host, removeHook(receiving, `@effect/${self.id}/reaction`)),
    };
}

export function trueDamage(
    battle: BattleState,
    owner: Ref<Unit>,
    target: Unit & Vitality,
    incoming: damage.Request,
    scale: number,
    type: "NORMAL" | "ADDITION",
) {
    const source = owner.get(battle);
    if (source?.lifecycle !== "ACTIVE" || !hasOffense(source)) {
        return battle;
    }

    const request = damage.createRequest({
        source: owner,
        target: ref(target),
        attackType: type,
        applyWay: type === "NORMAL" ? incoming.applyWay : "NONE",
        attackHit: incoming.attackHit,
        parameters: {
            type: "TRUE",
            attack: { power: resolveAttack(battle, source), multiplier: scale },
        },
    });
    const formula = damage.formula(battle, request, owner, {
        exclude: [[damage.sourceFormula, null]],
    });
    const ownStrike =
        type === "ADDITION" && incoming.source === owner && incoming.parameters.type === "PHYSICAL";

    return damage.apply(
        damage.output(formula),
        ownStrike
            ? null
            : {
                  forbidden: new Set(),
                  exclude: [[targetKilled, killId]],
              },
    ).state;
}
