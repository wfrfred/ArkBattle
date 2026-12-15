import type { ActionCapability } from "../../../../../../core/unit/capability/action/index.js";
import type { Sided } from "../../../../../../core/unit/capability/classification/index.js";
import type { Facing } from "../../../../../../core/unit/capability/facing/index.js";
import type { Occupancy } from "../../../../../../core/unit/capability/occupancy/index.js";
import type { Offense } from "../../../../../../core/unit/capability/offense/index.js";
import { actionAttributes } from "../../../../../common/capabilities.js";
import type { Owner } from "../../../../common/summon-owner.js";
import { healFreeHooks, type RallyPoint } from "../../rally-point.js";
import { baseToken } from "../../token.js";
import { blockedTaunt, protectionHooks } from "../../trait.js";
import { tokenId, type Parameters } from "../parameters.js";
import { instinctHooks } from "../talent.js";
import { createNormal, type WolfAttack } from "./attack.js";
import type { Pack } from "./pack.js";

export type Wolf = RallyPoint &
    Sided &
    Offense &
    Facing &
    Occupancy &
    ActionCapability<Wolf> & { readonly definition: ReturnType<typeof baseToken> };

export function createWolf(
    owner: Owner,
    parameters: Parameters["wolf"],
    pack: Pack,
    skill: WolfAttack,
): Wolf["definition"] {
    const { attributes } = parameters;
    const definition = baseToken(tokenId, owner, parameters);
    const attack = createNormal(pack, skill);

    return {
        ...definition,
        rallyPoint: true,
        deployable: { ...definition.deployable, retreat: pack.retreat },
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: attack.id,
            definitions: [attack],
        },
        hooks: healFreeHooks
            .merge(pack.hooks)
            .merge(blockedTaunt(parameters.taunt))
            .merge(protectionHooks(parameters.protection))
            .merge(instinctHooks(parameters.instincts)),
    };
}
