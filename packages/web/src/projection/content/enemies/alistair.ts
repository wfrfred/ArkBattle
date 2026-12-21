import { advanced } from "arkbattle/content/enemies/act37side/alistair/advance.js";
import { ref } from "arkbattle/core/unit/index.js";
import type { PresentationModule } from "../../presentations.js";

export const giantBossHud = {
    offset: [0, 0],
    scaleX: 0.35,
    delaySeconds: 0,
} satisfies PresentationModule["giantBossHud"];

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    advanced(battle, ref(unit)) ? "S1" : "Default";
