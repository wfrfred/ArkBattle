import type { Unit } from "../../core/unit/index.js";
import type {
    Sided,
    ProfessionCapability,
    Tags,
} from "../../core/unit/capability/classification/index.js";

export type Device = Unit & Sided & ProfessionCapability<"TRAP"> & Tags;
