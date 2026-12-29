import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type * as chess from "../chess/chess.js";
import type { Ref } from "../ref.js";
import { spend } from "../economy.js";
import type * as equipment from "../equipment/equipment.js";
import { notify } from "../hook.js";
import { activePlayer, editablePlayer, type MatchState } from "../match.js";
import type { PlayerState } from "../player.js";
import { upgraded } from "./hook.js";
import { canUpgrade } from "./query.js";
import { assertSlot, type Position, type Product, type Row, type Slot } from "./shop.js";

export function setSlot(
    match: MatchState,
    player: Ref<PlayerState>,
    position: Position<"operators">,
    slot: Slot<chess.Input>,
): MatchState;
export function setSlot(
    match: MatchState,
    player: Ref<PlayerState>,
    position: Position<"equipment">,
    slot: Slot<equipment.Input>,
): MatchState;
export function setSlot(
    match: MatchState,
    player: Ref<PlayerState>,
    position: Position,
    slot: null,
): MatchState;
export function setSlot(
    match: MatchState,
    player: Ref<PlayerState>,
    { row, index }: Position,
    slot: Slot<Product>,
): MatchState {
    const self = activePlayer(match, player);
    if (!self) {
        return match;
    }

    const { prices } = self.shop.definition;
    // replaceIn 对联合路径只接受两行都能写入的值，先确定行才能校验并写入商品。
    if (row === "operators") {
        assertSlot(prices, row, slot);

        return replaceIn(
            match,
            ["players", player.index, "shop", "page", "operators", index],
            slot,
        );
    }

    assertSlot(prices, row, slot);

    return replaceIn(match, ["players", player.index, "shop", "page", "equipment", index], slot);
}

export function setFrozen(
    match: MatchState,
    player: Ref<PlayerState>,
    positions: readonly Position[],
    frozen: boolean,
): MatchState {
    const self = editablePlayer(match, player);
    if (!self) {
        return match;
    }

    const { page } = self.shop;

    function freeze<P extends Product>(slots: readonly Slot<P>[], row: Row) {
        let result = slots;

        for (const position of positions) {
            if (position.row !== row) {
                continue;
            }

            const slot = slots[position.index];
            if (slot && slot.frozen !== frozen) {
                result = replaceIn(result, [position.index], { ...slot, frozen });
            }
        }

        return result;
    }

    const operators = freeze(page.operators, "operators");
    const equipment = freeze(page.equipment, "equipment");
    if (operators === page.operators && equipment === page.equipment) {
        return match;
    }

    return replaceIn(match, ["players", player.index, "shop", "page"], { operators, equipment });
}

export function grantFreeRefreshes(
    match: MatchState,
    player: Ref<PlayerState>,
    count: number,
): MatchState {
    assertNonnegativeSafeInteger(count, "free refresh count");
    const free = player.get(match)!.shop.freeRefreshes + count;

    return replaceIn(match, ["players", player.index, "shop", "freeRefreshes"], free);
}

export function discountUpgrade(
    match: MatchState,
    player: Ref<PlayerState>,
    amount: number,
): MatchState {
    assertNonnegativeSafeInteger(amount, "upgrade discount");
    const { upgradePrice } = player.get(match)!.shop;
    if (upgradePrice === null) {
        return match;
    }

    return replaceIn(
        match,
        ["players", player.index, "shop", "upgradePrice"],
        Math.max(0, upgradePrice - amount),
    );
}

export function upgrade(match: MatchState, player: Ref<PlayerState>): MatchState {
    if (!canUpgrade(match, player)) {
        return match;
    }

    const { shop } = player.get(match)!;
    const price = shop.upgradePrice!;
    const level = shop.level + 1;
    const next = shop.definition.levels[level - 1]!;
    const operators = shop.page.operators.slice();
    const equipment = shop.page.equipment.slice();

    while (operators.length < next.operatorSlots) {
        operators.push(null);
    }
    while (equipment.length < next.equipmentSlots) {
        equipment.push(null);
    }

    match = spend(match, player, price);
    match = replaceIn(match, ["players", player.index, "shop"], {
        ...shop,
        level,
        upgradePrice: next.upgradePrice,
        page: { operators, equipment },
    });

    return notify(match, upgraded, { player, previousLevel: shop.level, level, price });
}
