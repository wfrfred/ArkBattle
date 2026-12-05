import {
    initialCard,
    type InitialCard,
    type InitialEffect,
} from "arkbattle/core/battle/index.js";
import type { TilePosition } from "arkbattle/core/geometry/coordinate.js";
import type {
    Definition as CardDefinition,
    Policy as CardPolicy,
    UnitDefinition,
} from "arkbattle/core/battle/deployment/deck/card/index.js";
import * as melantha from "arkbattle/content/operators/guard/dreadnought/melantha/unit.js";
import * as mudrock from "arkbattle/content/operators/defender/juggernaut/mudrock/unit.js";
import * as eyjafjalla from "arkbattle/content/operators/caster/core-caster/eyjafjalla/unit.js";
import { createRosterEffects } from "arkbattle/content/operators/caster/core-caster/eyjafjalla/talent.js";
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
    readonly skillPreview?: readonly TilePosition[];
}

export interface OperatorPool {
    readonly operators: readonly OperatorEntry[];
    readonly extraLabels: Readonly<Record<string, string>>;
    readonly effectPreviews: ReadonlyMap<string, readonly TilePosition[]>;
}

function standardEntry<P, S extends object, K extends CardPolicy>(
    label: string,
    params: P,
    content: {
        readonly create: (params: NoInfer<P>) => UnitDefinition;
        readonly createCard: (params: NoInfer<P>) => CardDefinition<S, K>;
    },
    createEffects?: (params: NoInfer<P>) => readonly InitialEffect[],
): OperatorEntry {
    const unitDefinition = content.create(params);

    return {
        id: unitDefinition.id,
        label,
        card: initialCard({
            definition: content.createCard(params),
            unitDefinition,
        }),
        effects: createEffects?.(params) ?? [],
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

    const operators: OperatorEntry[] = [
        standardEntry("玫兰莎", melanthaParams, melantha),
        {
            ...standardEntry("泥岩", mudrockParams, mudrock),
            ...(mudrockParams.skill.type === "S1" ? {} : { skillPreview: mudrockParams.skill.range }),
        },
        standardEntry("砾", gravelParams, gravel),
        standardEntry("罗比菈塔", robertaParams, roberta),
        standardEntry("波登可", podencoParams, podenco),
        standardEntry("云迹", cloudtrailParams, cloudtrail),
        standardEntry("宴", utageParams, utage),
        standardEntry("伊桑", ethanParams, ethan),
        standardEntry("泡泡", bubbleParams, bubble),
        standardEntry("蛇屠箱", cuoraParams, cuora),
        standardEntry("艾雅法拉", eyjafjallaParams, eyjafjalla, createRosterEffects),
        standardEntry("深靛", indigoParams, indigo),
        standardEntry("霜叶", frostleafParams, frostleaf),
        standardEntry("地灵", earthspiritParams, earthspirit),
        standardEntry("卡达", clickParams, click),
        standardEntry("褐果", chestnutParams, chestnut),
        standardEntry("杰克", jackieParams, jackie),
        standardEntry("艾丝黛尔", estelleParams, estelle),
        standardEntry("慕斯", mousseParams, mousse),
        standardEntry("角峰", matterhornParams, matterhorn),
    ];

    return {
        operators,
        extraLabels: { [robertaMachineId]: "造型仪" },
        effectPreviews: new Map<string, readonly TilePosition[]>([
            [robertaMachineId, robertaParams.machine.range],
        ]),
    };
}
