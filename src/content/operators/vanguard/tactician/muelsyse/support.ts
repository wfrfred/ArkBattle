import type { State as BattleState } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import * as skills from "../../../../../core/unit/capability/skill/index.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import { reinforcements } from "../owner.js";
import { isLive } from "../rally-point.js";
import type { RangedMode } from "./summons/attack.js";
import { imprint, isFlow, isMain, type Flow } from "./summons/flow.js";
import type { Muelsyse } from "./unit.js";

interface Support<S extends object> {
    readonly attack: number;
    readonly speed?: number;
    readonly melee: effects.Definition<S, Flow> | null;
    readonly ranged: RangedMode | null;
    readonly refreshClonesOnStart: boolean;
}

export function createSupport<S extends object>(options: Support<S>, attack: string) {
    const id = "muelsyse/support";

    function boost(key: string) {
        return compose(
            offense.setAttackContribution({
                id: key,
                group: null,
                value: [modifier({ multiplier: options.attack })],
            }),
            actions.setSpeedContribution({
                id: key,
                group: null,
                value: [modifier({ addition: options.speed ?? 0 })],
            }),
        );
    }

    function remove(key: string) {
        return compose(offense.removeAttackContribution(key), actions.removeSpeedContribution(key));
    }

    const support: effects.Definition<object, Flow> = {
        id,
        group: { type: "UNIQUE", id },
        initialize: () => ({}),
        onEnable(battle, self) {
            const host = self.ref.host;
            const unit = host.get(battle)!;
            battle = update(battle, host, boost(`@effect/${self.id}/support`));

            if (imprint(unit)?.mode === "MELEE" && options.melee) {
                return effects.install(battle, host, options.melee, {
                    source: host,
                    scopes: [ref(self)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;
            }

            if (imprint(unit)?.mode === "RANGED" && options.ranged?.randomDoubleShot) {
                return resetAttack(battle, host, "normal-attack");
            }

            return battle;
        },
        onDisable(battle, self) {
            const host = self.ref.host;
            battle = update(battle, host, remove(`@effect/${self.id}/support`));
            const unit = host.get(battle);

            return unit?.lifecycle === "ACTIVE" &&
                options.ranged?.randomDoubleShot &&
                imprint(unit)?.mode === "RANGED"
                ? resetAttack(battle, host, "normal-attack")
                : battle;
        },
    };

    function current(battle: BattleState, host: Ref<Flow>) {
        return effects
            .forHost(battle, host)
            .find((effect) => effect.definition === support && effect.lifecycle === "ACTIVE");
    }

    function join(
        battle: BattleState,
        host: Ref<Flow>,
        active: skills.ActivationRef,
        opening: boolean,
    ) {
        const flow = host.get(battle);
        if (!flow || current(battle, host)) {
            return battle;
        }
        if (isMain(flow)) {
            if (!isLive(battle, ref(flow))) {
                return battle;
            }

            const window = flow.skill.activation;
            if (window) {
                battle = skills.cancel(battle, ref(window), "MODE_CHANGED");
            }
        }

        if (
            active.get(battle)?.lifecycle !== "ACTIVE" ||
            host.get(battle)?.lifecycle !== "ACTIVE"
        ) {
            return battle;
        }

        battle = effects.install(battle, host, support, {
            source: active.host,
            scopes: [active],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        }).state;

        return opening && options.refreshClonesOnStart && isMain(flow) && current(battle, host)
            ? flow.definition.refresh(battle, ref(flow))
            : battle;
    }

    return {
        start(battle: BattleState, host: Ref<Muelsyse>, active: skills.ActivationRef) {
            battle = resetAttack(update(battle, host, boost(id)), host, attack);

            for (const flow of reinforcements(battle, host).filter(isFlow)) {
                if (active.get(battle)?.lifecycle !== "ACTIVE") {
                    break;
                }

                battle = join(battle, ref(flow), active, true);
            }

            return battle;
        },
        end: (battle: BattleState, host: Ref<Muelsyse>) => {
            return resetAttack(update(battle, host, remove(id)), host, "normal-attack");
        },
        enter(battle: BattleState, host: Ref<Flow>, owner: Ref<Unit> | undefined) {
            const source = owner?.get(battle);
            const active = source && skills.hasSkill(source) ? source.skill.activation : null;

            return active?.lifecycle === "ACTIVE" ? join(battle, host, ref(active), false) : battle;
        },
        leave(battle: BattleState, host: Ref<Flow>) {
            const effect = current(battle, host);

            return effect ? effects.remove(battle, ref(effect)) : battle;
        },
        ranged: (battle: BattleState, host: Ref<Flow>) =>
            options.ranged && current(battle, host) ? options.ranged : null,
    };
}
