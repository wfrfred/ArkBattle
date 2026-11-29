import type { State as BattleState } from "../battle/state.js";
import { assertNonnegativeNumber } from "../common/assert.js";
import type { Contribution } from "../common/contribution.js";
import { create as modifier, type Modifier } from "../common/modifier.js";
import { ref, setState, type Definition, type Effect } from "../effect/index.js";
import { TICKS_PER_SECOND } from "../tick.js";
import { update, type Change, type Unit } from "../unit/index.js";
import * as action from "../unit/capability/action/index.js";
import * as skill from "../unit/capability/skill/index.js";
import * as vitality from "../unit/capability/vitality/index.js";

export interface BerserkAttribute<H extends Unit> {
    readonly id: string;
    readonly modifier: (bonus: number) => Modifier;
    readonly set: (entry: Contribution<readonly Modifier[]>) => Change<H>;
    readonly remove: (id: string) => Change<H>;
}

export const attackSpeed: BerserkAttribute<Unit & action.ActionCapability> = {
    id: "attack-speed",
    modifier: (bonus) => modifier({ addition: bonus }),
    set: action.setSpeedContribution,
    remove: action.removeSpeedContribution,
};

export const resistance: BerserkAttribute<Unit & vitality.Vitality> = {
    id: "resistance",
    modifier: (bonus) => modifier({ addition: bonus }),
    set: (entry) => vitality.setContribution("resistance", entry),
    remove: (id) => vitality.removeContribution("resistance", id),
};

export const spRecovery: BerserkAttribute<Unit & skill.SkillCapability> = {
    id: "sp-recovery",
    modifier: (bonus) => modifier({ addition: bonus }),
    set: (entry) => skill.setSpContribution("recoverySpeed", entry),
    remove: (id) => skill.removeSpContribution("recoverySpeed", id),
};

export interface Parameters {
    readonly maxBonus: number;
    readonly minHpRatio: number;
    readonly sample: "HOST" | "SOURCE";
}

export interface State {
    readonly remaining: number;
    readonly lastTick: number;
    readonly bonus: number | null;
}

const interval = TICKS_PER_SECOND / 4;

export function berserk<H extends Unit>(
    attribute: BerserkAttribute<H>,
    { maxBonus, minHpRatio, sample }: Parameters,
): Definition<State, H> {
    assertNonnegativeNumber(maxBonus, "berserk maximum bonus");
    assertNonnegativeNumber(minHpRatio, "berserk minimum HP ratio");

    if (minHpRatio >= 1) {
        throw new RangeError("berserk minimum HP ratio must be less than 1");
    }

    const group = `@berserk/${attribute.id}`;

    function output(
        battle: BattleState,
        self: Effect<State, H>,
        bonus: number | null,
    ): BattleState {
        const id = `@effect/${self.id}/berserk`;

        return update(
            battle,
            self.ref.host,
            bonus === null
                ? attribute.remove(id)
                : attribute.set({ id, group: null, value: [attribute.modifier(bonus)] }),
        );
    }

    return {
        id: group,
        group: { id: group, type: "DEFAULT", priority: 0 },
        initialize: (battle) => ({ remaining: interval, lastTick: battle.tick, bonus: null }),
        onEnable(battle, self) {
            battle = setState(battle, ref(self), { ...self.state, lastTick: battle.tick });

            return output(battle, self, self.state.bonus);
        },
        onDisable: (battle, self) => output(battle, self, null),
        onTick(battle, self) {
            const elapsed = battle.tick - self.state.lastTick;
            if (elapsed <= 0) {
                return battle;
            }

            let remaining = self.state.remaining - elapsed;
            let bonus = self.state.bonus;
            if (remaining <= 0) {
                remaining += (Math.floor(-remaining / interval) + 1) * interval;
                const unit =
                    sample === "HOST" ? self.ref.host.get(battle) : self.source?.get(battle);
                if (unit?.lifecycle === "ACTIVE" && vitality.hasVitality(unit)) {
                    const lost = Math.max(0, 1 - vitality.hpRatio(unit));
                    bonus = maxBonus * Math.min(1, lost / (1 - minHpRatio));
                } else {
                    bonus = null;
                }
            }

            battle = setState(battle, ref(self), { remaining, lastTick: battle.tick, bonus });

            return self.state.bonus === bonus ? battle : output(battle, self, bonus);
        },
    };
}
