import * as healing from "../../../../../core/battle/resource/hp/healing/index.js";
import { inRange } from "../../../../../core/battle/targeting/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as timer from "../../../../../core/common/timer.js";
import * as effects from "../../../../../core/effect/index.js";
import { fromTiles } from "../../../../../core/geometry/range.js";
import * as projectiles from "../../../../../core/projectile/index.js";
import { side } from "../../../../../core/unit/capability/classification/index.js";
import { resolveAttack } from "../../../../../core/unit/capability/offense/index.js";
import {
    canReceiveHp,
    hpRatio,
    type Vitality,
} from "../../../../../core/unit/capability/vitality/index.js";
import { all, type Unit } from "../../../../../core/unit/index.js";
import * as replacement from "../../../../common/actions/replacement.js";
import { contactAura } from "../../../../common/aura.js";
import * as singleTarget from "../../../../common/projectiles/single-target.js";
import { healOnHit, type HealSnapshot } from "../../../common/healing.js";
import { slot } from "../../direct-healing.js";
import { targets } from "../attack.js";
import { ordinary, projectile, timing } from "./attack.js";
import type { Parameters } from "./parameters.js";
import { eligible } from "./talent.js";
import type { Lumen } from "./unit.js";

type Skill = Extract<Parameters["skill"], { type: "S1" }>;

function rain(
    source: Ref<Lumen>,
    skill: Skill,
): effects.Definition<timer.PeriodicTimer, Unit & Vitality> {
    return {
        id: "lumen/rain",
        group: null,
        initialize: () => timer.periodic(skill.intervalTicks),
        onTick(battle, self) {
            const next = timer.advance(self.state, effects.resolveRate(battle, self));
            battle = effects.setState(battle, ref(self), next.timer);
            const target = self.ref.host;
            const host = source.get(battle);
            if (
                !next.triggered ||
                host?.lifecycle !== "ACTIVE" ||
                !canReceiveHp(battle, target) ||
                hpRatio(target.get(battle)!) >= 1
            ) {
                return battle;
            }

            return healing.heal(battle, {
                source,
                target,
                parameters: { power: resolveAttack(battle, host), multiplier: skill.scale },
            }).state;
        },
    };
}

interface Field {
    readonly source: Ref<Lumen>;
    readonly expiresAt: number;
}

function shower(skill: Skill): projectiles.Definition<Field> {
    const area = fromTiles(skill.area, "RIGHT");

    return {
        id: "projectile_chr_lumen_s1",
        onEnter(battle, self) {
            const { source } = self.state;
            const field = contactAura(
                "lumen/shower",
                rain(source, skill),
                (state, host: Lumen) =>
                    all(state).filter(side(host.side.value)).filter(inRange(self.position, area)),
                eligible,
            );

            return effects.install(battle, source, field, {
                source,
                scopes: [ref(self)],
                enabled: true,
                resistable: false,
                durable: false,
                expiration: { type: "INFINITE" },
            }).state;
        },
        onTick(battle, self) {
            if (self.state.source.get(battle)?.lifecycle !== "ACTIVE") {
                return projectiles.remove(battle, ref(self), "SOURCE_UNAVAILABLE");
            }

            return battle.tick >= self.state.expiresAt
                ? projectiles.remove(battle, ref(self), "EXPIRED")
                : battle;
        },
    };
}

export function createS1(skill: Skill) {
    const definition = shower(skill);
    const launch = singleTarget.create<Lumen, HealSnapshot>(
        projectile("projectile_chr_lumen"),
        (battle, source, target, snapshot) => {
            const position = target.get(battle)!.position;
            battle = healOnHit(battle, source, target, snapshot, 1).state;
            const host = source.get(battle);
            if (host?.lifecycle !== "ACTIVE") {
                return battle;
            }

            const field = projectiles.initialize(battle, {
                definition,
                side: host.side.value,
                position,
                state: { source, expiresAt: battle.tick + skill.durationTicks },
            });

            return projectiles.add(field.state, field.value);
        },
    );

    return replacement.create<object, object, Lumen>({
        ...slot,
        skill,
        normal: ordinary,
        enhanced: {
            hasTarget: (battle, host) => targets(battle, host).length > 0,
            prepare: (battle, host) => ({
                state: battle,
                value: {
                    hitType: null,
                    targets: targets(battle, host.get(battle)!),
                    timing: timing(14),
                    data: {},
                },
            }),
            onStart: ordinary.onStart,
            onRelease: replacement.refundSingleTargetOnLoss(skill.cost),
            output: (battle, host, self) =>
                launch(battle, host, self.state.round.targets[0], {
                    power: resolveAttack(battle, host.get(battle)!),
                }),
        },
    });
}
