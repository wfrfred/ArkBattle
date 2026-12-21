import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { receiving } from "../../../../core/battle/resource/hp/decrease.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import {
    bindImmunity,
    blockFree,
    palsyingImmunity,
    selfBind,
} from "../../../../core/effects/abnormal/index.js";
import { invincible, unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import { Hooks } from "../../../../core/hook.js";
import { side, rank } from "../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { shiftable } from "../../../../core/unit/capability/shifting/index.js";
import {
    hasTargetable,
    setTauntContribution,
} from "../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import { all, entered, ref, update } from "../../../../core/unit/index.js";

export const docked = effects.composeEffect(invincible, [selfBind]);

const passive = effects.composeEffect(unbalanceImmunity, [
    blockFree,
    bindImmunity,
    palsyingImmunity,
]);

export const protection = Hooks.empty()
    .set(entered, {
        id: "armor-hand/protection",
        priority: 0,
        invoke(battle, self) {
            if (hasTargetable(self) && shiftable.hasShiftable(self)) {
                const host = ref(self);
                const initial: effects.Initial = {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: true,
                };
                battle = update(
                    battle,
                    host,
                    setTauntContribution({
                        id: "armor-hand/taunt",
                        group: null,
                        value: [modifier({ addition: 1 })],
                    }),
                );
                battle = effects.install(battle, host, passive, initial).state;
                battle = effects.install(battle, host, docked, initial).state;
            }

            return { state: battle, value: undefined };
        },
    })
    .set(receiving, {
        id: "armor-hand/transfer",
        priority: 0,
        invoke(battle, context, pending) {
            if (
                context.type !== "DAMAGE" ||
                context.request.nature === "LOSS" ||
                pending.type === "CANCELLED"
            ) {
                return { state: battle, value: pending };
            }

            const boss = all(battle)
                .filter(living)
                .filter(isPresent)
                .filter(side("ENEMY"))
                .filter(rank(["BOSS"]))
                .find((unit) => unit.definition.id === "enemy_9013_acstmk_2");
            if (boss) {
                const power = pending.amount;
                const request = damage.createRequest({
                    source: null,
                    target: ref(boss),
                    attackHit: null,
                    applyWay: "NONE",
                    nature: "LOSS",
                    hitRecovery: false,
                    parameters: { type: "TRUE", attack: { power } },
                });
                battle = damage.apply({
                    state: battle,
                    request,
                    value: {
                        basis: { type: "TRUE", power },
                        initial: { type: "NORMAL", amount: power },
                    },
                }).state;
            }

            return { state: battle, value: pending };
        },
    });
