import { create } from "../../../common/card.js";
import type { Parameters } from "./parameters.js";

export function createCard({ attributes: { cost, redeployTime } }: Parameters) {
    return create({ cost, redeployTime, placement: "RANGED" });
}
