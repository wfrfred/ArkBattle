export type EquipmentId = number & { readonly equipment: unique symbol };

export interface EquipmentDefinition {
    readonly id: string;
}

export interface Equipment {
    readonly id: EquipmentId;
    readonly definition: EquipmentDefinition;
}
