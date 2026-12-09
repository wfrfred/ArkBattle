import * as increase from "../../../../../core/battle/resource/hp/increase.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { install, ref, type Definition } from "../../../../../core/effect/index.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasSide } from "../../../../../core/unit/capability/classification/index.js";
import { hasOccupancy } from "../../../../../core/unit/capability/occupancy/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { hasRange } from "../../../../../core/unit/capability/range/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { entered, setHook, removeHook, update, type Unit } from "../../../../../core/unit/index.js";
import { aura } from "./aura.js";
import type { Parameters } from "./parameters.js";

export function createHooks(talent: Parameters["talent"]) {
    const id = "rose-salt/healing-aura";
    const child: Definition<object, Unit & Vitality> = {
        id,
        group: null,
        initialize: () => ({}),
        onInstall(battle, self) {
            const reference = ref(self);

            return update(
                battle,
                self.ref.host,
                setHook(increase.receiving, {
                    id: `@effect/${self.id}/${id}`,
                    priority: 0,
                    invoke(state, context, pending) {
                        return {
                            state,
                            value:
                                reference.get(state)?.lifecycle === "ACTIVE" &&
                                context.type === "HEALING" &&
                                pending.type === "NORMAL"
                                    ? { ...pending, amount: pending.amount * talent.healingScale }
                                    : pending,
                        };
                    },
                }),
            );
        },
        onEnd: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(increase.receiving, `@effect/${self.id}/${id}`),
            ),
    };
    const field = aura(`${id}/field`, child);
    const penalty = offense.setAttackContribution({
        id,
        group: null,
        value: [modifier({ multiplier: talent.attack })],
    });

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, host) {
            if (offense.hasOffense(host)) {
                battle = update(battle, ref(host), penalty);
            }

            const current = ref(host).get(battle);
            if (
                current?.lifecycle !== "ACTIVE" ||
                !hasSide(current) ||
                !hasRange(current) ||
                !hasOccupancy(current)
            ) {
                return { state: battle, value: undefined };
            }

            return {
                state: install(battle, ref(current), field, {
                    source: ref(current),
                    scopes: [],
                    enabled: true,
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                }).state,
                value: undefined,
            };
        },
    });
}
