import type { State as BattleState } from "../../../../core/battle/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { Tile, type TilePosition } from "../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../core/hook.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { Blockable } from "../../../../core/unit/capability/blocking/index.js";
import type { Presence } from "../../../../core/unit/capability/presence/index.js";
import type { Route } from "../../../../core/unit/capability/route/index.js";
import type { Shiftable } from "../../../../core/unit/capability/shifting/index.js";
import { add, initialize, ref, type Unit } from "../../../../core/unit/index.js";
import { innateImmunities } from "../../common/hook.js";
import { standardLocomotion, standardShiftable } from "../../common/movement.js";
import { baseUnit, type Enemy } from "../../common/unit.js";
import { bundling } from "./bundling.js";
import { existence } from "./existence.js";
import type { Parameters } from "./parameters.js";

type BindingCocoon = Enemy & Blockable & Shiftable & Route & Presence;

export type Definition = BindingCocoon["definition"];

export function create(parameters: Parameters): Definition {
    return {
        ...baseUnit(parameters),
        hooks: innateImmunities(parameters.immunities).merge(existence(parameters)).merge(bundling),
        layer: { type: "GROUND" },
        locomotion: { ...standardLocomotion(0), speed: { default: 0, min: 0, max: 0 } },
        shiftable: standardShiftable(parameters.massLevel),
        route: { alwaysCheckCurrentPoint: false },
        presence: {},
        blockable: { volume: 1, restrictions: [] },
    };
}

const mark: effects.Definition<object, Unit> = {
    id: "binding-cocoon/enhanced",
    group: null,
    initialize: () => ({}),
};

export function isEnhanced(battle: BattleState, host: Ref<Unit>): boolean {
    return effects
        .forHost(battle, host)
        .some((effect) => effect.definition === mark && effect.lifecycle === "ACTIVE");
}

export function spawn(
    battle: BattleState,
    definition: Definition,
    position: TilePosition,
    source: Ref<Unit>,
    enhanced: boolean,
): BattleState {
    const created = initialize(battle, {
        definition,
        hooks: Hooks.empty(),
        position: Tile.center(position),
        initial: {
            route: {
                plan: {
                    startPosition: position,
                    checkpoints: [
                        { type: "WAIT", anchor: "ENTER", tick: secondsToTicks(9999), timer: null },
                    ],
                    destination: null,
                },
                offset: [0, 0],
            },
            locomotion: { mode: "WALK" },
            facing: { direction: "RIGHT" },
        },
    });

    battle = add(created.state, created.value);
    const host = ref(created.value);
    if (!enhanced || !host.get(battle)) {
        return battle;
    }

    return effects.install(battle, host, mark, {
        source,
        scopes: [],
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    }).state;
}
