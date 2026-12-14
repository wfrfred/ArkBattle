import { calculateOffset } from "../../../../core/battle/blocking/index.js";
import { get } from "../../../../core/battlefield/map/map.js";
import { at } from "../../../../core/battlefield/occupancy.js";
import { Vec2 } from "../../../../core/common/vector.js";
import { install, type Definition } from "../../../../core/effect/index.js";
import { Tile, World } from "../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../core/hook.js";
import { blocker, sides } from "../../../../core/unit/capability/blocking/index.js";
import { add, entered, initialize, ref, removing, type Unit } from "../../../../core/unit/index.js";
import { targetable, vitality } from "../../../common/capabilities.js";

export const shellPassive: Definition<object, Unit> = {
    id: "trap_156_dsshell_passive",
    group: null,
    initialize: () => ({}),
};

// Holder 4523 fixes the token at phase 0, level 1.
const shell = {
    id: "trap_156_dsshell",
    side: { value: "ALLY" },
    profession: { base: "TRAP", sub: null, extra: [] },
    layer: { type: "GROUND" },
    hitbox: { shape: { type: "CIRCLE", offset: [0, 0], radius: 0.25 } },
    targetable: targetable("DEFAULT", "CREATION_ORDER", 0),
    vitality: vitality({ maxHp: 3000, defense: 320, resistance: 0, recoverySpeed: 0 }),
    occupancy: { slot: "SUPPORT" },
    blocker: {
        capacity: 20,
        rule: blocker.ground,
        calculateOffset,
        restrictions: [{ id: "blocking/sides", group: null, value: sides("ENEMY") }],
    },
    hooks: Hooks.empty().set(entered, {
        id: shellPassive.id,
        priority: 0,
        invoke(battle, self) {
            const host = ref(self);
            const { state } = install(battle, host, shellPassive, {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: true,
                resistable: false,
            });

            return { state, value: undefined };
        },
    }),
} as const;

export const leaveShell = Hooks.empty().set(removing, {
    id: "nucleus-depositor/leave-shell",
    priority: 0,
    invoke(battle, departure) {
        if (departure.reason !== "DEATH") {
            return { state: battle, value: undefined };
        }

        const tile = World.toTile(departure.unit.position);
        const { map } = battle.battlefield;
        const state = get(map, tile)?.state;
        if (
            state?.elevation !== "LOWLAND" ||
            state.walkCost !== 1 ||
            state.passability === "NONE" ||
            at(battle.battlefield, tile)?.support ||
            map.markers.some((marker) => Vec2.equal(marker.position, tile))
        ) {
            return { state: battle, value: undefined };
        }

        const created = initialize(battle, {
            definition: shell,
            position: Tile.center(tile),
            initial: { occupancy: { tile, direction: null } },
            hooks: Hooks.empty(),
        });

        return { state: add(created.state, created.value), value: undefined };
    },
});
