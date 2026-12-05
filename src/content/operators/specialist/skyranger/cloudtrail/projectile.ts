import type { State as BattleState } from "../../../../../core/battle/index.js";
import type { Ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { sluggish } from "../../../../../core/effects/abnormal/index.js";
import { hasLayer } from "../../../../../core/unit/capability/layer/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { projectileAttack } from "../../../../common/output.js";
import { createBolt } from "../../../../common/projectiles/bolt.js";
import type { Cloudtrail } from "./unit.js";

interface Snapshot {
    readonly attack: number;
    readonly slowTicks: number;
}

function impact(
    battle: BattleState,
    host: Ref<Cloudtrail>,
    target: Ref<Unit & Vitality>,
    hit: Snapshot,
) {
    const receiver = target.get(battle);
    if (
        hit.slowTicks > 0 &&
        receiver?.lifecycle === "ACTIVE" &&
        hasLayer(receiver) &&
        receiver.layer.type === "AIR"
    ) {
        battle = install(battle, target, sluggish, {
            source: host.get(battle) === undefined ? null : host,
            scopes: [],
            enabled: true,
            resistable: false,
            expiration: { type: "DEADLINE", tick: battle.tick + hit.slowTicks },
        }).state;
    }

    return projectileAttack(battle, {
        source: host,
        target,
        type: "PHYSICAL",
        cachedAttack: hit.attack,
    }).state;
}

export const normalBolt = createBolt("projectile_chr_ctrail", 10, impact);

export const multiBolt = createBolt("projectile_chr_ctrail_s2", 10, impact);
