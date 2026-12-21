import type { State as BattleState } from "../../../../core/battle/index.js";
import * as lifePoints from "../../../../core/battle/life-points.js";
import { registerWait } from "../../../../core/battle/schedule/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import { Vec2 } from "../../../../core/common/vector.js";
import * as effects from "../../../../core/effect/index.js";
import { Tile, World } from "../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../core/hook.js";
import { add, initialize, ref, remove, type Unit } from "../../../../core/unit/index.js";
import { launch, phase } from "./action.js";
import { clearArmor, mount, plates } from "./pair.js";
import { enemyId } from "./parameters.js";

export { clearArmor };

export function armorUnits(battle: BattleState, owner: Ref<Unit>): Unit[] {
    const result: Unit[] = [];

    for (const { source } of plates(battle, owner)) {
        const unit = source.get(battle);
        if (unit?.lifecycle === "ACTIVE") {
            result.push(unit);
        }
    }

    return result;
}

export function hasArmor(battle: BattleState, owner: Ref<Unit>): boolean {
    return armorUnits(battle, owner).some((unit) => {
        const state = phase(unit);

        return state === "STARTING" || state === "DOCKED";
    });
}

export function deployArmor(battle: BattleState, owner: Ref<Unit>): BattleState {
    const branch = battle.schedule.definition.branches.acfnca?.phases[0];
    if (!branch) {
        return battle;
    }

    battle = clearArmor(battle, owner);

    for (const entry of branch.entries) {
        const boss = owner.get(battle);
        if (boss?.lifecycle !== "ACTIVE") {
            break;
        }
        if (!("definition" in entry) || entry.definition.id !== enemyId) {
            continue;
        }

        const { definition, plan, offset, mode } = entry;
        const position = Vec2.add(Tile.center(plan.startPosition), offset);
        const dx = World.toTile(position)[0] - World.toTile(boss.position)[0];
        if (dx === 0) {
            continue;
        }

        const created = initialize(battle, {
            definition,
            hooks: Hooks.empty(),
            position,
            initial: {
                route: { plan, offset },
                locomotion: { mode },
                facing: { direction: dx < 0 ? "LEFT" : "RIGHT" },
            },
        });
        const child = ref(created.value);
        battle = registerWait(created.state, child, entry.wait);
        battle = lifePoints.register(battle, child, entry.lifePointLoss);
        battle = add(battle, created.value);

        if (child.get(battle)?.lifecycle !== "ACTIVE") {
            continue;
        }
        if (owner.get(battle)?.lifecycle !== "ACTIVE") {
            return remove(battle, child, { reason: "DEATH", killer: null });
        }

        battle = effects.install(battle, owner, mount, {
            source: child,
            scopes: [child],
            expiration: { type: "INFINITE" },
            durable: true,
            enabled: true,
            resistable: false,
        }).state;
    }

    return battle;
}

export function launchArmor(battle: BattleState, owner: Ref<Unit>): BattleState {
    for (const { source } of plates(battle, owner)) {
        if (source.get(battle)?.lifecycle === "ACTIVE") {
            battle = launch(battle, source);
        }
    }

    return battle;
}
