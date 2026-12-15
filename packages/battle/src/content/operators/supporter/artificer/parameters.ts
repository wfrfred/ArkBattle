import {
    assertNonnegativeSafeInteger,
    assertPositiveSafeInteger,
} from "../../../../core/common/assert.js";
import { denseArray, record, type JsonObject } from "../../../../data/json.js";
import { selectPhase, type Configuration } from "../../common/parameters/configuration.js";

export function resolveDeviceLimits(token: JsonObject, elite: Configuration["elite"]) {
    const phase = selectPhase(token, elite);
    const frame = record(denseArray(phase.attributesKeyFrames, "device frames")[0], "device frame");
    const { maxDeployCount, maxDeckStackCnt } = record(frame.data, "device attributes");
    assertPositiveSafeInteger(maxDeployCount, "device active limit");
    assertNonnegativeSafeInteger(maxDeckStackCnt, "device stock limit");

    return { activeLimit: maxDeployCount, stockLimit: maxDeckStackCnt };
}
