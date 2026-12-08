import { create as standard, firstDeploymentAdjustment } from "../../../common/card.js";
import type { Parameters } from "./parameters.js";

export function createCard({ attributes: { cost, redeployTime }, talent }: Parameters) {
    return firstDeploymentAdjustment(
        standard({ cost, redeployTime, placement: "RANGED" }),
        "jieyun/first-deployment",
        talent?.costAdjustment ?? 0,
    );
}
