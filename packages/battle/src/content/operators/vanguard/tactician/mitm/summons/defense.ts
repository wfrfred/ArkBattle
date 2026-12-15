import type { State as BattleState } from "../../../../../../core/battle/index.js";
import type { Ref } from "../../../../../../core/common/ref.js";
import { create as modifier } from "../../../../../../core/common/modifier.js";
import * as actions from "../../../../../../core/unit/capability/action/index.js";
import { blocker } from "../../../../../../core/unit/capability/blocking/index.js";
import { setTiles } from "../../../../../../core/unit/capability/range/index.js";
import * as vitality from "../../../../../../core/unit/capability/vitality/index.js";
import { compose, optional, ref, update } from "../../../../../../core/unit/index.js";
import { isLive, type RallyPoint } from "../../rally-point.js";

const id = "mitm/defensive-car";

export function defend(
    battle: BattleState,
    host: Ref<RallyPoint>,
    extraBlock: number,
    defense: number,
) {
    const car = host.get(battle);
    if (car === undefined || !actions.hasAction(car) || !isLive(battle, host)) {
        return battle;
    }

    battle = update(
        battle,
        ref(car),
        compose(
            actions.setRestriction({ id, group: null, value: { allows: () => false } }),
            blocker.setCapacityContribution({
                id,
                group: null,
                value: [{ type: "ADD", value: extraBlock }],
            }),
            vitality.setContribution("defense", {
                id,
                group: null,
                value: [modifier({ multiplier: defense })],
            }),
            setTiles([]),
        ),
    );

    return actions.cancelForUnit(battle, ref(car), "MODE_CHANGED");
}

export function clearDefense(battle: BattleState, host: Ref<RallyPoint>): BattleState {
    return update(
        battle,
        host,
        compose(
            optional(actions.hasAction, actions.removeRestriction(id)),
            blocker.removeCapacityContribution(id),
            vitality.removeContribution("defense", id),
        ),
    );
}
