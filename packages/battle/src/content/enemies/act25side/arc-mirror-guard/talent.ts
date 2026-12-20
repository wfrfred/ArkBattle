import type { State as BattleState } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { install, setState, type Effect } from "../../../../core/effect/index.js";
import {
    receivingEffect,
    type DamageReceivingHost,
} from "../../../../core/effects/damage-receiving.js";
import { Hooks } from "../../../../core/hook.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { compose, entered, ref, update } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

type Armor = Effect<{ readonly hits: number }, DamageReceivingHost>;

export function armorWear(wear: Parameters["wear"]): Hooks {
    function apply(battle: BattleState, self: Armor, hits: number) {
        const penalty = (amount: number) => ({
            id: `@effect/${self.id}/wear`,
            group: null,
            value: [modifier({ addition: hits * amount })],
        });

        return update(
            battle,
            self.ref.host,
            compose(
                vitality.setContribution("defense", penalty(wear.defensePerHit)),
                vitality.setContribution("resistance", penalty(wear.resistancePerHit)),
            ),
        );
    }

    const passive = {
        ...receivingEffect(
            "arc-mirror-guard/armor-wear",
            null,
            () => ({ hits: 0 }),
            0,
            (battle, self, _context, pending) => {
                if (self.state.hits < wear.limit) {
                    const hits = self.state.hits + 1;
                    battle = setState(battle, ref(self), { hits });
                    battle = apply(battle, self, hits);
                }

                return { state: battle, value: pending };
            },
        ),
        onEnable: (battle: BattleState, self: Armor) =>
            self.state.hits === 0 ? battle : apply(battle, self, self.state.hits),
        onDisable(battle: BattleState, self: Armor) {
            const id = `@effect/${self.id}/wear`;

            return update(
                battle,
                self.ref.host,
                compose(
                    vitality.removeContribution("defense", id),
                    vitality.removeContribution("resistance", id),
                ),
            );
        },
    };

    return Hooks.empty().set(entered, {
        id: passive.id,
        priority: 0,
        invoke(battle, self) {
            if (vitality.hasVitality(self)) {
                const host = ref(self);
                battle = install(battle, host, passive, {
                    source: host,
                    scopes: [],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            return { state: battle, value: undefined };
        },
    });
}
