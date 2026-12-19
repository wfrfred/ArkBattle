import * as damage from "../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../core/battle/targeting/index.js";
import { fromTiles } from "../../../core/geometry/range.js";
import { secondsToTicks } from "../../../core/tick.js";
import type { Sided } from "../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../common/actions/attack.js";
import * as projectileEvent from "../../common/projectiles/event.js";
import { standard } from "../../common/projectiles/tracking.js";
import * as elemental from "../common/elemental-damage.js";

type Source = Unit & Sided & Offense;

interface Shot {
    readonly selector: Source;
    readonly power: number;
    readonly attackHit: damage.AttackHit;
}

const cross = fromTiles(
    [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
    ],
    "RIGHT",
);

export function launchShell(ratio: number): AttackDefinition<Sided & Offense>["output"] {
    const launch = standard<Source, Unit & Vitality, Shot>(
        { id: "projectile_enemy_tidmag", speedPerSecond: 10, lifetimeTicks: secondsToTicks(5) },
        (battle, self, reason) => {
            if (reason === "ELIMINATED") {
                return battle;
            }

            battle = projectileEvent.impact(battle, self, null);
            const { source, snapshot } = self.state;
            const selector = source.get(battle) ?? snapshot.selector;
            const targets = all(battle)
                .filter(targeting.damage(selector)(battle))
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inCategories(["DEFAULT"]))
                .filter(targeting.inRange(self.position, cross))
                .map(ref)
                .toArray();

            for (const target of targets) {
                if (!canReceiveHp(battle, target)) {
                    continue;
                }

                const caster = source.get(battle);
                const power = caster === undefined ? snapshot.power : resolveAttack(battle, caster);
                const request = damage.createRequest({
                    source: caster === undefined ? null : source,
                    killer: source,
                    target,
                    attackHit: snapshot.attackHit,
                    applyWay: "RANGED",
                    parameters: { type: "ARTS", attack: { power } },
                });
                battle = damage.deal(battle, request).state;
                battle = elemental.deal(
                    battle,
                    source.get(battle) === undefined ? null : source,
                    target,
                    "EROSION",
                    power * ratio,
                );
            }

            return battle;
        },
    );

    return (battle, host, self) => {
        const selector = host.get(battle);
        const { round } = self.state;

        return selector === undefined
            ? battle
            : launch(battle, host, round.targets[0], {
                  selector,
                  power: resolveAttack(battle, selector),
                  attackHit: roundHit(round),
              }).state;
    };
}
