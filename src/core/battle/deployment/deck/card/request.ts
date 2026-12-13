import type { Ref } from "../../../../common/ref.js";
import {
    assertNonnegativeNumber,
    assertNonnegativeSafeInteger,
} from "../../../../common/assert.js";
import type { Direction } from "../../../../geometry/direction.js";
import type { TilePosition } from "../../../../geometry/coordinate.js";
import type { Card } from "./card.js";

export interface Quote {
    readonly dp: number | null;
    readonly stock: number;
    readonly slots: number;
}

export interface DeployRequest {
    readonly card: Ref<Card>;
    readonly tilePosition: TilePosition;
    readonly direction: Direction | null;
    readonly quote: Quote | null;
}

export function validateRequest({ quote }: DeployRequest): void {
    if (quote !== null) {
        if (quote.dp !== null) {
            assertNonnegativeNumber(quote.dp, "deployment payment");
        }

        assertNonnegativeSafeInteger(quote.stock, "deployment stock consumption");
        assertNonnegativeSafeInteger(quote.slots, "deployment slot consumption");
    }
}
