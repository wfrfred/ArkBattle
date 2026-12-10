import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref } from "../../../../../core/common/ref.js";
import { setState, type Definition, type Effect } from "../../../../../core/effect/index.js";
import { nextPeriodicTick, secondsToTicks } from "../../../../../core/tick.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { shiftable } from "../../../../../core/unit/capability/shifting/index.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import { installContact, type ContactEffect } from "../alchemy-unit.js";
import type { Parameters } from "./parameters.js";

type Recipient = Unit & offense.Offense;

interface State {
    readonly next: number;
    readonly penalty: number;
}

const id = "homebound/hit-rate";
const intervalTicks = secondsToTicks(0.1);

export function isHeavy(battle: BattleState, unit: Unit, threshold: number): boolean {
    return shiftable.hasShiftable(unit) && shiftable.resolveMassLevel(battle, unit) >= threshold;
}

function hitRate(talent: NonNullable<Parameters["talent"]>): Definition<State, Recipient> {
    function refresh(battle: BattleState, self: Effect<State, Recipient>, next: number) {
        const unit = self.ref.host.get(battle)!;
        const penalty = isHeavy(battle, unit, talent.massThreshold) ? talent.heavy : talent.light;
        battle = setState(battle, ref(self), { next, penalty });

        if (penalty === self.state.penalty) {
            return battle;
        }

        // Keep every contact eligible for weight updates even while its contribution loses.
        const entry = {
            id: `@effect/${self.id}/hit-rate`,
            group: { id, priority: penalty },
            value: [modifier({ finalScaler: 1 - penalty })],
        };

        return update(
            battle,
            self.ref.host,
            compose(
                offense.setHitRateContribution("PHYSICAL", entry),
                offense.setHitRateContribution("ARTS", entry),
            ),
        );
    }

    return {
        id,
        group: null,
        initialize: (battle) => ({ next: battle.tick, penalty: 0 }),
        onEnable(battle, self) {
            return refresh(battle, self, battle.tick + intervalTicks);
        },
        onTick(battle, self) {
            return battle.tick < self.state.next
                ? battle
                : refresh(
                      battle,
                      self,
                      nextPeriodicTick(self.state.next, battle.tick, intervalTicks),
                  );
        },
        onDisable(battle, self) {
            battle = setState(battle, ref(self), { ...self.state, penalty: 0 });
            const key = `@effect/${self.id}/hit-rate`;

            return update(
                battle,
                self.ref.host,
                compose(
                    offense.removeHitRateContribution("PHYSICAL", key),
                    offense.removeHitRateContribution("ARTS", key),
                ),
            );
        },
    };
}

export function talentContacts(talent: Parameters["talent"]): readonly ContactEffect[] {
    if (talent === null) {
        return [];
    }

    const definition = hitRate(talent);

    return [
        (battle, field, target) => {
            const unit = target.get(battle);

            return unit?.lifecycle === "ACTIVE" && offense.hasOffense(unit)
                ? installContact(battle, field, ref(unit), definition)
                : { state: battle, value: null };
        },
    ];
}
