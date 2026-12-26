export type EquipmentId = number & { readonly equipment: unique symbol };

export interface EquipmentDefinition {
    readonly id: string;
    readonly upgrade: EquipmentDefinition | null;
}

export interface Equipment {
    readonly id: EquipmentId;
    readonly definition: EquipmentDefinition;
}
