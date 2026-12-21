import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import { duration, install } from "../../../../core/effect/index.js";
import { stun } from "../../../../core/effects/abnormal/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { canReceiveHp } from "../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../core/unit/index.js";
import { impact } from "../../../common/projectiles/event.js";
import type { Parameters } from "./parameters.js";

interface Blast {
    readonly selector: Unit & Sided;
    readonly power: number;
    readonly stunTicks: number;
    readonly expiresAt: number;
    readonly nextHit: ReadonlyMap<Ref<Unit>, number>;
}

const square = [{ type: "BOX", offset: [0, 0], halfExtents: [1.5, 1.5] }] as const;
const interval = secondsToTicks(1);
const lifetime = secondsToTicks(9.95);

function scan(battle: BattleState, self: projectiles.Projectile<Blast>): BattleState {
    const { selector, power, stunTicks, expiresAt, nextHit } = self.state;
    if (battle.tick >= expiresAt) {
        return projectiles.remove(battle, ref(self), "EXPIRED");
    }

    const eligible = targeting.damage(selector, (rule) => rule === camouflageRestriction);
    const targets = all(battle)
        .filter(eligible(battle))
        .filter(targeting.inCategories(["DEFAULT"]))
        .filter(targeting.inLayers(["GROUND", "AIR"]))
        .filter(targeting.inRange(self.position, square))
        .map(ref)
        .filter((target) => (nextHit.get(target) ?? 0) <= battle.tick)
        .toArray();
    if (!targets.length) {
        return battle;
    }

    const next = new Map(nextHit);

    for (const target of targets) {
        next.set(target, battle.tick + interval);
    }

    battle = projectiles.update(battle, ref(self), { state: { ...self.state, nextHit: next } });
    battle = impact(battle, self, null);

    for (const target of targets) {
        if (!canReceiveHp(battle, target)) {
            continue;
        }

        battle = damage.deal(
            battle,
            damage.createRequest({
                source: null,
                target,
                attackHit: null,
                applyWay: "NONE",
                attackType: "SPLASH",
                parameters: { type: "PHYSICAL", attack: { power } },
            }),
        ).state;

        if (canReceiveHp(battle, target)) {
            battle = install(battle, target, stun, {
                source: ref(selector),
                scopes: [],
                expiration: duration(stunTicks),
                enabled: true,
                resistable: true,
                durable: false,
            }).state;
        }
    }

    return battle;
}

const blast: projectiles.Definition<Blast> = {
    id: "projectile_enemy_acstmr_s1",
    onEnter: scan,
    onTick: scan,
};

export function explode(
    battle: BattleState,
    selector: Unit & Sided,
    { power, stunTicks }: Parameters["blast"],
): BattleState {
    const created = projectiles.initialize(battle, {
        definition: blast,
        position: selector.position,
        side: selector.side.value,
        state: {
            selector,
            power,
            stunTicks,
            expiresAt: battle.tick + lifetime,
            nextHit: new Map<Ref<Unit>, number>(),
        },
    });

    return projectiles.add(created.state, created.value);
}
