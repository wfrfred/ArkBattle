import { create as modifier } from "../../../../../core/common/modifier.js";
import { install } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { profession } from "../../../../../core/unit/capability/classification/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { entered, ref, update } from "../../../../../core/unit/index.js";
import { protectionAura } from "./protection-aura.js";
import type { Parameters } from "./parameters.js";

export function talent(parameters: Parameters["talent"]): Hooks {
    if (parameters === null) {
        return Hooks.empty();
    }

    const accepts = parameters.allProfessions
        ? profession(
              [
                  "VANGUARD",
                  "GUARD",
                  "DEFENDER",
                  "SNIPER",
                  "CASTER",
                  "MEDIC",
                  "SUPPORTER",
                  "SPECIALIST",
              ],
              false,
          )
        : profession(["GUARD", "VANGUARD"], false);
    const aura = protectionAura(
        "bison/cross-cover",
        parameters.range,
        modifier({ addition: parameters.defense }),
        accepts,
    );
    const own = vitality.setContribution("defense", {
        id: "bison/cross-cover/self",
        group: null,
        value: [modifier({ addition: parameters.defense })],
    });

    return Hooks.empty().set(entered, {
        id: "bison/deployment",
        priority: 0,
        invoke(state, self) {
            if (!vitality.hasVitality(self)) {
                return { state, value: undefined };
            }

            const host = ref(self);
            state = update(state, host, own);

            return {
                state: install(state, host, aura, {
                    source: host,
                    scopes: [],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                }).state,
                value: undefined,
            };
        },
    });
}
