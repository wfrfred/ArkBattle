import { inSpeedMode } from "arkbattle/content/enemies/act46side/frost-featherbeast/speed.js";
import type { FrostFeatherbeast } from "arkbattle/content/enemies/act46side/frost-featherbeast/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    inSpeedMode(unit as FrostFeatherbeast) ? "Speed" : "Default";
