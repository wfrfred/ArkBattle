import * as damage from "../../../../../core/battle/resource/hp/damage/index.js";
import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { TICKS_PER_SECOND } from "../../../../../core/tick.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import { canReceiveHp, type Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import { periodicMaxHpLoss } from "../../../../common/effects/hp-loss.js";
import { attack } from "../sampling.js";
import { initial, nearby, type Bard, type Song } from "../trait.js";
import type { Parameters } from "./parameters.js";
import { resonant, remote } from "./summons/card.js";
import { end, resonate } from "./talent.js";

function tide(
    host: Ref<Bard>,
    scale: number,
): effects.Definition<{ start: number }, Unit & Vitality> {
    return {
        id: "skadi-the-corrupting-heart/tide",
        group: null,
        initialize: (battle) => ({ start: battle.tick }),
        onTick(battle, self) {
            const elapsed = battle.tick - self.state.start;
            if (!elapsed || elapsed % TICKS_PER_SECOND !== 0) {
                return battle;
            }

            const source = host.get(battle);
            const target = self.ref.host;
            if (source?.lifecycle !== "ACTIVE" || !canReceiveHp(battle, target)) {
                return battle;
            }

            return damage.deal(
                battle,
                damage.createRequest({
                    source: host,
                    target,
                    attackType: "NORMAL",
                    attackHit: null,
                    applyWay: "NONE",
                    parameters: {
                        type: "TRUE",
                        attack: { power: resolveAttack(battle, source), multiplier: scale },
                    },
                }),
            ).state;
        },
    };
}
export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    reduction: number | null,
): Song {
    const loss = {
        id: "skadi-the-corrupting-heart/ebb",
        group: null,
        ...periodicMaxHpLoss(skill.loss, TICKS_PER_SECOND),
    };

    return {
        trigger: "MANUAL",
        startup: null,
        ignoreRestrictions: [],
        cost: skill.cost,
        requirement: skill.cost,
        initialize: () => ({
            state: {},
            duration: { type: "TIME", durationTicks: skill.durationTicks },
        }),
        onStart(battle, host, self) {
            battle = resonate(battle, host, ref(self), null, reduction);
            const applied = initial(host, [ref(self)]);
            battle = effects.install(
                battle,
                host,
                attack(host, resonant, skill.attack),
                applied,
            ).state;
            battle = effects.install(battle, host, loss, applied).state;

            for (const coverage of [nearby, remote]) {
                const aura = contactAura(
                    "skadi-the-corrupting-heart/surge",
                    tide(host, skill.scale),
                    coverage,
                    (state, source, target): target is Unit & Vitality =>
                        targeting.damage(source)(state)(target) &&
                        targeting.inCategories(["DEFAULT"])(target),
                );
                battle = effects.install(battle, host, aura, applied).state;
            }

            return battle;
        },
        onEnd: end,
    };
}
