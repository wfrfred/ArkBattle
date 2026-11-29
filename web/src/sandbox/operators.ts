import {
    initialCard,
    initialEffect,
    type InitialCard,
    type InitialEffect,
} from "arkbattle/core/battle/index.js";
import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import type { UnitDefinition } from "arkbattle/core/battle/deployment/deck/card/index.js";
import { create as createOperatorCard, type Placement } from "arkbattle/content/operators/card.js";
import * as melantha from "arkbattle/content/operators/guard/dreadnought/melantha/unit.js";
import { createCard as createMelanthaCard } from "arkbattle/content/operators/guard/dreadnought/melantha/card.js";
import * as mudrock from "arkbattle/content/operators/defender/juggernaut/mudrock/unit.js";
import { createCard as createMudrockCard } from "arkbattle/content/operators/defender/juggernaut/mudrock/card.js";
import * as eyjafjalla from "arkbattle/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { createCard as createEyjafjallaCard } from "arkbattle/content/operators/caster/core-caster/eyjafjalla/card.js";
import { flameBreath } from "arkbattle/content/operators/caster/core-caster/eyjafjalla/talent.js";
import * as gravel from "arkbattle/content/operators/specialist/executor/gravel/unit.js";
import * as roberta from "arkbattle/content/operators/supporter/artificer/roberta/unit.js";
import { tokenId as robertaMachineId } from "arkbattle/content/operators/supporter/artificer/roberta/parameters.js";
import * as podenco from "arkbattle/content/operators/supporter/decel-binder/podenco/unit.js";
import * as cloudtrail from "arkbattle/content/operators/specialist/skyranger/cloudtrail/unit.js";
import * as utage from "arkbattle/content/operators/guard/soloblade/utage/unit.js";
import * as ethan from "arkbattle/content/operators/specialist/ambusher/ethan/unit.js";
import * as bubble from "arkbattle/content/operators/defender/protector/bubble/unit.js";
import * as cuora from "arkbattle/content/operators/defender/protector/cuora/unit.js";
import * as indigo from "arkbattle/content/operators/caster/mystic-caster/indigo/unit.js";
import * as frostleaf from "arkbattle/content/operators/guard/lord/frostleaf/unit.js";
import * as earthspirit from "arkbattle/content/operators/supporter/decel-binder/earthspirit/unit.js";
import * as click from "arkbattle/content/operators/caster/mech-accord-caster/click/unit.js";
import * as chestnut from "arkbattle/content/operators/medic/wandering-medic/chestnut/unit.js";
import * as jackie from "arkbattle/content/operators/guard/fighter/jackie/unit.js";
import * as estelle from "arkbattle/content/operators/guard/centurion/estelle/unit.js";
import * as mousse from "arkbattle/content/operators/guard/arts-fighter/mousse/unit.js";
import * as matterhorn from "arkbattle/content/operators/defender/protector/matterhorn/unit.js";
import { sandboxOperators } from "virtual:sandbox-data";

export interface OperatorEntry {
    readonly id: string;
    readonly label: string;
    readonly card: InitialCard;
    readonly effects: readonly InitialEffect[];
    readonly attackRange: readonly TilePosition[];
    readonly skillRange?: readonly TilePosition[];
}

export interface OperatorPool {
    readonly operators: readonly OperatorEntry[];
    readonly extraLabels: Readonly<Record<string, string>>;
    readonly extraAttackRanges: ReadonlyMap<string, readonly TilePosition[]>;
}

function standardEntry<
    P extends {
        readonly attributes: { readonly cost: number; readonly redeployTime: number };
        readonly range: readonly TilePosition[];
    },
>(
    label: string,
    placement: Placement,
    params: P,
    createUnit: (params: P) => UnitDefinition,
    skillRange?: readonly TilePosition[],
): OperatorEntry {
    const unitDefinition = createUnit(params);

    return {
        id: unitDefinition.id,
        label,
        card: initialCard({
            definition: createOperatorCard({
                cost: params.attributes.cost,
                redeployTime: params.attributes.redeployTime,
                placement,
            }),
            unitDefinition,
        }),
        effects: [],
        attackRange: params.range,
        ...(skillRange !== undefined ? { skillRange } : {}),
    };
}

export function createOperatorPool(): OperatorPool {
    const {
        melantha: melanthaParams,
        mudrock: mudrockParams,
        eyjafjalla: eyjafjallaParams,
        gravel: gravelParams,
        roberta: robertaParams,
        podenco: podencoParams,
        cloudtrail: cloudtrailParams,
        utage: utageParams,
        ethan: ethanParams,
        bubble: bubbleParams,
        cuora: cuoraParams,
        indigo: indigoParams,
        frostleaf: frostleafParams,
        earthspirit: earthspiritParams,
        click: clickParams,
        chestnut: chestnutParams,
        jackie: jackieParams,
        estelle: estelleParams,
        mousse: mousseParams,
        matterhorn: matterhornParams,
    } = sandboxOperators;

    const melanthaDef = melantha.create(melanthaParams);
    const mudrockDef = mudrock.create(mudrockParams);
    const eyjafjallaDef = eyjafjalla.create(eyjafjallaParams);

    const operators: OperatorEntry[] = [
        {
            id: melanthaDef.id,
            label: "玫兰莎",
            card: initialCard({
                definition: createMelanthaCard(melanthaParams),
                unitDefinition: melanthaDef,
            }),
            effects: [],
            attackRange: melanthaParams.attack.range,
        },
        {
            id: mudrockDef.id,
            label: "泥岩",
            card: initialCard({
                definition: createMudrockCard(mudrockParams),
                unitDefinition: mudrockDef,
            }),
            effects: [],
            attackRange: mudrockParams.normalAttack.range,
            skillRange: mudrockParams.s2Skill.range,
        },
        standardEntry("砾", "MELEE", gravelParams, gravel.create),
        standardEntry("罗比菈塔", "MELEE", robertaParams, roberta.create),
        standardEntry("波登可", "RANGED", podencoParams, podenco.create),
        standardEntry(
            "云迹",
            "MELEE",
            cloudtrailParams,
            cloudtrail.create,
            cloudtrailParams.skill.type === "S2" ? cloudtrailParams.skill.range : undefined,
        ),
        standardEntry("宴", "MELEE", utageParams, utage.create),
        standardEntry("伊桑", "MELEE", ethanParams, ethan.create),
        standardEntry("泡泡", "MELEE", bubbleParams, bubble.create),
        standardEntry("蛇屠箱", "MELEE", cuoraParams, cuora.create),
        {
            id: eyjafjallaDef.id,
            label: "艾雅法拉",
            card: initialCard({
                definition: createEyjafjallaCard(eyjafjallaParams),
                unitDefinition: eyjafjallaDef,
            }),
            effects: eyjafjallaParams.flameBreath?.roster
                ? [
                      initialEffect({
                          definition: flameBreath(eyjafjallaParams.flameBreath.attackBonus),
                          expiration: { type: "INFINITE" },
                          enabled: true,
                      }),
                  ]
                : [],
            attackRange: eyjafjallaParams.range,
            ...(eyjafjallaParams.skill.type === "VOLCANO"
                ? { skillRange: eyjafjallaParams.skill.range }
                : {}),
        },
        standardEntry("深靛", "RANGED", indigoParams, indigo.create),
        standardEntry("霜叶", "MELEE", frostleafParams, frostleaf.create),
        standardEntry("地灵", "RANGED", earthspiritParams, earthspirit.create),
        standardEntry(
            "卡达",
            "RANGED",
            clickParams,
            click.create,
            clickParams.skill.type === "SYNCHRONIZED_ATTACK" ? clickParams.skill.range : undefined,
        ),
        standardEntry(
            "褐果",
            "RANGED",
            chestnutParams,
            chestnut.create,
            chestnutParams.skill.type === "FOCUS" ? chestnutParams.skill.range : undefined,
        ),
        standardEntry("杰克", "MELEE", jackieParams, jackie.create),
        standardEntry("艾丝黛尔", "MELEE", estelleParams, estelle.create),
        standardEntry("慕斯", "MELEE", mousseParams, mousse.create),
        standardEntry("角峰", "MELEE", matterhornParams, matterhorn.create),
    ];

    return {
        operators,
        extraLabels: { [robertaMachineId]: "造型仪" },
        extraAttackRanges: new Map<string, readonly TilePosition[]>([
            [robertaMachineId, robertaParams.machine.range],
        ]),
    };
}
