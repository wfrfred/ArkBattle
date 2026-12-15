import { cardForUnit } from "../../../core/battle/deployment/index.js";
import * as cards from "../../../core/battle/deployment/deck/card/index.js";
import type { State as BattleState } from "../../../core/battle/index.js";
import { ref, type Ref } from "../../../core/common/ref.js";
import * as skills from "../../../core/unit/capability/skill/index.js";
import { compose, setHook, type Unit } from "../../../core/unit/index.js";

export interface State {
    readonly uses: number;
}

const key = Symbol("skill-uses");

export interface CardState {
    readonly [key]: number;
}

export function limited<S extends object>(
    base: cards.Definition<S, "UNIQUE">,
): cards.Definition<S & CardState, "UNIQUE"> {
    return {
        ...base,
        initialize(battle) {
            const { state, value } = base.initialize(battle);

            return { state, value: { ...value, [key]: 0 } };
        },
    };
}

function paired(card: cards.Card): card is cards.Card<CardState, "UNIQUE"> {
    return card.policy === "UNIQUE" && key in card.state;
}

function usageCard(battle: BattleState, host: Ref<Unit>) {
    const card = cardForUnit(battle, host)?.get(battle);

    return card && paired(card) ? card : null;
}

export function available(battle: BattleState, skill: skills.Skill<State>, limit: number): boolean {
    return (usageCard(battle, ref(skill).host)?.state[key] ?? skill.state.uses) < limit;
}

export function track(skill: skills.Skill<State>, limit: number) {
    const reference = ref(skill);

    return compose(
        setHook(skills.activationStarted, {
            id: "@skill/uses",
            priority: 1,
            invoke: (battle) => ({ state: consume(battle, reference), value: undefined }),
        }),
        skills.setRestriction("recoveryRestrictions", {
            id: "@skill/uses",
            group: null,
            value: { allows: (battle) => available(battle, reference.get(battle)!, limit) },
        }),
    );
}

function consume(battle: BattleState, skill: Ref<skills.Skill<State>>): BattleState {
    const card = usageCard(battle, skill.host);

    if (card) {
        return cards.setState(battle, ref(card), { ...card.state, [key]: card.state[key] + 1 });
    }

    const state = skill.get(battle)!.state;

    return skills.setState(battle, skill, { ...state, uses: state.uses + 1 });
}
