import { key, type Hook } from "../hook.js";
import type { EquipmentMergedContext } from "./equipment.js";

export const equipmentMerged = key<Hook<EquipmentMergedContext>>("equipment.merged");
