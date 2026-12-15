import { assertNonnegativeSafeInteger } from "../../../../core/common/assert.js";
import { denseArray, record, type JsonObject } from "../../../../data/json.js";

export interface TrustFrame {
    readonly battlePhase: number;
    readonly favorPoint: number;
}

export function selectTrust(favor: JsonObject, percentage: number): TrustFrame {
    assertNonnegativeSafeInteger(percentage, "operator trust percentage");

    if (percentage > 200) {
        throw new RangeError("operator trust percentage exceeds its supported range");
    }

    for (const value of denseArray(favor.favorFrames, "favor frames")) {
        const frame = record(value, "favor frame");
        const { percent, battlePhase, favorPoint } = record(frame.data, "favor frame data");
        if (percent === percentage) {
            assertNonnegativeSafeInteger(battlePhase, "favor battle phase");
            assertNonnegativeSafeInteger(favorPoint, "favor point");

            return { battlePhase, favorPoint };
        }
    }

    throw new RangeError(`unknown trust percentage ${percentage}`);
}
