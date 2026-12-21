import type { State as BattleState } from "../../../../core/battle/index.js";
import { assertFiniteNumber } from "../../../../core/common/assert.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { Hooks, key } from "../../../../core/hook.js";
import { TICKS_PER_SECOND } from "../../../../core/tick.js";
import {
    removeAttackContribution,
    setAttackContribution,
    type Offense,
} from "../../../../core/unit/capability/offense/index.js";
import {
    removeMaxHpContribution,
    setMaxHpContribution,
    type Vitality,
} from "../../../../core/unit/capability/vitality/index.js";
import { compose, update, type Unit } from "../../../../core/unit/index.js";
import type { Parameters } from "./parameters.js";

type ReadStacks = (battle: BattleState) => number;

type Host = Unit & Offense & Vitality;

const id = "sleepless-mountain/kjerag";
const stacks = key<{ readonly id: string; readonly read: ReadStacks }, Unit>(id);

export function kjeragBond(read: ReadStacks): Hooks {
    return Hooks.empty().set(stacks, { id, read });
}

interface State {
    readonly count: number | null;
    readonly nextTick: number | null;
}

export function bond(parameters: Parameters["bond"]): effects.Definition<State, Host> {
    function refresh(battle: BattleState, self: effects.Effect<State, Host>) {
        const host = self.ref.host;
        const input = host.get(battle)!.hooks.find(stacks, id);
        const value = input ? input.read(battle) : 0;
        assertFiniteNumber(value, "kjeragShip");
        const count = Math.floor(Math.abs(value / parameters.step));
        battle = effects.setState(battle, effects.ref(self), {
            count,
            nextTick: input ? battle.tick + TICKS_PER_SECOND : null,
        });

        if (count === self.state.count) {
            return battle;
        }

        const hp = parameters.baseHp + parameters.hpPerStack * count;
        const attack = parameters.baseAttack + parameters.attackPerStack * count;

        return update(
            battle,
            host,
            compose(
                setMaxHpContribution({ id, group: null, value: [modifier({ multiplier: hp })] }),
                setAttackContribution({
                    id,
                    group: null,
                    value: [modifier({ multiplier: attack })],
                }),
            ),
        );
    }

    return {
        id,
        group: null,
        initialize: () => ({ count: null, nextTick: 0 }),
        onEnable: refresh,
        onTick: (battle, self) =>
            self.state.nextTick !== null && battle.tick >= self.state.nextTick
                ? refresh(battle, self)
                : battle,
        onDisable(battle, self) {
            battle = effects.setState(battle, effects.ref(self), { count: null, nextTick: 0 });

            return update(
                battle,
                self.ref.host,
                compose(removeMaxHpContribution(id), removeAttackContribution(id)),
            );
        },
    };
}
