import type { Result, State as BattleState } from "../../../core/battle/index.js";
import * as lifePoints from "../../../core/battle/life-points.js";
import * as rng from "../../../core/battle/rng.js";
import {
    registerWait,
    type Spawn,
    type UnitDefinition,
    type Wait,
} from "../../../core/battle/schedule/index.js";
import { effectiveMap } from "../../../core/battlefield/navigation/query.js";
import { assert } from "../../../core/common/assert.js";
import type { Ref } from "../../../core/common/ref.js";
import { Vec2 } from "../../../core/common/vector.js";
import { install, type Definition } from "../../../core/effect/index.js";
import { World, type WorldPosition } from "../../../core/geometry/coordinate.js";
import { Hooks } from "../../../core/hook.js";
import { nearestPassableNeighbor } from "../../../core/unit/capability/locomotion/avoidance.js";
import {
    hasRoute,
    reassign,
    type Plan,
    type Route,
} from "../../../core/unit/capability/route/index.js";
import { add, entered, initialize, ref, update, type Unit } from "../../../core/unit/index.js";
import type { EnemyData } from "../../../data/enemy-database.js";
import { readLifePointLoss } from "./parameters.js";

export type Lookup = (id: string) => EnemyData;

export type Summon = Pick<Spawn, "definition" | "mode" | "wait" | "lifePointLoss">;

export function summon(data: EnemyData, definition: UnitDefinition, wait: Wait): Summon {
    const mode = data.fields.motion ?? "WALK";
    assert(mode === "WALK" || mode === "FLY", "unsupported summon motion", TypeError);

    return { definition, mode, wait, lifePointLoss: readLifePointLoss(data.fields) };
}

export interface Origin {
    readonly position: WorldPosition;
    readonly plan: Plan;
    readonly index: number;
    readonly offset: WorldPosition;
}

export function origin(parent: Unit): Origin {
    assert(hasRoute(parent), "route inheritance requires a route", TypeError);
    const { plan, index, offset } = parent.route.main;

    return { position: parent.position, plan, index, offset };
}

export function walkableOrigin(battle: BattleState, parent: Unit): Origin {
    const from = origin(parent);
    const map = effectiveMap(battle.battlefield.navigation, "WALK");
    const tile = World.toTile(from.position);
    if (map.get(tile)?.passable !== false) {
        return from;
    }

    const position = nearestPassableNeighbor(map, tile, from.position);

    return position === null ? from : { ...from, position };
}

function resumeRoute({ plan, index }: Origin): Hooks {
    if (index === 0) {
        return Hooks.empty();
    }

    // Initial hooks precede @route/enter so skipped checkpoints cannot run or sample offsets.
    return Hooks.empty().set(entered, {
        id: "summon/resume-route",
        priority: 0,
        invoke(battle, self) {
            if (hasRoute(self)) {
                battle = update(battle, ref(self), reassign(ref(self.route.main), plan, index));
            }

            return { state: battle, value: undefined };
        },
    });
}

function placement(
    battle: BattleState,
    position: WorldPosition,
    mode: Summon["mode"],
    radius: number,
): Result<WorldPosition | null> {
    const map = effectiveMap(battle.battlefield.navigation, mode);
    if (radius > 0) {
        const x = rng.next(battle);
        const y = rng.next(x.state);
        battle = y.state;
        const point = Vec2.add(position, [(2 * x.value - 1) * radius, (2 * y.value - 1) * radius]);
        if (map.get(World.toTile(point))?.passable) {
            return { state: battle, value: point };
        }
    }

    return { state: battle, value: map.get(World.toTile(position))?.passable ? position : null };
}

function enter(
    battle: BattleState,
    from: Origin,
    child: Summon,
    position: WorldPosition,
): Result<Ref<Unit & Route>> {
    const created = initialize(battle, {
        definition: child.definition,
        position,
        hooks: resumeRoute(from),
        initial: {
            route: { plan: from.plan, offset: from.offset },
            locomotion: { mode: child.mode },
            facing: { direction: "RIGHT" },
        },
    });
    const reference = ref(created.value);
    battle = registerWait(created.state, reference, child.wait);
    battle = lifePoints.register(battle, reference, child.lifePointLoss);

    return { state: add(battle, created.value), value: reference };
}

export function spawn(
    battle: BattleState,
    from: Origin,
    child: Summon,
    radius: number,
): Result<Ref<Unit & Route> | null> {
    const point = placement(battle, from.position, child.mode, radius);

    return point.value === null
        ? { state: point.state, value: null }
        : enter(point.state, from, child, point.value);
}

interface Pending {
    readonly from: Origin;
    readonly child: Summon;
    readonly position: WorldPosition;
}

function pending(state: Pending): Definition<Pending, null> {
    return {
        id: "summon/pending",
        group: null,
        initialize: () => state,
        onEnd(battle, self, reason) {
            const { from, child, position } = self.state;

            return reason === "EXPIRED" ? enter(battle, from, child, position).state : battle;
        },
    };
}

export function spawnAfter(
    battle: BattleState,
    from: Origin,
    child: Summon,
    radius: number,
    delayTicks: number,
): BattleState {
    if (delayTicks === 0) {
        return spawn(battle, from, child, radius).state;
    }

    const point = placement(battle, from.position, child.mode, radius);
    if (point.value === null) {
        return point.state;
    }

    return install(point.state, null, pending({ from, child, position: point.value }), {
        source: null,
        scopes: [],
        expiration: { type: "DEADLINE", tick: battle.tick + delayTicks },
        enabled: true,
        resistable: false,
        durable: true,
    }).state;
}

export function scatter(
    battle: BattleState,
    from: Origin,
    child: Summon,
    count: number,
    radius: number,
    maxDelayTicks: number,
): BattleState {
    for (let i = 0; i < count; i++) {
        const delay = rng.int(battle, maxDelayTicks + 1);
        battle = spawnAfter(delay.state, from, child, radius, delay.value);
    }

    return battle;
}
