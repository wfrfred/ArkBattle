import type { State as BattleState } from "../../../../core/battle/index.js";
import * as damage from "../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import type { Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { secondsToTicks } from "../../../../core/tick.js";
import { hasProfession } from "../../../../core/unit/capability/classification/index.js";
import type { Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { ref, type Unit } from "../../../../core/unit/index.js";
import { connect } from "../../mechanics/laser-link.js";
import type { Enhanced } from "./parameters.js";
import type { SimulatedHunter } from "./unit.js";

const lineDamage = "simulated-hunter/line-damage";

interface Interval {
    readonly startedAt: number;
}

function contacts(battle: BattleState, target: Ref<Unit>) {
    return effects
        .forHost(battle, target)
        .filter(
            (effect): effect is effects.Effect<Interval> =>
                effect.definition.id === lineDamage && effect.lifecycle !== "ENDING",
        );
}

export function link(
    battle: BattleState,
    owner: SimulatedHunter,
    spring: Ref<Unit>,
    skill: Enhanced["line"],
) {
    const host = ref(owner);
    const hit: effects.Definition<Interval, Unit & Vitality> = {
        id: lineDamage,
        group: { id: "achunt_line_damage", type: "DEFAULT", priority: 0 },
        initialize: (battle) => ({ startedAt: battle.tick }),
        onInstall(battle, self) {
            const previous = contacts(battle, self.ref.host).find(
                (other) => other.lifecycle === "ACTIVE",
            );

            return previous ? effects.setState(battle, ref(self), previous.state) : battle;
        },
        onTick(battle, self) {
            const elapsed = battle.tick - self.state.startedAt;
            if (elapsed === 0 || elapsed % skill.intervalTicks !== 0) {
                return battle;
            }

            // 伤害可同步断开当前射线，候补在同一 Tick 内仍会推进。
            const next = { startedAt: battle.tick };

            for (const contact of contacts(battle, self.ref.host)) {
                battle = effects.setState(battle, ref(contact), next);
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: host,
                    target: self.ref.host,
                    attackHit: null,
                    applyWay: "NONE",
                    parameters: { type: "PHYSICAL", attack: { power: skill.power } },
                }),
            ).state;
        },
    };

    return connect(
        battle,
        owner,
        spring,
        {
            id: "simulated-hunter/line",
            projectileId: "projectile_enemy_achunt_ray",
            width: 0.5,
            updateTicks: secondsToTicks(0.3),
        },
        hit,
        (battle, source, target): target is Unit & Vitality =>
            targeting.damage(source, () => true)(battle)(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.inLayers(["GROUND", "AIR"])(target) &&
            hasProfession(target) &&
            target.definition.profession.base !== "TRAP",
    ).state;
}
