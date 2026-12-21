import type { State as BattleState } from "../../../../core/battle/index.js";
import { applyAdjustment } from "../../../../core/battle/resource/hp/adjustment/index.js";
import { registerWait, type Spawn } from "../../../../core/battle/schedule/index.js";
import { Vec2 } from "../../../../core/common/vector.js";
import { Tile } from "../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../core/hook.js";
import { hasVitality } from "../../../../core/unit/capability/vitality/index.js";
import { add, entered, initialize, ref } from "../../../../core/unit/index.js";
import type { ArmorHand, Definition } from "./unit.js";

export function branch(battle: BattleState, id: string): Spawn | undefined {
    const entry = battle.schedule.definition.branches[id]?.phases[0]?.entries[0];

    return entry && "plan" in entry ? entry : undefined;
}

export function returnHome(
    battle: BattleState,
    old: ArmorHand,
    origin: Spawn,
    definition: Definition,
) {
    const source = ref(old);
    const hp = old.vitality.health.hp;
    const { plan, offset, wait } = origin;
    const created = initialize(battle, {
        definition,
        position: Vec2.add(Tile.center(plan.startPosition), offset),
        initial: {
            route: { plan, offset },
            locomotion: { mode: "FLY" },
            facing: { direction: "RIGHT" },
        },
        hooks: Hooks.empty().set(entered, {
            id: "armor-hand/copy-health",
            priority: 0,
            invoke(state, self) {
                if (hasVitality(self)) {
                    state = applyAdjustment(state, {
                        source,
                        target: ref(self),
                        killer: null,
                        delta: hp - self.vitality.health.hp,
                    }).state;
                }

                return { state, value: undefined };
            },
        }),
    });

    battle = registerWait(created.state, ref(created.value), wait);

    return add(battle, created.value);
}
