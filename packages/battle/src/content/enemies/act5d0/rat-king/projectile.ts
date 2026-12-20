import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { install, type Definition } from "../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, update, type Unit } from "../../../../core/unit/index.js";
import * as pulse from "../../../common/projectiles/arrival-pulse.js";
import { impact } from "../../../common/projectiles/event.js";
import type { Parameters } from "./parameters.js";

const cross = [
    { type: "BOX", offset: [0, 0], halfExtents: [0.5, 3.5] },
    { type: "BOX", offset: [0, 0], halfExtents: [3.5, 0.5] },
] as const;
const square = [{ type: "BOX", offset: [0, 0], halfExtents: [1.5, 1.5] }] as const;

function attackPenalty(finalScaler: number): Definition<object, Unit & offense.Offense> {
    return {
        id: "rat-king/sand-storm",
        group: { id: "mousek_s_2[debuff]", type: "UNIQUE" },
        initialize: () => ({}),
        onEnable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.setAttackContribution({
                    id: `@effect/${self.id}/attack`,
                    group: null,
                    value: [modifier({ finalScaler })],
                }),
            ),
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            ),
    };
}

export interface Sand {
    readonly source: Unit & Sided;
    readonly window: pulse.Window;
}

export function createSand(
    { driftSand, sandStorm }: Parameters,
    skill: "DriftSand" | "SandStorm",
): projectiles.Definition<Sand> {
    const storm = skill === "SandStorm";
    const penalty = attackPenalty(sandStorm.attackScale);

    function hit(battle: BattleState, self: projectiles.Projectile<Sand>) {
        const launcher = ref(self.state.source);
        const owner = launcher.get(battle) ?? self.state.source;
        const targets = all(battle)
            .filter(
                targeting.damage(owner, (rule) => !storm && rule === camouflageRestriction)(battle),
            )
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(targeting.inRange(self.position, storm ? square : cross))
            .map(ref)
            .toArray();
        battle = impact(battle, self, null);

        for (const target of targets) {
            if (!canReceiveHp(battle, target)) {
                continue;
            }

            const source = launcher.get(battle)?.lifecycle === "ACTIVE" ? launcher : null;
            battle = damage.deal(
                battle,
                damage.createRequest({
                    source,
                    killer: launcher,
                    target,
                    attackHit: null,
                    applyWay: "NONE",
                    attackType: storm ? "NORMAL" : "SPLASH",
                    hitRecovery: storm,
                    parameters: {
                        type: storm ? "ARTS" : "PHYSICAL",
                        attack: { power: storm ? sandStorm.damage : driftSand.damage },
                    },
                }),
            ).state;
            const victim = target.get(battle);
            if (storm && victim && canReceiveHp(battle, target) && offense.hasOffense(victim)) {
                battle = install(battle, ref(victim), penalty, {
                    source,
                    scopes: [],
                    expiration: { type: "DEADLINE", tick: battle.tick + sandStorm.durationTicks },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }
        }

        return battle;
    }

    return {
        id: storm ? "projectile_mousek_s2" : "projectile_mousek_s1",
        onTick(battle, self) {
            if (!storm) {
                return projectiles.remove(battle, ref(self), "ARRIVED");
            }

            const progress = pulse.advance(self.state.window, battle.tick, secondsToTicks(1));
            if (progress.type === "EXPIRED") {
                return projectiles.remove(battle, ref(self), "EXPIRED");
            }
            if (progress.type === "WAIT") {
                return battle;
            }

            battle = projectiles.update(battle, ref(self), {
                state: { ...self.state, window: progress.window },
            });

            return hit(battle, self);
        },
        onEnd: (battle, self, reason) => (reason === "ARRIVED" ? hit(battle, self) : battle),
    };
}
