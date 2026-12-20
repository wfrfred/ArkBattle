import type { State as BattleState } from "../../../../core/battle/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { blockFree, levitateImmunity, selfBind } from "../../../../core/effects/abnormal/index.js";
import { hasEffectiveEffect } from "../../../../core/effects/abnormal/rules.js";
import { unbalanceImmunity } from "../../../../core/effects/protection/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import * as actions from "../../../../core/unit/capability/action/index.js";
import * as layer from "../../../../core/unit/capability/layer/index.js";
import { setMode } from "../../../../core/unit/capability/locomotion/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import { compose, ref, update, type Unit } from "../../../../core/unit/index.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import type { Host as Attacker } from "../../common/attack.js";
import { trackingOutput } from "../../common/projectile.js";
import { selectRangedTarget } from "../../common/targeting.js";
import { installPhase, rebirth, type Host } from "../../mechanics/rebirth.js";
import { isInRefractionGroup } from "../../mechanics/refraction.js";
import type { Parameters } from "./parameters.js";

const id = "gravekeeper-gargoyle/stone";
const stationary = [blockFree, selfBind, unbalanceImmunity, levitateImmunity] as const;

const flight: effects.Definition<object, Host> = {
    id: "gravekeeper-gargoyle/flight",
    group: null,
    initialize: () => ({}),
    onEnable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            compose(
                layer.setContribution({
                    id: self.definition.id,
                    group: { id: "layer", priority: 0 },
                    value: "AIR",
                }),
                setMode("FLY"),
                actions.removeRestriction(id),
            ),
        ),
};

export function isFlying(battle: BattleState, self: Unit) {
    return hasEffectiveEffect(battle, ref(self), flight);
}

export function isStone(battle: BattleState, self: Unit) {
    const host = ref(self);

    return hasEffectiveEffect(battle, host, { id }) || hasEffectiveEffect(battle, host, takeoff);
}

const takeoff: effects.Definition<object, Host> = {
    id: "gravekeeper-gargoyle/takeoff",
    group: null,
    initialize: () => ({}),
    onEnd(battle, self, reason) {
        const host = self.ref.host;
        if (reason !== "EXPIRED" || host.get(battle)?.lifecycle !== "ACTIVE") {
            return battle;
        }

        return effects.install(
            battle,
            host,
            effects.composeEffect(flight, [unbalanceImmunity, levitateImmunity]),
            {
                source: host,
                scopes: [],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: true,
                resistable: false,
            },
        ).state;
    },
};

export function stone({ stoneTicks, defenseBonus, resistanceBonus }: Parameters) {
    const statue: effects.Definition<object, Host> = {
        id,
        group: null,
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    actions.setRestriction({ id, group: null, value: { allows: () => false } }),
                    vitality.setContribution("defense", {
                        id,
                        group: null,
                        value: [modifier({ addition: defenseBonus })],
                    }),
                    vitality.setContribution("resistance", {
                        id,
                        group: null,
                        value: [modifier({ addition: resistanceBonus })],
                    }),
                ),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                compose(
                    vitality.removeContribution("defense", id),
                    vitality.removeContribution("resistance", id),
                ),
            ),
        onEnd: (battle, self, reason) =>
            reason === "EXPIRED" && self.ref.host.get(battle)?.lifecycle === "ACTIVE"
                ? installPhase(
                      battle,
                      self.ref.host,
                      effects.composeEffect(takeoff, stationary),
                      20,
                  ).state
                : battle,
    };

    return rebirth({
        ticks: 0,
        ratio: 0.2,
        rechargeRatio: 0,
        retain: isInRefractionGroup,
        onReturn: (battle, host) =>
            installPhase(battle, host, effects.composeEffect(statue, stationary), stoneTicks).state,
    });
}

export function flyingAttack(radius: number) {
    return createAttack<Attacker>({
        id: "flying-attack",
        normalAttack: true,
        applyWay: "RANGED",
        hitType: "ARTS",
        period: { type: "ATTACK_SPEED" },
        onStart: faceTarget,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 45,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 23 }],
        },
        select: (battle, host) => ({
            state: battle,
            value: selectRangedTarget(battle, host.get(battle)!, radius, ["GROUND"]),
        }),
        output: trackingOutput(
            {
                id: "projectile_enemy_dugago",
                speedPerSecond: 10,
                lifetimeTicks: secondsToTicks(10),
            },
            "ARTS",
        ),
    });
}
