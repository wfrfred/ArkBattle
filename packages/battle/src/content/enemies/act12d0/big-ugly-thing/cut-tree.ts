import type { State as BattleState } from "../../../../core/battle/index.js";
import { pick } from "../../../../core/battle/rng.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import { fromVector, turn, type Facing } from "../../../../core/unit/capability/facing/index.js";
import type { Unit } from "../../../../core/unit/index.js";
import * as timed from "../../../common/actions/timed.js";
import { trees, fell } from "../../../devices/wooden-wall.js";

export function candidates(battle: BattleState, self: Unit) {
    return trees(battle).filter((tree) => {
        const target = tree.get(battle);

        return (
            target !== undefined && Vec2.distanceSquared(self.position, target.position) <= 1.8 ** 2
        );
    });
}

export function cutTree(ticks: number) {
    return timed.create<object, { tree: Ref<Unit> }, Facing, "FELL">({
        id: "cuttree",
        normalAttack: false,
        applyWay: "RANGED",
        period: { type: "TIME_RATE", mode: "DELTA", ticks },
        scalePeriod: null,
        initialize: (battle) => ({ state: battle, value: {} }),
        prepare(battle, host) {
            const [first, ...others] = candidates(battle, host.get(battle)!);
            if (!first) {
                return { state: battle, value: null };
            }

            const choice = pick(battle, [first, ...others]);

            return {
                state: choice.state,
                value: {
                    round: { tree: choice.value },
                    timing: {
                        type: "FIXED",
                        durationTicks: 70,
                        triggers: [{ type: "FELL", offsetTicks: 47 }],
                    },
                },
            };
        },
        onStart(battle, host, self) {
            battle = timed.reportStart(battle, host, self);
            const tree = self.state.round.tree.get(battle)!;
            const direction = fromVector(Vec2.sub(tree.position, host.get(battle)!.position));

            return direction === null ? battle : turn(battle, host, direction);
        },
        onTrigger: (battle, host, self) => fell(battle, self.state.round.tree, host),
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });
}
