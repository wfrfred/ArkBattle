import type { State as BattleState } from "../battle/state.js";
import { assertNonnegativeNumber } from "../common/assert.js";
import type { Contribution } from "../common/contribution.js";
import { create as modifier, type Modifier } from "../common/modifier.js";
import { ref, setState, type Definition, type Effect } from "../effect/index.js";
import { update, type Change, type Unit } from "../unit/index.js";
import * as action from "../unit/capability/action/index.js";
import * as offense from "../unit/capability/offense/index.js";
import * as skill from "../unit/capability/skill/index.js";
import * as vitality from "../unit/capability/vitality/index.js";

export interface BerserkAttribute<H extends Unit> {
    readonly id: string;
    readonly modifier: (bonus: number) => Modifier;
    readonly set: (entry: Contribution<readonly Modifier[]>) => Change<H>;
    readonly remove: (id: string) => Change<H>;
}

export const attack: BerserkAttribute<Unit & offense.Offense> = {
    id: "attack",
    modifier: (bonus) => modifier({ multiplier: bonus }),
    set: offense.setAttackContribution,
    remove: offense.removeAttackContribution,
};

export const defense: BerserkAttribute<Unit & vitality.Vitality> = {
    id: "defense",
    modifier: (bonus) => modifier({ multiplier: bonus }),
    set: (entry) => vitality.setContribution("defense", entry),
    remove: (id) => vitality.removeContribution("defense", id),
};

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

export interface BerserkState {
    readonly bonus: number | null;
}

export type BerserkDefinition<H extends Unit> = Definition<BerserkState, H>;

export type BerserkEffect<H extends Unit> = Effect<BerserkState, H>;

export function berserk<H extends Unit>(
    attribute: BerserkAttribute<H>,
    { maxBonus, minHpRatio, sample }: Parameters,
): BerserkDefinition<H> {
    assertNonnegativeNumber(maxBonus, "berserk maximum bonus");
    assertNonnegativeNumber(minHpRatio, "berserk minimum HP ratio");

    if (minHpRatio >= 1) {
        throw new RangeError("berserk minimum HP ratio must be less than 1");
    }

    const group = `@berserk/${attribute.id}`;

    function output(
        battle: BattleState,
        self: BerserkEffect<H>,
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

    function refresh(battle: BattleState, self: BerserkEffect<H>): BattleState {
        const unit = sample === "HOST" ? self.ref.host.get(battle) : self.source?.get(battle);
        const bonus =
            unit?.lifecycle === "ACTIVE" && vitality.hasVitality(unit)
                ? maxBonus * Math.min(1, Math.max(0, 1 - vitality.hpRatio(unit)) / (1 - minHpRatio))
                : null;
        if (bonus === self.state.bonus) {
            return battle;
        }

        battle = setState(battle, ref(self), { bonus });

        return output(battle, self, bonus);
    }

    return {
        id: group,
        group: { id: group, type: "DEFAULT", priority: 0 },
        initialize: () => ({ bonus: null }),
        onEnable: refresh,
        onTick: refresh,
        onDisable(battle, self) {
            if (self.state.bonus === null) {
                return battle;
            }

            battle = setState(battle, ref(self), { bonus: null });

            return output(battle, self, null);
        },
    };
}
