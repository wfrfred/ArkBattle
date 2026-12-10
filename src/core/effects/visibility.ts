import { update as updateUnit } from "../unit/operations.js";

import type { Definition } from "../effect/index.js";
import type { Unit } from "../unit/index.js";
import { blocker } from "../unit/capability/blocking/index.js";
import { areHostile, hasSide } from "../unit/capability/classification/index.js";
import { hasLayer, resolveType } from "../unit/capability/layer/index.js";
import * as targetable from "../unit/capability/targetable/capability.js";
import { anti, immunity } from "./abnormal/rules.js";

function restriction(
    id: string,
    value: targetable.Restriction,
): Definition<object, Unit & targetable.Targetable> {
    return {
        id,
        group: null,
        initialize: () => ({}),
        onEnable(state, self) {
            return updateUnit(
                state,
                self.ref.host,
                targetable.setRestriction({
                    id: `@effect/${self.id}/targeting`,
                    group: null,
                    value,
                }),
            );
        },
        onDisable(state, self) {
            return updateUnit(
                state,
                self.ref.host,
                targetable.removeRestriction(`@effect/${self.id}/targeting`),
            );
        },
    };
}

const allowsSameSide: targetable.Restriction["allows"] = (_battle, { source, target: owner }) =>
    !hasSide(source) || !hasSide(owner) || source.side.value === owner.side.value;

export const invisibleRestriction: targetable.Restriction = {
    allows: allowsSameSide,
};

export const camouflageRestriction: targetable.Restriction = {
    allows(_battle, { source, target: owner }) {
        return !hasSide(source) || !hasSide(owner) || !areHostile(source, owner);
    },
};

export const untargetableRestriction: targetable.Restriction = {
    allows: allowsSameSide,
};

export const allyUntargetableRestriction: targetable.Restriction = {
    allows(_battle, { source, target: owner }) {
        return !hasSide(source) || !hasSide(owner) || source.side.value !== owner.side.value;
    },
};

export const motionTargetFreeRestriction: targetable.Restriction = {
    allows(battle, context) {
        const { source, target } = context;
        if (allowsSameSide(battle, context)) {
            return true;
        }
        if (!hasLayer(source)) {
            return false;
        }

        return blocker.hasBlocker(target)
            ? target.blocker.rule.layers.includes(resolveType(source))
            : hasLayer(target) && resolveType(target) === resolveType(source);
    },
};

export const invisible = restriction("visibility/invisible", invisibleRestriction);

export const camouflage = restriction("visibility/camouflage", camouflageRestriction);

export const invisibleImmunity = immunity("immunity/invisible", [invisible.id, camouflage.id]);

export const invisibleAnti = anti("anti/invisible", [invisible.id]);

export const untargetable = restriction("visibility/untargetable", untargetableRestriction);

export const allyUntargetable = restriction(
    "visibility/ally-untargetable",
    allyUntargetableRestriction,
);
