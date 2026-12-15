import type { State } from "../../../../../core/battle/index.js";
import { applyAdjustment } from "../../../../../core/battle/resource/hp/adjustment/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type { ActivationRef } from "../../../../../core/unit/capability/skill/index.js";
import { resolveMaxHp } from "../../../../../core/unit/capability/vitality/index.js";
import { update } from "../../../../../core/unit/index.js";
import { maxHp } from "../sampling.js";
import { initial, nearby, recipient, type Bard, type Song } from "../trait.js";
import { launch, ordinary } from "./dust.js";
import type { Parameters } from "./parameters.js";

function redistribute(battle: State, host: Ref<Bard>, activation: ActivationRef) {
    const source = host.get(battle);
    if (source?.lifecycle !== "ACTIVE" || !isPresent(source)) {
        return battle;
    }

    const allies = [];
    let current = 0;
    let capacity = 0;

    for (const target of nearby(battle, source)) {
        if (!recipient(battle, source, target)) {
            continue;
        }

        const maximum = resolveMaxHp(target.definition.vitality, target.vitality);
        const hp = target.vitality.health.hp;
        allies.push({ target: ref(target), maximum, hp });
        current += hp;
        capacity += maximum;
    }

    if (!capacity) {
        return battle;
    }

    const ratio = current / capacity;

    for (const { target, maximum, hp } of allies) {
        if (activation.get(battle)?.lifecycle !== "ACTIVE") {
            break;
        }

        battle = applyAdjustment(battle, {
            source: host,
            target,
            killer: host,
            delta: maximum * ratio - hp,
        }).state;
    }

    return battle;
}
export function createS3(
    skill: Extract<Parameters["skill"], { type: "S3" }>,
    dust: Parameters["dust"],
): Song {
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
            battle = update(battle, host, setTiles(skill.range));
            battle = launch(battle, host, dust, { ...ordinary(dust), type: "S3", cooldown: 0 });
            battle = install(
                battle,
                host,
                maxHp(host, nearby, skill.maxHp),
                initial(host, [ref(self)]),
            ).state;

            return redistribute(battle, host, ref(self));
        },
        onTick(battle, host, self) {
            const elapsed = battle.tick - self.startedAtTick;

            return elapsed > 0 && elapsed % skill.interval === 0
                ? redistribute(battle, host, ref(self))
                : battle;
        },
        onEnd(battle, host) {
            battle = update(battle, host, setTiles(host.get(battle)!.definition.range.tiles));

            return launch(battle, host, dust, ordinary(dust));
        },
    };
}
