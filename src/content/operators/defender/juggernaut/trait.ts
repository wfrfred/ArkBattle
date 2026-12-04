import { receiving } from "../../../../core/battle/resource/hp/decrease.js";
import { blocked } from "../../../../core/battle/blocking/index.js";
import { blocker } from "../../../../core/unit/capability/blocking/index.js";
import { install } from "../../../../core/effect/index.js";
import { healFree } from "../../../../core/effects/protection.js";
import { Hooks } from "../../../../core/hook.js";
import { entered, ref } from "../../../../core/unit/index.js";

export function hooks(blockedDamageScale: number): Hooks {
    const shared = Hooks.empty().set(entered, {
        id: "juggernaut/heal-free",
        priority: 0,
        invoke(battle, self) {
            return {
                state: install(battle, ref(self), healFree, {
                    source: null,
                    scopes: [],
                    resistable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });

    return blockedDamageScale === 1
        ? shared
        : shared.set(receiving, {
              id: "juggernaut/blocked-source-reduction",
              priority: 90, // after Mudrock's shield, before final HP settlement
              accepts: (_battle, context) =>
                  context.type === "DAMAGE" && context.request.nature !== "LOSS",
              invoke(battle, context, pending) {
                  if (
                      context.type !== "DAMAGE" ||
                      pending.type !== "NORMAL" ||
                      pending.amount <= 0
                  ) {
                      return { state: battle, value: pending };
                  }

                  const host = context.request.target.get(battle);
                  const source = context.request.source;

                  return {
                      state: battle,
                      value:
                          host !== undefined &&
                          blocker.hasBlocker(host) &&
                          source !== null &&
                          blocked(battle, ref(host)).some((candidate) => candidate === source)
                              ? { ...pending, amount: pending.amount * blockedDamageScale }
                              : pending,
                  };
              },
          });
}
