import { chargeCount } from "arkbattle/content/enemies/act11d0/mudrock/action.js";
import { ref } from "arkbattle/core/unit/index.js";
import type { PresentationModule } from "../../presentations.js";

const tiers = ["Default", "Tier 1", "Tier 2", "Tier 3", "Tier 3", "Tier 4", "Tier 5"];

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    tiers[chargeCount(battle, ref(unit))]!;
