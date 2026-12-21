import { phase } from "arkbattle/content/enemies/act18d3/quintus/growth.js";
import { ref } from "arkbattle/core/unit/index.js";
import type { PresentationModule } from "../../presentations.js";

export const giantBossHud = {
    offset: [0, 1.02],
    scaleX: 0.765,
    delaySeconds: 0.5,
} satisfies PresentationModule["giantBossHud"];

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    phase(battle, ref(unit));
