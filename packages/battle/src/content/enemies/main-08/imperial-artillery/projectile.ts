import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { camouflageRestriction } from "../../../../core/effects/visibility.js";
import * as projectiles from "../../../../core/projectile/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import type { Sided } from "../../../../core/unit/capability/classification/index.js";
import { resolveAttack, type Offense } from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { canReceiveHp, living } from "../../../../core/unit/capability/vitality/index.js";
import { all, ref, type Unit } from "../../../../core/unit/index.js";
import { roundHit, type AttackDefinition } from "../../../common/actions/attack.js";
import * as projectileEvent from "../../../common/projectiles/event.js";

interface Shell {
    readonly selectionSource: Unit & Sided;
    readonly cachedAttack: number;
    readonly attackHit: damage.AttackHit;
    readonly impactTick: number;
}

const shell: projectiles.Definition<Shell> = {
    id: "projectile_enemy_emppnt",
    onTick(battle, self) {
        return battle.tick >= self.state.impactTick
            ? projectiles.remove(battle, ref(self), "ARRIVED")
            : battle;
    },
    onEnd(battle, self, reason) {
        if (reason === "ELIMINATED") {
            return battle;
        }

        battle = projectileEvent.impact(battle, self, null);
        const { selectionSource, cachedAttack, attackHit } = self.state;
        const launcher = ref(selectionSource);
        const source = launcher.get(battle) ?? selectionSource;
        const targets = all(battle)
            .filter(targeting.damage(source, (rule) => rule === camouflageRestriction)(battle))
            .filter(targeting.inCategories(["DEFAULT"]))
            .filter(targeting.inLayers(["GROUND", "AIR"]))
            .filter(
                targeting.inRange(self.position, [{ type: "CIRCLE", offset: [0, 0], radius: 1.2 }]),
            )
            .map(ref)
            .toArray();

        for (const target of targets) {
            if (!canReceiveHp(battle, target)) {
                continue;
            }

            const request = damage.createRequest({
                source: null,
                killer: launcher.get(battle)?.lifecycle === "ACTIVE" ? launcher : null,
                target,
                attackHit,
                applyWay: "RANGED",
                parameters: { type: "PHYSICAL", attack: { power: cachedAttack } },
            });
            battle = damage.deal(battle, request).state;
        }

        return battle;
    },
};

export const launchShell: AttackDefinition<Sided & Offense>["output"] = (battle, host, self) => {
    const source = host.get(battle);
    const { round } = self.state;
    const target = round.targets[0].get(battle);
    if (source === undefined || target === undefined || !living(target) || !isPresent(target)) {
        return battle;
    }

    const created = projectiles.initialize(battle, {
        definition: shell,
        side: source.side.value,
        position: target.position,
        state: {
            selectionSource: source,
            cachedAttack: resolveAttack(battle, source),
            attackHit: roundHit(round),
            impactTick: battle.tick + secondsToTicks(3),
        },
    });

    return projectileEvent.launch(created.state, created.value, host);
};
