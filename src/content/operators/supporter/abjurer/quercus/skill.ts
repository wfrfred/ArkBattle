import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update, type Change } from "../../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";
import type { Quercus } from "./unit.js";

export function create(
    s: Parameters["skill"],
    normal: { readonly id: string },
    restore: { readonly id: string },
) {
    const duration =
        s.type === "S1"
            ? { type: "INFINITE" as const }
            : { type: "TIME" as const, durationTicks: s.durationTicks };
    const contribution: Change<Quercus> =
        s.type === "S1"
            ? offense.setAttackContribution({
                  id: s.id,
                  group: null,
                  value: [modifier({ multiplier: s.attack })],
              })
            : actions.setSpeedContribution({
                  id: s.id,
                  group: null,
                  value: [modifier({ addition: s.speed })],
              });
    const removal: Change<Quercus> =
        s.type === "S1"
            ? offense.removeAttackContribution(s.id)
            : actions.removeSpeedContribution(s.id);
    const clear = (battle: BattleState, host: Ref<Quercus>, definition: { readonly id: string }) =>
        actions.clearCooldown(battle, ref(host.get(battle)!.action.actions.get(definition.id)!));

    return {
        id: s.id,
        sp: s.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: s.trigger,
            cost: s.cost,
            requirement: s.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: duration,
            }),
            ...(s.type === "S1"
                ? {
                      operations: {
                          STOP: (battle, _host, active) => skills.finish(battle, ref(active)),
                      },
                  }
                : {}),
            onStart(battle, host, active) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                if (
                    host.get(battle)?.lifecycle !== "ACTIVE" ||
                    ref(active).get(battle)?.lifecycle !== "ACTIVE"
                ) {
                    return battle;
                }

                battle = update(battle, host, contribution);

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? clear(battle, host, restore)
                    : battle;
            },
            onEnd(battle, host) {
                battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                battle = update(battle, host, removal);

                return host.get(battle)?.lifecycle === "ACTIVE"
                    ? clear(battle, host, normal)
                    : battle;
            },
        },
    } satisfies skills.Definition<object, object, Quercus>;
}
