import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { receivingEffect } from "../../../../core/effects/damage-receiving.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hasSide,
    rank,
    side,
    type Sided,
} from "../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, entered, ref, remove, removing, type Unit } from "../../../../core/unit/index.js";
import { enemyIds as springIds } from "../hunter-spring/parameters.js";
import { enemyIds, type Enhanced } from "./parameters.js";

const springs = new Set<string>(springIds);
const family = new Set<string>([...enemyIds, ...springIds]);

function companions(battle: BattleState, owner: Unit & Sided) {
    return all(battle)
        .filter((unit) => ref(unit) !== ref(owner) && family.has(unit.definition.id))
        .filter(living)
        .filter(isPresent)
        .filter(side(owner.side.value))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(allowsRestrictions(battle, owner));
}

const mark: effects.Definition<object, Unit> = {
    id: "simulated-hunter/marked",
    group: null,
    initialize: () => ({}),
};

export function springTargets(battle: BattleState, owner: Unit & Sided, skill: "CHASE" | "LINE") {
    return companions(battle, owner)
        .filter((unit) => springs.has(unit.definition.id))
        .filter((unit) =>
            skill === "LINE"
                ? rank(["ELITE"])(unit)
                : effects
                      .forHost(battle, ref(unit))
                      .some(
                          (effect) => effect.definition === mark && effect.lifecycle === "ACTIVE",
                      ),
        )
        .map(ref)
        .toArray();
}

function initial(source: Ref<Unit>, scope: Ref<Unit>): effects.Initial {
    return {
        source,
        scopes: [scope],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    };
}

export function passive(enhanced: Enhanced | null) {
    const protection =
        enhanced &&
        receivingEffect(
            "simulated-hunter/protection",
            { id: "achunt_summonee", type: "DEFAULT", priority: 0 },
            () => ({}),
            0,
            (state, _self, { basis }, pending) => ({
                state,
                value:
                    pending.type === "NORMAL" &&
                    (basis.type === "PHYSICAL" || basis.type === "ARTS")
                        ? { ...pending, amount: pending.amount * enhanced.damageScale }
                        : pending,
            }),
        );
    const identify: effects.Definition<object, Unit> = {
        id: "simulated-hunter/identify",
        group: null,
        initialize: () => ({}),
        onEnd(battle, self, reason) {
            const owner = self.ref.host.get(battle);
            if (reason !== "EXPIRED" || !owner || !hasSide(owner) || !living(owner)) {
                return battle;
            }

            const host = ref(owner);

            for (const other of companions(battle, owner)) {
                battle = effects.install(battle, ref(other), mark, initial(host, host)).state;

                if (protection) {
                    battle = effects.install(
                        battle,
                        host,
                        protection,
                        initial(host, ref(other)),
                    ).state;
                }
            }

            return battle;
        },
    };

    return Hooks.empty()
        .set(entered, {
            id: identify.id,
            priority: 0,
            invoke(battle, self) {
                const installed = effects.install(battle, ref(self), identify, {
                    source: ref(self),
                    scopes: [],
                    expiration: effects.duration(1),
                    enabled: true,
                    resistable: false,
                    durable: true,
                });

                return { state: installed.state, value: undefined };
            },
        })
        .set(removing, {
            id: "simulated-hunter/kill-companions",
            priority: 0,
            invoke(battle, { unit, reason }) {
                if (reason === "DEATH" && hasSide(unit)) {
                    for (const other of companions(battle, unit).map(ref).toArray()) {
                        if (other.get(battle)?.lifecycle === "ACTIVE") {
                            battle = remove(battle, other, { reason: "DEATH", killer: ref(unit) });
                        }
                    }
                }

                return { state: battle, value: undefined };
            },
        });
}
