import type { ActionCapability } from "../../../../../../core/unit/capability/action/index.js";
import type { Sided } from "../../../../../../core/unit/capability/classification/index.js";
import type { Facing } from "../../../../../../core/unit/capability/facing/index.js";
import type { Offense } from "../../../../../../core/unit/capability/offense/index.js";
import { actionAttributes } from "../../../../../common/capabilities.js";
import type { Owner } from "../../../../common/summon-owner.js";
import { createRallyPoint, healFreeHooks, type RallyPoint } from "../../rally-point.js";
import { baseToken } from "../../token.js";
import { blockedTaunt } from "../../trait.js";
import { tokenId, type CarParameters } from "../parameters.js";
import { createNormal } from "./attack.js";
import { clearDefense } from "./defense.js";
import { scheduleWrecks } from "./wreck.js";

export type Car = RallyPoint &
    Sided &
    Offense &
    Facing &
    ActionCapability<Car> & { readonly definition: ReturnType<typeof baseToken> };

export function createCarUnit(owner: Owner, parameters: CarParameters): Car["definition"] {
    const { attributes } = parameters;
    const attack = createNormal();
    const spawn = scheduleWrecks(owner, parameters);
    const rally = createRallyPoint(parameters.refreshTicks, parameters.liveBlock, (battle, host) =>
        spawn(clearDefense(battle, host), host),
    );

    const definition = baseToken(tokenId, owner, parameters);

    return {
        ...definition,
        rallyPoint: true,
        deployable: {
            ...definition.deployable,
            retreat: rally.retreat,
        },
        action: {
            ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
            engagementAttack: attack.id,
            definitions: [attack],
        },
        hooks: healFreeHooks.merge(rally.hooks).merge(blockedTaunt(parameters.taunt)),
    };
}
