import { createRef, type Ref } from "../common/ref.js";
import { replaceIn } from "../common/object.js";
import type { TilePosition } from "../geometry/coordinate.js";
import type { State as TileState } from "../battlefield/map/tile.js";
import * as tiles from "../battlefield/tile.js";
import type { Input as OverlayInput, Overlay } from "../battlefield/navigation/overlay.js";
import {
    setOverlay,
    removeOverlay as removeNavigationOverlay,
    type MotionMode,
} from "../battlefield/navigation/state.js";
import * as blocking from "./blocking/operations.js";
import type { State as BattleState, Result } from "./state.js";

export type { Input as OverlayInput, Overlay } from "../battlefield/navigation/overlay.js";

export function updateTile(
    battle: BattleState,
    position: TilePosition,
    state: TileState,
): BattleState {
    const battlefield = tiles.update(battle.battlefield, position, state);

    return battlefield === battle.battlefield
        ? battle
        : blocking.maintainAll({ ...battle, battlefield });
}

function getOverlay(this: object, battle: BattleState): Overlay | undefined {
    const reference = this as Ref<Overlay>;

    return battle.battlefield.navigation[reference.mode].overlays.find(
        ({ ref }) => ref === reference,
    );
}

export function createOverlay(
    battle: BattleState,
    mode: MotionMode,
    input: OverlayInput,
): Result<Ref<Overlay>> {
    const reference = createRef<Overlay>({ mode }, getOverlay);
    const navigation = setOverlay(battle.battlefield.navigation, {
        ...input,
        ref: reference,
    });

    return {
        state: replaceIn(battle, ["battlefield", "navigation"], navigation),
        value: reference,
    };
}

export function updateOverlay(
    battle: BattleState,
    reference: Ref<Overlay>,
    input: OverlayInput,
): BattleState {
    if (reference.get(battle) === undefined) {
        throw new RangeError("unknown navigation overlay");
    }

    const navigation = setOverlay(battle.battlefield.navigation, {
        ...input,
        ref: reference,
    });

    return replaceIn(battle, ["battlefield", "navigation"], navigation);
}

export function removeOverlay(battle: BattleState, reference: Ref<Overlay>): BattleState {
    const navigation = removeNavigationOverlay(battle.battlefield.navigation, reference);

    return replaceIn(battle, ["battlefield", "navigation"], navigation);
}
