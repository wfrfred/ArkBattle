import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { update } from "../../../../../core/unit/index.js";
import * as attackBehavior from "./action.js";
import type { Parameters } from "./parameters.js";
import type { Greythroat } from "./unit.js";

export function create(s: Parameters["skill"], attack: ReturnType<typeof attackBehavior.create>) {
    const duration =
        s.type === "S1"
            ? { type: "INFINITE" as const }
            : { type: "TIME" as const, durationTicks: s.durationTicks };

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
                duration,
            }),
            ...(s.type === "S1"
                ? {
                      accepts: (battle, host) => attackBehavior.accepts(battle, host, attack),
                  }
                : {
                      onStart(battle, host, active) {
                          battle = actions.cancelForUnit(battle, host, "INTERRUPTED");

                          if (
                              host.get(battle)?.lifecycle !== "ACTIVE" ||
                              ref(active).get(battle)?.lifecycle !== "ACTIVE"
                          ) {
                              return battle;
                          }

                          battle = update(
                              battle,
                              host,
                              offense.setAttackContribution({
                                  id: s.id,
                                  group: null,
                                  value: [modifier({ multiplier: s.attack })],
                              }),
                          );
                          const current = host.get(battle);
                          if (current?.lifecycle !== "ACTIVE") {
                              return battle;
                          }

                          return attackBehavior.reset(battle, host, attack);
                      },
                      onEnd(battle, host) {
                          battle = actions.cancelForUnit(battle, host, "INTERRUPTED");
                          battle = update(battle, host, offense.removeAttackContribution(s.id));
                          const current = host.get(battle);
                          if (current?.lifecycle !== "ACTIVE") {
                              return battle;
                          }

                          return attackBehavior.reset(battle, host, attack);
                      },
                  }),
        },
    } satisfies skills.Definition<object, object, Greythroat>;
}
