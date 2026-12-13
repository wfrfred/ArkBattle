import { sourceOutput } from "../../../../core/battle/resource/ep/damage/index.js";
import { Hooks } from "../../../../core/hook.js";
import { rank, side } from "../../../../core/unit/capability/classification/index.js";

const elite = rank(["ELITE", "BOSS"]);
const enemy = side("ENEMY");

export function eliteInjury(scale: number) {
    return scale === 1
        ? Hooks.empty()
        : Hooks.empty().set(sourceOutput, {
              id: "ritualist/elite-injury",
              priority: 0,
              invoke(state, { request }, amount) {
                  const target = request.target.get(state);

                  return {
                      state,
                      value:
                          target !== undefined && enemy(target) && elite(target)
                              ? amount * scale
                              : amount,
                  };
              },
          });
}
