import type { State as BattleState, Result } from "../../../battle/state.js";
import { assert } from "../../../common/assert.js";
import { Tile, type TilePosition } from "../../../geometry/coordinate.js";
import { createChange, type Change } from "../../change.js";
import type { Definition as UnitDefinition, Unit } from "../../unit.js";

export interface Definition {
    readonly tiles: readonly TilePosition[];
}

export interface State {
    readonly tiles: readonly TilePosition[];
}

export interface Range {
    readonly definition: { readonly range: Definition };
    readonly range: State;
}

export function hasRangeDefinition<D extends UnitDefinition>(
    definition: D,
): definition is D & Range["definition"] {
    return "range" in definition;
}

export function hasRange<U extends Unit>(unit: U): unit is U & Range {
    return "range" in unit && hasRangeDefinition(unit.definition);
}

export function initialize<U extends Unit & Pick<Range, "definition">>(
    battle: BattleState,
    unit: U,
): Result<U & Range> {
    const { tiles } = unit.definition.range;
    validateTiles(tiles);

    return { state: battle, value: { ...unit, range: { tiles } } };
}

export function setTiles(tiles: readonly TilePosition[]): Change<Unit & Range> {
    validateTiles(tiles);

    return createChange<Unit & Range>((unit) =>
        unit.range.tiles === tiles ? unit : { ...unit, range: { tiles } },
    );
}

function validateTiles(tiles: readonly TilePosition[]): void {
    assert(Array.isArray(tiles), "attack range tiles must be an array", TypeError);

    for (const tile of tiles) {
        assert(Tile.is(tile), "attack range tile must be an integer coordinate pair", TypeError);
    }
}
