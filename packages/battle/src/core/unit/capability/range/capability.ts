import type { State as BattleState, Result } from "../../../battle/state.js";
import { assert } from "../../../common/assert.js";
import type { Contribution } from "../../../common/contribution.js";
import type { Modifier } from "../../../common/modifier.js";
import { Tile, type TilePosition } from "../../../geometry/coordinate.js";
import * as attribute from "../../attribute.js";
import { createChange, type Change } from "../../change.js";
import type { Definition as UnitDefinition, Unit } from "../../unit.js";

export interface Definition {
    readonly tiles: readonly TilePosition[];
}

export interface State {
    readonly tiles: readonly TilePosition[];
    readonly forwardExtend: attribute.State;
}

export const forwardExtendDefinition: attribute.Definition = { default: 0, min: null, max: null };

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

    return {
        state: battle,
        value: {
            ...unit,
            range: { tiles, forwardExtend: attribute.initialize(forwardExtendDefinition) },
        },
    };
}

export function setTiles(tiles: readonly TilePosition[]): Change<Unit & Range> {
    validateTiles(tiles);

    return createChange<Unit & Range>((unit) =>
        unit.range.tiles === tiles ? unit : { ...unit, range: { ...unit.range, tiles } },
    );
}

export function setForwardExtendContribution(
    entry: Contribution<readonly Modifier[]>,
): Change<Unit & Range> {
    return updateForwardExtend((state) => attribute.setContribution(state, entry));
}

export function removeForwardExtendContribution(id: string): Change<Unit & Range> {
    return updateForwardExtend((state) => attribute.removeContribution(state, id));
}

export function setForwardExtendRange(range: attribute.Range): Change<Unit & Range> {
    return updateForwardExtend((state) =>
        attribute.setRange(forwardExtendDefinition, state, range),
    );
}

export function clearForwardExtendRange(): Change<Unit & Range> {
    return updateForwardExtend((state) => attribute.clearRange(forwardExtendDefinition, state));
}

function updateForwardExtend(
    update: (state: attribute.State) => attribute.State,
): Change<Unit & Range> {
    return createChange<Unit & Range>((unit) => {
        const forwardExtend = update(unit.range.forwardExtend);

        return forwardExtend === unit.range.forwardExtend
            ? unit
            : { ...unit, range: { ...unit.range, forwardExtend } };
    });
}

function validateTiles(tiles: readonly TilePosition[]): void {
    assert(Array.isArray(tiles), "attack range tiles must be an array", TypeError);

    for (const tile of tiles) {
        assert(Tile.is(tile), "attack range tile must be an integer coordinate pair", TypeError);
    }
}
