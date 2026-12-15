import { composeEffect, reconcile } from "../../core/effect/index.js";
import {
    invisible,
    invisibleImmunity,
    type ImmunityDefinition,
    type InvisibleDefinition,
} from "../../core/effects/visibility.js";
import { blockable, type Blockable, type Hook } from "../../core/unit/capability/blocking/index.js";
import { side } from "../../core/unit/capability/classification/index.js";
import { compose, ref, removeHook, setHook, update, type Unit } from "../../core/unit/index.js";

const enemySide = side("ENEMY");

const blockedImmunity: ImmunityDefinition = {
    ...invisibleImmunity,
    canEnable(battle, self) {
        const unit = self.ref.host.get(battle);

        return (
            unit !== undefined &&
            enemySide(unit) &&
            blockable.hasBlockable(unit) &&
            unit.blockable.relation !== null
        );
    },
};

const contact: InvisibleDefinition = {
    id: "terrain/grassland",
    group: null,
    initialize: () => ({}),
    onEnable(battle, self) {
        const unit = self.ref.host.get(battle)!;
        if (!enemySide(unit) || !blockable.hasBlockable(unit)) {
            return battle;
        }

        const hook: Hook<Unit & Blockable> = {
            id: `@effect/${self.id}/block`,
            priority: 0,
            invoke: (state, { host }) => ({ state: reconcile(state, host), value: undefined }),
        };

        return update(
            battle,
            ref(unit),
            compose(setHook(blockable.acquired, hook), setHook(blockable.released, hook)),
        );
    },
    onDisable(battle, self) {
        const unit = self.ref.host.get(battle);
        if (unit === undefined || !enemySide(unit) || !blockable.hasBlockable(unit)) {
            return battle;
        }

        const id = `@effect/${self.id}/block`;

        return update(
            battle,
            ref(unit),
            compose(removeHook(blockable.acquired, id), removeHook(blockable.released, id)),
        );
    },
};

export const grasslandContact = composeEffect(contact, [blockedImmunity, invisible]);
