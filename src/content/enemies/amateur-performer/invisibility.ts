import { composeEffect } from "../../../core/effect/index.js";
import { hasImmunity } from "../../../core/effects/abnormal/index.js";
import {
    allyUntargetable,
    allyUntargetableImmunity,
    invisible,
    invisibleImmunity,
    type ImmunityDefinition,
    type InvisibleDefinition,
} from "../../../core/effects/visibility.js";
import { createInvisibility } from "../common/invisibility.js";

const cloak: InvisibleDefinition = {
    id: "amateur-performer/invisibility",
    group: null,
    initialize: () => ({}),
};

const linkedImmunity: ImmunityDefinition = {
    ...allyUntargetableImmunity,
    canEnable: (battle, self) => hasImmunity(battle, self.ref.host, invisibleImmunity),
};

export const invisibility = createInvisibility(
    0,
    composeEffect(cloak, [invisible, allyUntargetable, linkedImmunity]),
).hooks;
