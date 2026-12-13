import * as targeting from "../../../../../core/battle/targeting/index.js";
import { ref } from "../../../../../core/common/ref.js";
import { install } from "../../../../../core/effect/index.js";
import { camouflageRestriction } from "../../../../../core/effects/visibility.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as range from "../../../../../core/unit/capability/range/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import { all, compose, update, type Unit } from "../../../../../core/unit/index.js";
import { createPrepared, faceTarget } from "../../../../common/actions/attack.js";
import { contactAura } from "../../../../common/aura.js";
import { hatred, melee, presentEnemy } from "../../../../common/targeting.js";
import { normalMeleeSlot } from "../../../common/attack.js";
import { chargeBonus, clearCharge, clearBonus } from "../trait.js";
import { strike } from "./attack.js";
import { mode } from "./mode.js";
import type { Parameters } from "./parameters.js";
import { kazimierz, reaction, trueDamage } from "./reaction.js";
import type { Mlynar } from "./unit.js";

interface State {
    readonly initial: number;
    readonly kills: number;
}

function radiance(scale: number) {
    const child = reaction("mlynar/radiance", (battle, owner, incoming) => {
        const source = incoming.source?.get(battle);
        if (
            source?.lifecycle !== "ACTIVE" ||
            !kazimierz(source) ||
            (incoming.attackType !== "NORMAL" && incoming.attackType !== "SPLASH")
        ) {
            return battle;
        }

        return trueDamage(battle, owner, incoming.target.get(battle)!, incoming, scale, "ADDITION");
    });

    return contactAura(
        "mlynar/radiance-aura",
        child,
        (battle, source: Mlynar) =>
            all(battle)
                .filter(targeting.inLayers(["GROUND", "AIR"]))
                .filter(targeting.inRange(source.position, range.resolveRange(source))),
        (battle, source, target): target is Unit & Vitality =>
            presentEnemy(target) &&
            targeting.inCategories(["DEFAULT"])(target) &&
            targeting.damage(
                source,
                (restriction) => restriction === camouflageRestriction,
            )(battle)(target),
    );
}

export function createS3(
    parameters: Parameters,
    skill: Extract<Parameters["skill"], { type: "S3" }>,
) {
    const id = "mlynar/s3";
    const aura = radiance(skill.addition);
    const attack = createPrepared<State, object, Mlynar>({
        ...normalMeleeSlot,
        id,
        initialize: (battle) => ({ state: battle, value: { initial: 0, kills: 0 } }),
        prepare(battle, host) {
            const self = host.get(battle)!;

            return {
                state: battle,
                value: {
                    hitType: "PHYSICAL",
                    data: {},
                    targets: melee(
                        battle,
                        self,
                        range.resolveRange(self),
                        skill.targets,
                        hatred(battle),
                        ["GROUND", "AIR"],
                    ),
                    timing: {
                        type: "SCALED",
                        beginTicks: 0,
                        durationTicks: 36,
                        minScale: 0.1,
                        maxScale: null,
                        triggers: [{ type: "RELEASE", offsetTicks: 16 }],
                    },
                },
            };
        },
        onStart: faceTarget,
        output(battle, host, self, action) {
            const before = action.get(battle)!.state;
            battle = strike(battle, host, self, action, skill.scale);
            const after = action.get(battle)?.state;
            if (
                !after ||
                before.kills === after.kills ||
                ref(self).get(battle)?.lifecycle !== "ACTIVE"
            ) {
                return battle;
            }

            return update(
                battle,
                host,
                chargeBonus(Math.max(0, after.initial + after.kills * skill.perKill)),
            );
        },
    });
    const definition = mode(parameters.charge, skill, id, {
        onStart(battle, host, active, skillRef) {
            const current = host.get(battle)!.action.actions.get(attack)!;
            const stacks = skillRef.get(battle)!.state.stacks;
            const initial = Math.max(1, stacks) * parameters.charge.perStack * skill.chargeScale;
            battle = clearCharge(battle, skillRef);
            battle = actions.setState(battle, ref(current), { initial, kills: 0 });
            battle = update(
                battle,
                host,
                compose(range.setTiles(skill.range), chargeBonus(initial)),
            );

            return install(battle, host, aura, {
                source: host,
                scopes: [ref(active)],
                expiration: { type: "INFINITE" },
                enabled: true,
                durable: false,
                resistable: false,
            }).state;
        },
        onEnd: (battle, host) =>
            update(battle, host, compose(range.setTiles(parameters.range), clearBonus)),
    });

    return { attack, definition };
}
