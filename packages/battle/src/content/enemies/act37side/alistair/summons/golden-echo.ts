import type { State as BattleState } from "../../../../../core/battle/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { at } from "../../../../../core/battlefield/occupancy.js";
import { topK } from "../../../../../core/common/collection/order.js";
import { Tile, type TilePosition } from "../../../../../core/geometry/coordinate.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import { Hooks } from "../../../../../core/hook.js";
import { secondsToTicks } from "../../../../../core/tick.js";
import type { Sided } from "../../../../../core/unit/capability/classification/index.js";
import type { Offense } from "../../../../../core/unit/capability/offense/index.js";
import { add, all, initialize, ref } from "../../../../../core/unit/index.js";
import { create, faceTarget } from "../../../../common/actions/attack.js";
import {
    actionAttributes,
    offense,
    targetable,
    vitality,
} from "../../../../common/capabilities.js";
import { hatred } from "../../../../common/targeting.js";
import { trackingOutput } from "../../../common/projectile.js";

const range = fromTiles(
    [
        [0, 2],
        [-1, 1],
        [0, 1],
        [1, 1],
        [-2, 0],
        [-1, 0],
        [0, 0],
        [1, 0],
        [2, 0],
        [-1, -1],
        [0, -1],
        [1, -1],
        [0, -2],
    ],
    "RIGHT",
);

const attack = create<Sided & Offense>({
    id: "normal-attack",
    normalAttack: true,
    hitType: "ARTS",
    applyWay: "RANGED",
    period: { type: "ATTACK_SPEED" },
    timing: {
        type: "SCALED",
        beginTicks: 0,
        durationTicks: 49,
        minScale: 0.1,
        maxScale: null,
        triggers: [{ type: "RELEASE", offsetTicks: 18 }],
    },
    select(battle, host) {
        const source = host.get(battle)!;
        const targets = all(battle)
            .filter(targeting.damage(source)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(targeting.inRange(source.position, range));

        return { state: battle, value: topK(targets, 1, hatred(battle)).map(ref) };
    },
    onStart: faceTarget,
    output: trackingOutput(
        { id: "projectile_trap_vtlntw", speedPerSecond: 10, lifetimeTicks: secondsToTicks(10) },
        "ARTS",
    ),
});

// Holder 4556 specifies phase 0, level 1 independently of the summoner.
const echo = {
    id: "trap_185_vtlntw",
    hooks: Hooks.empty(),
    side: { value: "ENEMY" },
    profession: { base: "TRAP", sub: null, extra: [] },
    layer: { type: "GROUND" },
    hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
    targetable: targetable("DEFAULT", "CREATION_ORDER", -1),
    vitality: vitality({ maxHp: 8000, defense: 150, resistance: 70, recoverySpeed: 0 }),
    offense: offense(425),
    occupancy: { slot: "OCCUPANT" },
    facing: { restrictions: [] },
    action: { engagementAttack: null, ...actionAttributes(100, 3.8), definitions: [attack] },
} as const;

export function summonEcho(battle: BattleState, tile: TilePosition) {
    if (at(battle.battlefield, tile)?.occupant) {
        return battle;
    }

    const created = initialize(battle, {
        definition: echo,
        position: Tile.center(tile),
        hooks: Hooks.empty(),
        initial: { occupancy: { tile, direction: null }, facing: { direction: "RIGHT" } },
    });

    return add(created.state, created.value);
}
