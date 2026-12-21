import type { State as BattleState } from "../../../../core/battle/index.js";
import * as lifePoints from "../../../../core/battle/life-points.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import { registerWait } from "../../../../core/battle/schedule/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import { Tile } from "../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../core/hook.js";
import { resolveMaxHp } from "../../../../core/unit/capability/vitality/index.js";
import { add, initialize, ref, removing } from "../../../../core/unit/index.js";
import { enemyId as yokai } from "../../initial/yokai/parameters.js";
import type { Parameters } from "./parameters.js";
import type { SimulatedArmor } from "./unit.js";

export function summon(
    battle: BattleState,
    source: Ref<SimulatedArmor>,
    { branch, damageRatio }: Parameters["swarm"],
) {
    const entry = battle.schedule.definition.branches[branch]?.phases[0]?.entries[0];
    if (!entry || !("definition" in entry) || entry.definition.id !== yokai) {
        return battle;
    }

    const hooks = Hooks.empty().set(removing, {
        id: "simulated-armor/swarm",
        priority: 0,
        invoke(state, departure) {
            const owner = source.get(state);
            if (departure.reason === "DEATH" && owner?.lifecycle === "ACTIVE") {
                const power = resolveMaxHp(owner.definition.vitality, owner.vitality) * damageRatio;
                const request = damage.createRequest({
                    source,
                    target: source,
                    attackHit: null,
                    applyWay: "NONE",
                    parameters: { type: "TRUE", attack: { power } },
                });
                state = damage.deal(state, request).state;
            }

            return { state, value: undefined };
        },
    });
    const { definition, plan, offset, mode } = entry;
    const created = initialize(battle, {
        definition,
        hooks,
        position: Vec2.add(Tile.center(plan.startPosition), offset),
        initial: {
            route: { plan, offset },
            locomotion: { mode },
            facing: { direction: "RIGHT" },
        },
    });

    const drone = ref(created.value);
    battle = registerWait(created.state, drone, entry.wait);
    battle = lifePoints.register(battle, drone, entry.lifePointLoss);

    return add(battle, created.value);
}
