import type { State as BattleState } from "../../../../core/battle/index.js";
import * as lifePoints from "../../../../core/battle/life-points.js";
import * as rng from "../../../../core/battle/rng.js";
import { registerWait } from "../../../../core/battle/schedule/index.js";
import * as statistics from "../../../../core/battle/statistics.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { Tile, type WorldPosition } from "../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { hpRatio, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { add, initialize, ref, type Unit } from "../../../../core/unit/index.js";
import { enemyId } from "../reverberation/parameters.js";
import { depress } from "../reverberation/resonance.js";
import { stringId, type Parameters } from "./parameters.js";

function summon(battle: BattleState, passion: boolean) {
    const entry = battle.schedule.definition.branches.summon_enemy?.phases[0]?.entries[0];
    if (!entry || !("definition" in entry) || entry.definition.id !== enemyId) {
        return battle;
    }

    const x = rng.next(battle);
    const y = rng.next(x.state);
    const offset: WorldPosition = [
        entry.offset[0] + (x.value * 2 - 1) * entry.randomRange[0],
        entry.offset[1] + (y.value * 2 - 1) * entry.randomRange[1],
    ];
    const created = initialize(y.state, {
        definition: entry.definition,
        hooks: Hooks.empty(),
        position: Vec2.add(Tile.center(entry.plan.startPosition), offset),
        initial: {
            route: { plan: entry.plan, offset },
            locomotion: { mode: entry.mode },
            facing: { direction: "RIGHT" },
        },
    });

    const child = ref(created.value);
    battle = registerWait(created.state, child, entry.wait);

    if (entry.statistics !== null) {
        battle = statistics.register(battle, child, entry.statistics);
    }

    battle = lifePoints.register(battle, child, entry.lifePointLoss);

    battle = add(battle, created.value);

    return passion ? battle : depress(battle, child);
}

interface State {
    readonly checkAt: number;
    readonly low: boolean | null;
    readonly summonAt: number;
}

const interval = secondsToTicks(0.5);

export function summoning({
    id,
    highTicks,
    lowTicks,
    threshold,
}: Parameters): effects.Definition<State, Unit & Vitality> {
    return {
        id: "simulated-pipe/summon",
        group: null,
        initialize: ({ tick }) => ({ checkAt: tick + interval, low: null, summonAt: Infinity }),
        onTick(battle, self) {
            const { tick } = battle;
            const { checkAt, low, summonAt } = self.state;
            if (tick < checkAt && tick < summonAt) {
                return battle;
            }

            const next = tick >= checkAt ? hpRatio(self.ref.host.get(battle)!) < threshold : low;
            const period = next ? lowTicks : highTicks;
            const due = next === low && tick >= summonAt;
            battle = effects.setState(battle, ref(self), {
                checkAt: tick >= checkAt ? tick + interval : checkAt,
                low: next,
                summonAt: next !== low || due ? tick + period : summonAt,
            });

            return due ? summon(battle, id === stringId) : battle;
        },
    };
}
