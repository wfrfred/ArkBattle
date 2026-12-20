import type { State as BattleState } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { topK } from "../../../../core/common/collection/order.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import * as effects from "../../../../core/effect/index.js";
import { silenceableAction } from "../../../../core/effects/abnormal/index.js";
import { resetCooldown } from "../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { all, ref, update, type Unit } from "../../../../core/unit/index.js";
import { create as createAttack, faceTarget } from "../../../common/actions/attack.js";
import { meleeOutput } from "../../../common/actions/melee.js";
import { hatred } from "../../../common/targeting.js";
import type { Host } from "../../common/attack.js";
import { selectRangedTarget } from "../../common/targeting.js";
import type { Parameters } from "./parameters.js";

const id = "lfkght_s[weaken]";

type Target = Unit & offense.Offense;

export function createNormal(radius: number) {
    return createAttack<Host>({
        id: "normal-attack",
        normalAttack: true,
        applyWay: "MELEE",
        hitType: "ARTS",
        period: { type: "ATTACK_SPEED" },
        onStart: faceTarget,
        timing: {
            type: "SCALED",
            beginTicks: 0,
            durationTicks: 60,
            minScale: 0.1,
            maxScale: 1,
            triggers: [{ type: "RELEASE", offsetTicks: 29 }],
        },
        select: (battle, host) => ({
            state: battle,
            value: selectRangedTarget(battle, host.get(battle)!, radius, ["GROUND"]),
        }),
        output: meleeOutput("ARTS"),
    });
}

export function weakenTarget(battle: BattleState, source: Unit & Host) {
    const candidates = all(battle)
        .filter(targeting.damage(source)(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["AIR", "GROUND"]))
        .filter(offense.hasOffense)
        .filter(
            (target) =>
                !effects
                    .forHost(battle, ref(target))
                    .some((effect) => effect.lifecycle !== "ENDING" && effect.definition.id === id),
        );
    const tie = hatred(battle);

    return topK(
        candidates,
        1,
        (a, b) => offense.resolveAttack(battle, b) - offense.resolveAttack(battle, a) || tie(a, b),
    )[0];
}

export function weaken({ attackScale, durationTicks, cooldownTicks }: Parameters) {
    const debuff: effects.Definition<object, Target> = {
        id,
        group: { id, type: "DEFAULT", priority: -1 },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `@effect/${self.id}/attack`,
                    group: null,
                    value: [modifier({ finalScaler: attackScale })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    };

    return silenceableAction(
        createAttack<Host, Target>({
            id: "AtkDesWeaken",
            normalAttack: false,
            applyWay: "NONE",
            hitType: null,
            period: { type: "TIME_RATE", mode: "DELTA", ticks: cooldownTicks },
            timing: {
                type: "FIXED",
                durationTicks: 45,
                triggers: [{ type: "RELEASE", offsetTicks: 12 }],
            },
            select(battle, host) {
                const target = weakenTarget(battle, host.get(battle)!);

                return { state: battle, value: target === undefined ? [] : [ref(target)] };
            },
            onStart: faceTarget,
            output(battle, host) {
                // FROM_OWNER + BEFORE_SPELL_START，不补入前摇时的输入目标。
                const target = weakenTarget(battle, host.get(battle)!);
                if (target === undefined) {
                    return battle;
                }

                return effects.install(battle, ref(target), debuff, {
                    source: host,
                    scopes: [],
                    expiration: { type: "DEADLINE", tick: battle.tick + durationTicks },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            },
            onEnd: (battle, _host, _self, action) => resetCooldown(battle, action),
        }),
        "BLOCK_START",
    );
}
