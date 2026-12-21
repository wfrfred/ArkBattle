import { grounded } from "arkbattle/content/enemies/act39side/auspicious-parrot/flight.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (battle, unit) =>
    grounded(battle, unit) ? "Stun" : "Fly";
