import { isRunning } from "arkbattle/content/enemies/act12d6/duck-lord/run.js";
import type { DuckLord } from "arkbattle/content/enemies/act12d6/duck-lord/unit.js";
import type { PresentationModule } from "../../presentations.js";

export const mode: NonNullable<PresentationModule["mode"]> = (_battle, unit) =>
    isRunning(unit as DuckLord) ? "Run" : "Default";
