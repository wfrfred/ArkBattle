import type { State as BattleState } from "../../../../../core/battle/index.js";
import { targetKilled } from "../../../../../core/battle/resource/hp/decrease.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { hasRank, side } from "../../../../../core/unit/capability/classification/index.js";
import { removeHook, setHook, update } from "../../../../../core/unit/index.js";
import type { State } from "../../../../common/actions/attack.js";
import { strikeTargets } from "../../../common/attack.js";
import type { Mlynar } from "./unit.js";

export const killId = "mlynar/attack-kills";

export function strike<P extends { readonly kills: number }>(
    battle: BattleState,
    host: Ref<Mlynar>,
    self: actions.Execution<State>,
    action: Ref<actions.Action<P>>,
    scale: number,
): BattleState {
    const execution = ref(self);
    battle = update(
        battle,
        host,
        setHook(targetKilled, {
            id: killId,
            priority: 0,
            accepts: (battle, { unit }) =>
                hasRank(unit) &&
                side("ENEMY")(unit) &&
                self.state.round.targets.some((target) => target === unit.ref) &&
                execution.get(battle)?.lifecycle === "ACTIVE",
            invoke(battle) {
                const { state } = action.get(battle)!;

                return {
                    state: actions.setState(battle, action, { ...state, kills: state.kills + 1 }),
                    value: undefined,
                };
            },
        }),
    );
    battle = strikeTargets(battle, host, self, scale);

    return update(battle, host, removeHook(targetKilled, killId));
}
