import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import * as action from "../../../../core/unit/capability/action/index.js";
import { hasSide } from "../../../../core/unit/capability/classification/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { ref, remove, update, type Unit } from "../../../../core/unit/index.js";
import { connect } from "../../mechanics/laser-link.js";
import { phase } from "./action.js";

interface State {
    readonly bound: boolean;
}

type Mount = effects.Effect<State, Unit> & { readonly source: Ref<Unit> };

export const mount: effects.Definition<State, Unit> = {
    id: "impact-machine/armor",
    group: null,
    initialize: () => ({ bound: false }),
    onTick(battle, self) {
        const boss = self.ref.host.get(battle);
        const plate = self.source?.get(battle);
        if (
            boss?.lifecycle !== "ACTIVE" ||
            plate?.lifecycle !== "ACTIVE" ||
            phase(plate) !== "STOPPED" ||
            !isPresent(boss) ||
            !isPresent(plate)
        ) {
            return battle;
        }

        const touches = targeting.inRange(boss.position, [
            { type: "BOX", offset: [0, 1], halfExtents: [1.475, 1.475] },
        ]);

        return touches(plate) ? clearArmor(battle, self.ref.host) : battle;
    },
};

function isMount(effect: effects.Effect): effect is Mount {
    return effect.definition === mount && effect.source !== null && effect.lifecycle === "ACTIVE";
}

export function plates(battle: BattleState, owner: Ref<Unit>) {
    return effects.forHost(battle, owner).filter(isMount);
}

export function clearArmor(battle: BattleState, owner: Ref<Unit>): BattleState {
    for (const { source } of plates(battle, owner)) {
        if (source.get(battle)?.lifecycle === "ACTIVE") {
            battle = remove(battle, source, { reason: "DEATH", killer: null });
        }
    }

    return battle;
}

const penalty: effects.Definition<object, Unit & action.ActionCapability> = {
    id: "impact-machine/attack-speed",
    group: { id: "impact-machine/attack-speed", type: "DEFAULT", priority: 0 },
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            action.setSpeedContribution({
                id: `@effect/${self.id}/speed`,
                group: null,
                value: [modifier({ addition: -100 })],
            }),
        ),
    onDisable: (battle, self) =>
        update(battle, self.ref.host, action.removeSpeedContribution(`@effect/${self.id}/speed`)),
};

export function bind(battle: BattleState, host: Ref<Unit>): BattleState {
    const owner = host.get(battle);
    if (owner?.lifecycle !== "ACTIVE" || !hasSide(owner)) {
        return battle;
    }

    const self = effects
        .all(battle)
        .filter(isMount)
        .find((entry) => entry.source === host);
    if (!self || self.state.bound) {
        return battle;
    }

    const partner = plates(battle, self.ref.host).find((entry) => {
        const other = entry.source.get(battle);
        if (
            entry.source === host ||
            entry.state.bound ||
            other?.lifecycle !== "ACTIVE" ||
            !isPresent(other)
        ) {
            return false;
        }

        const state = phase(other);

        return state === "MOVING" || state === "FALLING" || state === "STOPPED";
    });
    if (!partner) {
        return battle;
    }

    let paired = battle;

    for (const entry of [self, partner]) {
        paired = effects.setState(paired, ref(entry), { bound: true });
    }

    const link = connect(
        paired,
        owner,
        partner.source,
        {
            id: "impact-machine/bound",
            projectileId: "projectile_enemy_acfnca",
            width: 2.9,
            updateTicks: 1,
        },
        penalty,
        (battle, source, target): target is Unit & action.ActionCapability =>
            action.hasAction(target) &&
            targeting.damage(source, (rule) => rule === camouflageRestriction)(battle)(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target),
    );

    return link.value === null ? battle : link.state;
}
