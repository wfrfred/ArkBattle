import * as targeting from "../../../../core/battle/targeting/index.js";
import { Vec2 } from "../../../../core/common/vector.js";
import { composeEffect, type Definition } from "../../../../core/effect/index.js";
import {
    blockFree,
    blockSkillActivation,
    forceDisarm,
} from "../../../../core/effects/abnormal/index.js";
import { World } from "../../../../core/geometry/coordinate.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { all, remove, type Unit } from "../../../../core/unit/index.js";
import { contactAura } from "../../../common/aura.js";
import { auraOnEntry } from "../../common/aura.js";
import { isOperator } from "../arena.js";

const binding: Definition<object, Unit> = {
    id: "binding-cocoon/binding",
    group: null,
    initialize: () => ({}),
    onEnd(battle, self) {
        if (self.source && self.ref.host.get(battle)?.lifecycle === "ENDING") {
            return remove(battle, self.source, { reason: "DEATH", killer: null });
        }

        return battle;
    },
};

export const bundling = auraOnEntry(
    contactAura(
        "binding-cocoon/aura",
        composeEffect(binding, [blockFree, forceDisarm, blockSkillActivation]),
        (battle, source: Unit & Sided) => {
            const tile = World.toTile(source.position);

            return all(battle).filter((unit) => Vec2.equal(World.toTile(unit.position), tile));
        },
        (battle, source, target): target is Unit =>
            isOperator(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            targeting.damage(source)(battle)(target),
    ),
);
