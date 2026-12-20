import * as targeting from "../../../../core/battle/targeting/index.js";
import { duration, install, reconcile } from "../../../../core/effect/index.js";
import { invisible, type InvisibleDefinition } from "../../../../core/effects/visibility.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import {
    blockable,
    type Blockable,
    type Hook,
} from "../../../../core/unit/capability/blocking/index.js";
import { side, type Sided } from "../../../../core/unit/capability/classification/index.js";
import {
    allowsRestrictions,
    hasTargetable,
    type Targetable,
} from "../../../../core/unit/capability/targetable/capability.js";
import { living } from "../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    ref,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { create, reportStart } from "../../../common/actions/timed.js";
import { contactAura } from "../../../common/aura.js";
import { circle } from "../../common/aura.js";
import type { Parameters } from "./parameters.js";

const cloak: InvisibleDefinition = {
    ...invisible,
    canEnable(battle, self) {
        const unit = self.ref.host.get(battle);

        return (
            unit !== undefined &&
            (!blockable.hasBlockable(unit) || unit.blockable.relation === null)
        );
    },
    onInstall(battle, self) {
        const hook: Hook<Unit & Blockable> = {
            id: `@effect/${self.id}/block`,
            priority: 0,
            invoke: (state, { host }) => ({ state: reconcile(state, host), value: undefined }),
        };

        const unit = self.ref.host.get(battle);
        if (unit === undefined || !blockable.hasBlockable(unit)) {
            return battle;
        }

        return update(
            battle,
            ref(unit),
            compose(setHook(blockable.acquired, hook), setHook(blockable.released, hook)),
        );
    },
    onEnd(battle, self) {
        const id = `@effect/${self.id}/block`;
        const unit = self.ref.host.get(battle);
        if (unit === undefined || !blockable.hasBlockable(unit)) {
            return battle;
        }

        return update(
            battle,
            ref(unit),
            compose(removeHook(blockable.acquired, id), removeHook(blockable.released, id)),
        );
    },
};

const aura = contactAura(
    "waregeist-lantern/invisible-shield",
    cloak,
    circle(1),
    (battle, source, target): target is Unit & Targetable =>
        ref(source) !== ref(target) &&
        side(source.side.value)(target) &&
        living(target) &&
        hasTargetable(target) &&
        targeting.inLayers(["GROUND", "AIR"])(target) &&
        targeting.inCategories(["DEFAULT"])(target) &&
        allowsRestrictions(battle, source)(target),
);

export function createShield({ cooldownTicks, durationTicks }: Parameters) {
    return create<object, object, Sided, "SHIELD">({
        id: "InvisibleShield",
        normalAttack: false,
        applyWay: "NONE",
        period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
        initialize: (state) => ({ state, value: {} }),
        scalePeriod: null,
        prepare: (state) => ({
            state,
            value: {
                round: {},
                timing: {
                    type: "FIXED",
                    durationTicks: 42,
                    triggers: [{ type: "SHIELD", offsetTicks: 21 }],
                },
            },
        }),
        onStart: reportStart,
        onTrigger: (battle, host) =>
            install(battle, host, aura, {
                source: host,
                scopes: [],
                expiration: duration(durationTicks),
                enabled: true,
                resistable: false,
                durable: true,
            }).state,
        onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
    });
}
