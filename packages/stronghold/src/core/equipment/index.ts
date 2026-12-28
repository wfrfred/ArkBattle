export type {
    EquipmentDefinitionId,
    EquipmentSource,
    EquipmentId,
    EquipmentDefinition,
    EquipmentForm,
    Input,
    Equipment,
    EquipmentContext,
    EquipContext,
    EquipmentReplacement,
    Recipe,
    EquipmentMergedContext,
} from "./equipment.js";

export { acquireEquipment, upgradeEquipment } from "./acquire.js";

export { equip, confirmReplacement, destroyEquipment, consumeEquipment } from "./equip.js";

export { equipmentProgress, setEquipmentProgress } from "./inventory.js";
