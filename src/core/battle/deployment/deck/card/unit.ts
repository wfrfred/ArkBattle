import { create as createMap } from "../../../../battlefield/map/map.js";
import type { Definition as TerrainDefinition } from "../../../../battlefield/map/terrain.js";
import { create as createTile } from "../../../../battlefield/map/tile.js";
import { Tiles } from "../../../../battlefield/map/tiles.js";
import { create as createBattlefield } from "../../../../battlefield/state.js";
import type { Ref } from "../../../../common/ref.js";
import { Tile, type TilePosition } from "../../../../geometry/coordinate.js";
import { dispatch, Hooks } from "../../../../hook.js";
import { initialize } from "../../../../unit/initialize.js";
import { register } from "../../../../unit/operations.js";
import { ref } from "../../../../unit/query.js";
import type { Unit } from "../../../../unit/unit.js";
import { createBattleState, type State as BattleState } from "../../../state.js";
import { initialize as initializeDeployment } from "../../deployment.js";
import type { Card } from "./card.js";
import { unitInitHooks, type UnitInitHook } from "./hook.js";

export function registerUnit(
    battle: BattleState,
    unit: Unit,
    snapshot: readonly UnitInitHook[],
): BattleState {
    battle = register(battle, unit);
    const reference = ref(unit);

    return dispatch(battle, unit, undefined, {
        candidates: () => snapshot,
        find: (_current, id) => snapshot.find((entry) => entry.id === id),
        stop: (current) => reference.get(current)?.lifecycle !== "ACTIVE",
    }).state;
}

const terrain: TerrainDefinition = {
    id: Symbol("card.queryUnit"),
    create: (params) => ({ definition: terrain, params }),
};

function createDummyBattle(): BattleState {
    const tile = createTile({
        terrain: terrain.create({}),
        initial: {
            elevation: "LOWLAND",
            placement: "ALL",
            passability: "ALL",
            walkCost: 1,
            allowsBlocking: true,
            siteCondition: null,
            collision: null,
        },
    });
    const map = createMap(1, 1, Tiles.empty().add(tile), [], []);
    const deployment = initializeDeployment({
        costCeiling: 0,
        dp: { initial: 0, min: 0, max: 0, recoveryInterval: null },
        slot: { limit: 0 },
    });

    return createBattleState(createBattlefield(map), deployment);
}

/** Return only query data. References and objects from the temporary battle must not escape. */
export function queryUnit<R>(
    battle: BattleState,
    card: Ref<Card>,
    query: (dummy: BattleState, unit: Unit) => R,
): R | undefined {
    const self = card.get(battle);
    if (self === undefined) {
        return undefined;
    }

    const snapshot = self.hooks.get(unitInitHooks);
    const tile: TilePosition = [0, 0];
    const initialized = initialize(createDummyBattle(), {
        definition: self.unitDefinition,
        position: Tile.center(tile),
        initial: {
            facing: { direction: "RIGHT" },
            occupancy: { tile, direction: null },
        },
        hooks: Hooks.empty(),
    });
    const dummy = registerUnit(initialized.state, initialized.value, snapshot);
    const unit = ref(initialized.value).get(dummy);

    return unit?.lifecycle === "ACTIVE" ? query(dummy, unit) : undefined;
}
