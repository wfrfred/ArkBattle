import { create as standard, firstDeploymentAdjustment } from "../../../common/card.js";
import type { Parameters } from "./parameters.js";

export function createCard({ attributes: { cost, redeployTime }, talent }: Parameters) {
    return firstDeploymentAdjustment(
        standard({ cost, redeployTime, placement: "MELEE" }),
        "fang-the-fire-sharpened/first-deployment",
        talent?.first ?? 0,
    );
}
