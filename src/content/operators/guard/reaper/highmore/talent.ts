import * as ep from "../../../../../core/battle/resource/ep/healing/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { outputRecovery, recoveryHooks } from "../recovery.js";

export function createHooks(amount: number | null) {
    return amount === null
        ? Hooks.empty()
        : recoveryHooks(
              outputRecovery(
                  "highmore/elemental-healing",
                  (battle, host) => {
                      const request: ep.Request = {
                          source: host,
                          target: host,
                          parameters: { power: amount },
                      };

                      return ep.heal(battle, request).state;
                  },
                  () => true,
              ),
          );
}
