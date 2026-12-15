import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import { receiving } from "../../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { World } from "../../../../../core/geometry/coordinate.js";
import { containsTile } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import { hasProfession, side } from "../../../../../core/unit/capability/classification/index.js";
import {
    hasOccupancy,
    type Occupancy,
} from "../../../../../core/unit/capability/occupancy/index.js";
import {
    hasTargetable,
    setTauntContribution,
} from "../../../../../core/unit/capability/targetable/capability.js";
import {
    hasVitality,
    living,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    entered,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../core/unit/index.js";
import { entryAura } from "../../../../common/aura.js";
import { presentEnemy } from "../../../../common/targeting.js";
import type { Parameters } from "./parameters.js";
import { kazimierz, reaction, trueDamage } from "./reaction.js";

const permanent = {
    scopes: [],
    expiration: { type: "INFINITE" },
    enabled: true,
    resistable: false,
    durable: false,
} as const;

export function ranger(talent: Parameters["ranger"]) {
    if (!talent) {
        return Hooks.empty();
    }

    const id = "mlynar/ranger";
    const definition: effects.Definition<
        { readonly enhanced: boolean },
        Unit & Occupancy & Vitality
    > = {
        id,
        group: null,
        initialize: () => ({ enhanced: false }),
        onEnable(battle, self) {
            const reference = ref(self);
            const key = `@effect/${self.id}/ranger`;

            return update(
                battle,
                self.ref.host,
                compose(
                    setHook(damage.sourceFormula, {
                        id: key,
                        priority: 0,
                        accepts: (_battle, { request }) => request.nature !== "LOSS",
                        invoke(battle, _context, value) {
                            const scale = reference.get(battle)!.state.enhanced
                                ? talent.enhanced
                                : talent.scale;

                            return {
                                state: battle,
                                value: {
                                    ...value,
                                    attack: {
                                        ...value.attack,
                                        multiplier: value.attack.multiplier * scale,
                                    },
                                },
                            };
                        },
                    }),
                    setHook(receiving, {
                        id: key,
                        priority: 0,
                        invoke: (battle, context, pending) => ({
                            state: battle,
                            value:
                                context.type === "DAMAGE" &&
                                context.request.nature !== "LOSS" &&
                                pending.type === "NORMAL" &&
                                reference.get(battle)!.state.enhanced
                                    ? {
                                          ...pending,
                                          amount: pending.amount * (1 - talent.reduction),
                                      }
                                    : pending,
                        }),
                    }),
                ),
            );
        },
        onTick(battle, self) {
            const host = self.ref.host.get(battle)!;
            const contains = containsTile(
                World.toTile(host.position),
                talent.range,
                host.occupancy.direction,
            );
            const enhanced =
                all(battle)
                    .filter(presentEnemy)
                    .filter((unit) => contains(World.toTile(unit.position)))
                    .take(talent.count)
                    .toArray().length === talent.count;

            return self.state.enhanced === enhanced
                ? battle
                : effects.setState(battle, ref(self), { enhanced });
        },
        onDisable(battle, self) {
            const key = `@effect/${self.id}/ranger`;

            return update(
                battle,
                self.ref.host,
                compose(removeHook(damage.sourceFormula, key), removeHook(receiving, key)),
            );
        },
    };

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke: (battle, self) => ({
            state:
                hasOccupancy(self) && hasVitality(self)
                    ? effects.install(battle, ref(self), definition, {
                          ...permanent,
                          source: ref(self),
                      }).state
                    : battle,
            value: undefined,
        }),
    });
}

export function retaliation(talent: Parameters["retaliation"]) {
    if (!talent) {
        return Hooks.empty();
    }

    const id = "mlynar/retaliation";
    const child = reaction(id, (battle, owner, request) => {
        const attacker = request.source?.get(battle);

        return attacker && living(attacker) && side("ENEMY")(attacker)
            ? trueDamage(battle, owner, attacker, request, talent.scale, "NORMAL")
            : battle;
    });
    const aura = entryAura(
        "mlynar/retaliation-aura",
        child,
        (_battle, _source, target): target is Unit & Vitality =>
            hasVitality(target) &&
            hasProfession(target) &&
            side("ALLY")(target) &&
            kazimierz(target),
    );
    const taunt = setTauntContribution({
        id,
        group: null,
        value: [modifier({ addition: talent.taunt })],
    });

    return Hooks.empty().set(entered, {
        id,
        priority: 0,
        invoke(battle, self) {
            if (hasTargetable(self)) {
                battle = update(battle, ref(self), taunt);
            }

            return {
                state: effects.install(battle, ref(self), aura, { ...permanent, source: ref(self) })
                    .state,
                value: undefined,
            };
        },
    });
}
