import type { UnitDefinition } from "../../core/battle/schedule/index.js";
import { selectEnemyData, type EnemyData } from "../../data/enemy-database.js";
import { boolean, type JsonObject } from "../../data/json.js";
import type { Lookup } from "../enemies/common/summon.js";
import { readLifePointLoss } from "../enemies/common/parameters.js";
import * as aberrantBeastParameters from "../enemies/main-16/aberrant-beast/parameters.js";
import * as aberrantBeast from "../enemies/main-16/aberrant-beast/unit.js";
import * as adventureSailorParameters from "../enemies/act39side/adventure-sailor/parameters.js";
import * as adventureSailor from "../enemies/act39side/adventure-sailor/unit.js";
import * as amateurPerformerParameters from "../enemies/act38side/amateur-performer/parameters.js";
import * as amateurPerformer from "../enemies/act38side/amateur-performer/unit.js";
import * as arcGuardParameters from "../enemies/act25side/arc-guard/parameters.js";
import * as arcGuard from "../enemies/act25side/arc-guard/unit.js";
import * as arcMirrorGuardParameters from "../enemies/act25side/arc-mirror-guard/parameters.js";
import * as arcMirrorGuard from "../enemies/act25side/arc-mirror-guard/unit.js";
import * as armorlessUnionCleanupSquadParameters from "../enemies/act13side/armorless-union-cleanup-squad/parameters.js";
import * as armorlessUnionCleanupSquad from "../enemies/act13side/armorless-union-cleanup-squad/unit.js";
import * as artsMasterParameters from "../enemies/main-05/arts-master/parameters.js";
import * as artsMaster from "../enemies/main-05/arts-master/unit.js";
import * as auspiciousParrotParameters from "../enemies/act39side/auspicious-parrot/parameters.js";
import * as auspiciousParrot from "../enemies/act39side/auspicious-parrot/unit.js";
import * as avengerParameters from "../enemies/initial/avenger/parameters.js";
import * as avenger from "../enemies/initial/avenger/unit.js";
import * as barrierDroneParameters from "../enemies/act28side/barrier-drone/parameters.js";
import * as barrierDrone from "../enemies/act28side/barrier-drone/unit.js";
import * as bigBobParameters from "../enemies/1stact/big-bob/parameters.js";
import * as bigBob from "../enemies/1stact/big-bob/unit.js";
import * as bigUglyThingParameters from "../enemies/act12d0/big-ugly-thing/parameters.js";
import * as bigUglyThing from "../enemies/act12d0/big-ugly-thing/unit.js";
import * as blazingOriginiumSlugParameters from "../enemies/act24side/blazing-originium-slug/parameters.js";
import * as blazingOriginiumSlug from "../enemies/act24side/blazing-originium-slug/unit.js";
import * as boilbloodKnightParameters from "../enemies/act13d5/boilblood-knight/parameters.js";
import * as boilbloodKnight from "../enemies/act13d5/boilblood-knight/unit.js";
import * as boilingPointParameters from "../enemies/act40side/boiling-point/parameters.js";
import * as boilingPoint from "../enemies/act40side/boiling-point/unit.js";
import * as bombtailParameters from "../enemies/main-05/bombtail/parameters.js";
import * as bombtail from "../enemies/main-05/bombtail/unit.js";
import * as boneSeaDrifterParameters from "../enemies/rogue-2/bone-sea-drifter/parameters.js";
import * as boneSeaDrifter from "../enemies/rogue-2/bone-sea-drifter/unit.js";
import * as bountyHunterKnightParameters from "../enemies/act33side/bounty-hunter-knight/parameters.js";
import * as bountyHunterKnight from "../enemies/act33side/bounty-hunter-knight/unit.js";
import * as boxerPrisonerParameters from "../enemies/act15d0/boxer-prisoner/parameters.js";
import * as boxerPrisoner from "../enemies/act15d0/boxer-prisoner/unit.js";
import * as bridgeBoatmanParameters from "../enemies/act39side/bridge-boatman/parameters.js";
import * as bridgeBoatman from "../enemies/act39side/bridge-boatman/unit.js";
import * as brinePeddlerParameters from "../enemies/act39side/brine-peddler/parameters.js";
import * as brinePeddler from "../enemies/act39side/brine-peddler/unit.js";
import * as cabbageSeedParameters from "../enemies/act41side/cabbage-seed/parameters.js";
import * as cabbageSeed from "../enemies/act41side/cabbage-seed/unit.js";
import * as carrionHoundParameters from "../enemies/main-11/carrion-hound/parameters.js";
import * as carrionHound from "../enemies/main-11/carrion-hound/unit.js";
import * as casterSpeedboatParameters from "../enemies/act12side/caster-speedboat/parameters.js";
import * as casterSpeedboat from "../enemies/act12side/caster-speedboat/unit.js";
import * as catapultParameters from "../enemies/act30side/catapult/parameters.js";
import * as catapult from "../enemies/act30side/catapult/unit.js";
import * as chillOriginiumSlugParameters from "../enemies/main-06/chill-originium-slug/parameters.js";
import * as chillOriginiumSlug from "../enemies/main-06/chill-originium-slug/unit.js";
import * as cityBreakerParameters from "../enemies/main-16/city-breaker/parameters.js";
import * as cityBreaker from "../enemies/main-16/city-breaker/unit.js";
import * as coalitionHoundParameters from "../enemies/act32side/coalition-hound/parameters.js";
import * as coalitionHound from "../enemies/act32side/coalition-hound/unit.js";
import * as corruptedKnightsParameters from "../enemies/act13d5/corrupted-knights/parameters.js";
import * as corruptedKnights from "../enemies/act13d5/corrupted-knights/unit.js";
import * as crossbowmanParameters from "../enemies/initial/crossbowman/parameters.js";
import * as crossbowman from "../enemies/initial/crossbowman/unit.js";
import * as crownslayerParameters from "../enemies/initial/crownslayer/parameters.js";
import * as crownslayer from "../enemies/initial/crownslayer/unit.js";
import * as currentEnvoyParameters from "../enemies/act34side/current-envoy/parameters.js";
import * as currentEnvoy from "../enemies/act34side/current-envoy/unit.js";
import * as dazzlingChefParameters from "../enemies/act53side/dazzling-chef/parameters.js";
import * as dazzlingChef from "../enemies/act53side/dazzling-chef/unit.js";
import * as deepSeaSliderParameters from "../enemies/act18d3/deep-sea-slider/parameters.js";
import * as deepSeaSlider from "../enemies/act18d3/deep-sea-slider/unit.js";
import * as defenseCrusherParameters from "../enemies/main-05/defense-crusher/parameters.js";
import * as defenseCrusher from "../enemies/main-05/defense-crusher/unit.js";
import * as defenseDroneParameters from "../enemies/initial/defense-drone/parameters.js";
import * as defenseDrone from "../enemies/initial/defense-drone/unit.js";
import * as degenbrecherParameters from "../enemies/act14side/degenbrecher/parameters.js";
import * as degenbrecher from "../enemies/act14side/degenbrecher/unit.js";
import * as delegationChampionParameters from "../enemies/act30side/delegation-champion/parameters.js";
import * as delegationChampion from "../enemies/act30side/delegation-champion/unit.js";
import * as delegationShieldbearerParameters from "../enemies/act30side/delegation-shieldbearer/parameters.js";
import * as delegationShieldbearer from "../enemies/act30side/delegation-shieldbearer/unit.js";
import * as delegationSoldierParameters from "../enemies/act30side/delegation-soldier/parameters.js";
import * as delegationSoldier from "../enemies/act30side/delegation-soldier/unit.js";
import * as demonicBladeParameters from "../enemies/rogue-3/demonic-blade/parameters.js";
import * as demonicBlade from "../enemies/rogue-3/demonic-blade/unit.js";
import * as desperateBreadwinnerParameters from "../enemies/act51side/desperate-breadwinner/parameters.js";
import * as desperateBreadwinner from "../enemies/act51side/desperate-breadwinner/unit.js";
import * as diverParameters from "../enemies/act12side/diver/parameters.js";
import * as diver from "../enemies/act12side/diver/unit.js";
import * as docileArmedBurdenbeastParameters from "../enemies/act33side/docile-armed-burdenbeast/parameters.js";
import * as docileArmedBurdenbeast from "../enemies/act33side/docile-armed-burdenbeast/unit.js";
import * as dockSailorParameters from "../enemies/act12side/dock-sailor/parameters.js";
import * as dockSailor from "../enemies/act12side/dock-sailor/unit.js";
import * as domesticatedOriginiumSlugParameters from "../enemies/act36side/domesticated-originium-slug/parameters.js";
import * as domesticatedOriginiumSlug from "../enemies/act36side/domesticated-originium-slug/unit.js";
import * as dorFailureParameters from "../enemies/act19side/dor-failure/parameters.js";
import * as dorFailure from "../enemies/act19side/dor-failure/unit.js";
import * as dorReplicaParameters from "../enemies/act19side/dor-replica/parameters.js";
import * as dorReplica from "../enemies/act19side/dor-replica/unit.js";
import * as dublinnFlamechaserParameters from "../enemies/act22side/dublinn-flamechaser/parameters.js";
import * as dublinnFlamechaser from "../enemies/act22side/dublinn-flamechaser/unit.js";
import * as dublinnFlamechaserGuardParameters from "../enemies/act22side/dublinn-flamechaser-guard/parameters.js";
import * as dublinnFlamechaserGuard from "../enemies/act22side/dublinn-flamechaser-guard/unit.js";
import * as dublinnGuardParameters from "../enemies/main-09/dublinn-guard/parameters.js";
import * as dublinnGuard from "../enemies/main-09/dublinn-guard/unit.js";
import * as dublinnHeavyDefenderParameters from "../enemies/main-09/dublinn-heavy-defender/parameters.js";
import * as dublinnHeavyDefender from "../enemies/main-09/dublinn-heavy-defender/unit.js";
import * as dublinnHoundParameters from "../enemies/main-09/dublinn-hound/parameters.js";
import * as dublinnHound from "../enemies/main-09/dublinn-hound/unit.js";
import * as dublinnPhalanxParameters from "../enemies/main-09/dublinn-phalanx/parameters.js";
import * as dublinnPhalanx from "../enemies/main-09/dublinn-phalanx/unit.js";
import * as dublinnScoutParameters from "../enemies/main-09/dublinn-scout/parameters.js";
import * as dublinnScout from "../enemies/main-09/dublinn-scout/unit.js";
import * as dublinnShadowCasterParameters from "../enemies/main-09/dublinn-shadow-caster/parameters.js";
import * as dublinnShadowCaster from "../enemies/main-09/dublinn-shadow-caster/unit.js";
import * as dublinnShadowbladeParameters from "../enemies/main-09/dublinn-shadowblade/parameters.js";
import * as dublinnShadowblade from "../enemies/main-09/dublinn-shadowblade/unit.js";
import * as duckLordParameters from "../enemies/act12d6/duck-lord/parameters.js";
import * as duckLord from "../enemies/act12d6/duck-lord/unit.js";
import * as enragedPossessedLeaderParameters from "../enemies/main-06/enraged-possessed-leader/parameters.js";
import * as enragedPossessedLeader from "../enemies/main-06/enraged-possessed-leader/unit.js";
import * as entangledVinesParameters from "../enemies/rogue-3/entangled-vines/parameters.js";
import * as entangledVines from "../enemies/rogue-3/entangled-vines/unit.js";
import * as fallenSnowpriestParameters from "../enemies/rogue-3/fallen-snowpriest/parameters.js";
import * as fallenSnowpriest from "../enemies/rogue-3/fallen-snowpriest/unit.js";
import * as famigliaCleanerParameters from "../enemies/act21side/famiglia-cleaner/parameters.js";
import * as famigliaCleaner from "../enemies/act21side/famiglia-cleaner/unit.js";
import * as festivalBalloonParameters from "../enemies/act38side/festival-balloon/parameters.js";
import * as festivalBalloon from "../enemies/act38side/festival-balloon/unit.js";
import * as festivalSaxophonistParameters from "../enemies/act38side/festival-saxophonist/parameters.js";
import * as festivalSaxophonist from "../enemies/act38side/festival-saxophonist/unit.js";
import * as fieldArmyHeavyArtilleryParameters from "../enemies/main-16/field-army-heavy-artillery/parameters.js";
import * as fieldArmyHeavyArtillery from "../enemies/main-16/field-army-heavy-artillery/unit.js";
import * as fieldArmyShieldguardParameters from "../enemies/main-16/field-army-shieldguard/parameters.js";
import * as fieldArmyShieldguard from "../enemies/main-16/field-army-shieldguard/unit.js";
import * as flyingToasterParameters from "../enemies/act47side/flying-toaster/parameters.js";
import * as flyingToaster from "../enemies/act47side/flying-toaster/unit.js";
import * as focusingSoulRemnantParameters from "../enemies/main-14/focusing-soul-remnant/parameters.js";
import * as focusingSoulRemnant from "../enemies/main-14/focusing-soul-remnant/unit.js";
import * as forsakenParameters from "../enemies/act12d6/forsaken/parameters.js";
import * as forsaken from "../enemies/act12d6/forsaken/unit.js";
import * as freeParameters from "../enemies/act16d5/free/parameters.js";
import * as free from "../enemies/act16d5/free/unit.js";
import * as frontlinePusherParameters from "../enemies/act32side/frontline-pusher/parameters.js";
import * as frontlinePusher from "../enemies/act32side/frontline-pusher/unit.js";
import * as frostDroneParameters from "../enemies/main-05/frost-drone/parameters.js";
import * as frostDrone from "../enemies/main-05/frost-drone/unit.js";
import * as frostFeatherbeastParameters from "../enemies/act46side/frost-featherbeast/parameters.js";
import * as frostFeatherbeast from "../enemies/act46side/frost-featherbeast/unit.js";
import * as ghostLeaderParameters from "../enemies/initial/ghost-leader/parameters.js";
import * as ghostLeader from "../enemies/initial/ghost-leader/unit.js";
import * as gopnikParameters from "../enemies/act12d6/gopnik/parameters.js";
import * as gopnik from "../enemies/act12d6/gopnik/unit.js";
import * as gravekeeperGargoyleParameters from "../enemies/main-09/gravekeeper-gargoyle/parameters.js";
import * as gravekeeperGargoyle from "../enemies/main-09/gravekeeper-gargoyle/unit.js";
import * as guerrillaShieldguardParameters from "../enemies/main-07/guerrilla-shieldguard/parameters.js";
import * as guerrillaShieldguard from "../enemies/main-07/guerrilla-shieldguard/unit.js";
import * as guiltyDesignerParameters from "../enemies/act43side/guilty-designer/parameters.js";
import * as guiltyDesigner from "../enemies/act43side/guilty-designer/unit.js";
import * as hardenedPrisonerParameters from "../enemies/act15d0/hardened-prisoner/parameters.js";
import * as hardenedPrisoner from "../enemies/act15d0/hardened-prisoner/unit.js";
import * as heavyCrossbowRaiderParameters from "../enemies/act32side/heavy-crossbow-raider/parameters.js";
import * as heavyCrossbowRaider from "../enemies/act32side/heavy-crossbow-raider/unit.js";
import * as heavyDefenderParameters from "../enemies/initial/heavy-defender/parameters.js";
import * as heavyDefender from "../enemies/initial/heavy-defender/unit.js";
import * as heavyScoutParameters from "../enemies/act32side/heavy-scout/parameters.js";
import * as heavyScout from "../enemies/act32side/heavy-scout/unit.js";
import * as houndParameters from "../enemies/initial/hound/parameters.js";
import * as hound from "../enemies/initial/hound/unit.js";
import * as icefieldArtsGuardParameters from "../enemies/act14side/icefield-arts-guard/parameters.js";
import * as icefieldArtsGuard from "../enemies/act14side/icefield-arts-guard/unit.js";
import * as ilionWoodenBurdenbeastParameters from "../enemies/act48side/ilion-wooden-burdenbeast/parameters.js";
import * as ilionWoodenBurdenbeast from "../enemies/act48side/ilion-wooden-burdenbeast/unit.js";
import * as imperialArmorParameters from "../enemies/act37side/imperial-armor/parameters.js";
import * as imperialArmor from "../enemies/act37side/imperial-armor/unit.js";
import * as imperialArtilleryParameters from "../enemies/main-08/imperial-artillery/parameters.js";
import * as imperialArtillery from "../enemies/main-08/imperial-artillery/unit.js";
import * as infantryParameters from "../enemies/act3d0/infantry/parameters.js";
import * as infantry from "../enemies/act3d0/infantry/unit.js";
import * as infusedSlugParameters from "../enemies/initial/infused-originium-slug/parameters.js";
import * as infusedSlug from "../enemies/initial/infused-originium-slug/unit.js";
import * as infusedSoulHuskParameters from "../enemies/main-14/infused-soul-husk/parameters.js";
import * as infusedSoulHusk from "../enemies/main-14/infused-soul-husk/unit.js";
import * as invisibleCasterParameters from "../enemies/initial/invisible-caster/parameters.js";
import * as invisibleCaster from "../enemies/initial/invisible-caster/unit.js";
import * as invisibleCrossbowmanParameters from "../enemies/initial/invisible-crossbowman/parameters.js";
import * as invisibleCrossbowman from "../enemies/initial/invisible-crossbowman/unit.js";
import * as ironLampstandParameters from "../enemies/act15side/iron-lampstand/parameters.js";
import * as ironLampstand from "../enemies/act15side/iron-lampstand/unit.js";
import * as jesseltonParameters from "../enemies/act15d0/jesselton/parameters.js";
import * as jesselton from "../enemies/act15d0/jesselton/unit.js";
import * as jetCanisterParameters from "../enemies/act30side/jet-canister/parameters.js";
import * as jetCanister from "../enemies/act30side/jet-canister/unit.js";
import * as jetmanParameters from "../enemies/act12d6/jetman/parameters.js";
import * as jetman from "../enemies/act12d6/jetman/unit.js";
import * as juBeastParameters from "../enemies/rogue-5/ju-beast/parameters.js";
import * as juBeast from "../enemies/rogue-5/ju-beast/unit.js";
import * as laughingSpectatorParameters from "../enemies/rogue-1/laughing-spectator/parameters.js";
import * as laughingSpectator from "../enemies/rogue-1/laughing-spectator/unit.js";
import * as londiniumArtilleryParameters from "../enemies/main-11/londinium-artillery/parameters.js";
import * as londiniumArtillery from "../enemies/main-11/londinium-artillery/unit.js";
import * as lookoutParameters from "../enemies/act32side/lookout/parameters.js";
import * as lookout from "../enemies/act32side/lookout/unit.js";
import * as lostColossusParameters from "../enemies/act12d6/lost-colossus/parameters.js";
import * as lostColossus from "../enemies/act12d6/lost-colossus/unit.js";
import * as lurkerParameters from "../enemies/initial/lurker/parameters.js";
import * as lurker from "../enemies/initial/lurker/unit.js";
import * as makeshiftCatapultParameters from "../enemies/act48side/makeshift-catapult/parameters.js";
import * as makeshiftCatapult from "../enemies/act48side/makeshift-catapult/unit.js";
import * as mateoGuardParameters from "../enemies/act32side/mateo-guard/parameters.js";
import * as mateoGuard from "../enemies/act32side/mateo-guard/unit.js";
import * as mealTerminalParameters from "../enemies/main-15/meal-terminal/parameters.js";
import * as mealTerminal from "../enemies/main-15/meal-terminal/unit.js";
import * as militaryHoundParameters from "../enemies/act25side/military-hound/parameters.js";
import * as militaryHound from "../enemies/act25side/military-hound/unit.js";
import * as mioParameters from "../enemies/act44side/mio/parameters.js";
import * as mio from "../enemies/act44side/mio/unit.js";
import * as mirrorEyeParameters from "../enemies/act3autochess/mirror-eye/parameters.js";
import * as mirrorEye from "../enemies/act3autochess/mirror-eye/unit.js";
import * as mudrockColossusParameters from "../enemies/act11d0/mudrock-colossus/parameters.js";
import * as mudrockColossus from "../enemies/act11d0/mudrock-colossus/unit.js";
import * as mutantGiantRockSpiderParameters from "../enemies/act17d0/mutant-giant-rock-spider/parameters.js";
import * as mutantGiantRockSpider from "../enemies/act17d0/mutant-giant-rock-spider/unit.js";
import * as mutantRockSpiderParameters from "../enemies/act17d0/mutant-rock-spider/parameters.js";
import * as mutantRockSpider from "../enemies/act17d0/mutant-rock-spider/unit.js";
import * as mutantSandBeastParameters from "../enemies/act17d0/mutant-sand-beast/parameters.js";
import * as mutantSandBeast from "../enemies/act17d0/mutant-sand-beast/unit.js";
import * as netherseaSwarmcallerParameters from "../enemies/act17side/nethersea-swarmcaller/parameters.js";
import * as netherseaSwarmcaller from "../enemies/act17side/nethersea-swarmcaller/unit.js";
import * as newbornBloodlineParameters from "../enemies/main-13/newborn-bloodline/parameters.js";
import * as newbornBloodline from "../enemies/main-13/newborn-bloodline/unit.js";
import * as novicePriestParameters from "../enemies/act48side/novice-priest/parameters.js";
import * as novicePriest from "../enemies/act48side/novice-priest/unit.js";
import * as nucleusBreederParameters from "../enemies/act34side/nucleus-breeder/parameters.js";
import * as nucleusBreeder from "../enemies/act34side/nucleus-breeder/unit.js";
import * as nucleusBroodlingParameters from "../enemies/act34side/nucleus-broodling/parameters.js";
import * as nucleusBroodling from "../enemies/act34side/nucleus-broodling/unit.js";
import * as nucleusCollectorParameters from "../enemies/act34side/nucleus-collector/parameters.js";
import * as nucleusCollector from "../enemies/act34side/nucleus-collector/unit.js";
import * as nucleusDrifterParameters from "../enemies/act34side/nucleus-drifter/parameters.js";
import * as nucleusDrifter from "../enemies/act34side/nucleus-drifter/unit.js";
import * as slugParameters from "../enemies/initial/originium-slug/parameters.js";
import * as slug from "../enemies/initial/originium-slug/unit.js";
import * as pathfinderBreakerParameters from "../enemies/act16side/pathfinder-breaker/parameters.js";
import * as pathfinderBreaker from "../enemies/act16side/pathfinder-breaker/unit.js";
import * as pathfinderMessengerParameters from "../enemies/act16side/pathfinder-messenger/parameters.js";
import * as pathfinderMessenger from "../enemies/act16side/pathfinder-messenger/unit.js";
import * as pathfinderSniperParameters from "../enemies/act16side/pathfinder-sniper/parameters.js";
import * as pathfinderSniper from "../enemies/act16side/pathfinder-sniper/unit.js";
import * as penitentChaliceParameters from "../enemies/main-14/penitent-chalice/parameters.js";
import * as penitentChalice from "../enemies/main-14/penitent-chalice/unit.js";
import * as pompeiiParameters from "../enemies/act3d0/pompeii/parameters.js";
import * as pompeii from "../enemies/act3d0/pompeii/unit.js";
import * as possessedHeavyDefenderParameters from "../enemies/main-06/possessed-heavy-defender/parameters.js";
import * as possessedHeavyDefender from "../enemies/main-06/possessed-heavy-defender/unit.js";
import * as possessedSoldierParameters from "../enemies/main-05/possessed-soldier/parameters.js";
import * as possessedSoldier from "../enemies/main-05/possessed-soldier/unit.js";
import * as prisonerParameters from "../enemies/act15d0/prisoner/parameters.js";
import * as prisoner from "../enemies/act15d0/prisoner/unit.js";
import * as protagonistParameters from "../enemies/act43side/protagonist/parameters.js";
import * as protagonist from "../enemies/act43side/protagonist/unit.js";
import * as ragingBoarParameters from "../enemies/act24side/raging-boar/parameters.js";
import * as ragingBoar from "../enemies/act24side/raging-boar/unit.js";
import * as rampagingManeaterParameters from "../enemies/act36side/rampaging-maneater/parameters.js";
import * as rampagingManeater from "../enemies/act36side/rampaging-maneater/unit.js";
import * as rapidCrossbowmanParameters from "../enemies/act32side/rapid-crossbowman/parameters.js";
import * as rapidCrossbowman from "../enemies/act32side/rapid-crossbowman/unit.js";
import * as ratKingParameters from "../enemies/act5d0/rat-king/parameters.js";
import * as ratKing from "../enemies/act5d0/rat-king/unit.js";
import * as recidivistParameters from "../enemies/act15d0/recidivist/parameters.js";
import * as recidivist from "../enemies/act15d0/recidivist/unit.js";
import * as recklessUnderlingParameters from "../enemies/act44side/reckless-underling/parameters.js";
import * as recklessUnderling from "../enemies/act44side/reckless-underling/unit.js";
import * as remnantDrummerParameters from "../enemies/act29side/remnant-drummer/parameters.js";
import * as remnantDrummer from "../enemies/act29side/remnant-drummer/unit.js";
import * as remnantHornistParameters from "../enemies/act29side/remnant-hornist/parameters.js";
import * as remnantHornist from "../enemies/act29side/remnant-hornist/unit.js";
import * as repairAssistantParameters from "../enemies/main-15/repair-assistant/parameters.js";
import * as repairAssistant from "../enemies/main-15/repair-assistant/unit.js";
import * as reverberationParameters from "../enemies/act1autochess/reverberation/parameters.js";
import * as reverberation from "../enemies/act1autochess/reverberation/unit.js";
import * as rhineDefenseMemberParameters from "../enemies/act19side/rhine-defense-member/parameters.js";
import * as rhineDefenseMember from "../enemies/act19side/rhine-defense-member/unit.js";
import * as sanctuarySwordsmanParameters from "../enemies/act42side/sanctuary-swordsman/parameters.js";
import * as sanctuarySwordsman from "../enemies/act42side/sanctuary-swordsman/unit.js";
import * as sanktaEyeParameters from "../enemies/act42side/sankta-eye/parameters.js";
import * as sanktaEye from "../enemies/act42side/sankta-eye/unit.js";
import * as sanktaLeviathanParameters from "../enemies/act42side/sankta-leviathan/parameters.js";
import * as sanktaLeviathan from "../enemies/act42side/sankta-leviathan/unit.js";
import * as sanktaWingParameters from "../enemies/act42side/sankta-wing/parameters.js";
import * as sanktaWing from "../enemies/act42side/sankta-wing/unit.js";
import * as sarkazBloodlineArtisanParameters from "../enemies/main-10/sarkaz-bloodline-artisan/parameters.js";
import * as sarkazBloodlineArtisan from "../enemies/main-10/sarkaz-bloodline-artisan/unit.js";
import * as sarkazBloodlineBombardierParameters from "../enemies/main-13/sarkaz-bloodline-bombardier/parameters.js";
import * as sarkazBloodlineBombardier from "../enemies/main-13/sarkaz-bloodline-bombardier/unit.js";
import * as sarkazBloodlineChainCasterParameters from "../enemies/main-10/sarkaz-bloodline-chain-caster/parameters.js";
import * as sarkazBloodlineChainCaster from "../enemies/main-10/sarkaz-bloodline-chain-caster/unit.js";
import * as sarkazBloodlineHatredParameters from "../enemies/main-10/sarkaz-bloodline-hatred/parameters.js";
import * as sarkazBloodlineHatred from "../enemies/main-10/sarkaz-bloodline-hatred/unit.js";
import * as sarkazBloodlineParasiteParameters from "../enemies/act3autochess/sarkaz-bloodline-parasite/parameters.js";
import * as sarkazBloodlineParasite from "../enemies/act3autochess/sarkaz-bloodline-parasite/unit.js";
import * as sarkazBloodlinePunisherParameters from "../enemies/main-13/sarkaz-bloodline-punisher/parameters.js";
import * as sarkazBloodlinePunisher from "../enemies/main-13/sarkaz-bloodline-punisher/unit.js";
import * as sarkazBloodlineWarriorParameters from "../enemies/main-10/sarkaz-bloodline-warrior/parameters.js";
import * as sarkazBloodlineWarrior from "../enemies/main-10/sarkaz-bloodline-warrior/unit.js";
import * as sarkazBoneGuardLeaderParameters from "../enemies/main-13/sarkaz-bone-guard-leader/parameters.js";
import * as sarkazBoneGuardLeader from "../enemies/main-13/sarkaz-bone-guard-leader/unit.js";
import * as sarkazCenturionParameters from "../enemies/initial/sarkaz-centurion/parameters.js";
import * as sarkazCenturion from "../enemies/initial/sarkaz-centurion/unit.js";
import * as sarkazDecayedVanguardParameters from "../enemies/main-14/sarkaz-decayed-vanguard/parameters.js";
import * as sarkazDecayedVanguard from "../enemies/main-14/sarkaz-decayed-vanguard/unit.js";
import * as sarkazGreatswordsmanParameters from "../enemies/initial/sarkaz-greatswordsman/parameters.js";
import * as sarkazGreatswordsman from "../enemies/initial/sarkaz-greatswordsman/unit.js";
import * as sarkazLancerParameters from "../enemies/act9d0/sarkaz-lancer/parameters.js";
import * as sarkazLancer from "../enemies/act9d0/sarkaz-lancer/unit.js";
import * as sarkazParadoxBruteParameters from "../enemies/main-12/sarkaz-paradox-brute/parameters.js";
import * as sarkazParadoxBrute from "../enemies/main-12/sarkaz-paradox-brute/unit.js";
import * as sarkazRoyalCasterParameters from "../enemies/main-11/sarkaz-royal-caster/parameters.js";
import * as sarkazRoyalCaster from "../enemies/main-11/sarkaz-royal-caster/unit.js";
import * as sarkazRoyalWarriorParameters from "../enemies/main-10/sarkaz-royal-warrior/parameters.js";
import * as sarkazRoyalWarrior from "../enemies/main-10/sarkaz-royal-warrior/unit.js";
import * as sarkazSupplyCartParameters from "../enemies/main-10/sarkaz-supply-cart/parameters.js";
import * as sarkazSupplyCart from "../enemies/main-10/sarkaz-supply-cart/unit.js";
import * as sarkazSwordsmanParameters from "../enemies/act9d0/sarkaz-swordsman/parameters.js";
import * as sarkazSwordsman from "../enemies/act9d0/sarkaz-swordsman/unit.js";
import * as sarkazWitheredTankParameters from "../enemies/main-11/sarkaz-withered-tank/parameters.js";
import * as sarkazWitheredTank from "../enemies/main-11/sarkaz-withered-tank/unit.js";
import * as sarkazWitheredWarriorParameters from "../enemies/main-11/sarkaz-withered-warrior/parameters.js";
import * as sarkazWitheredWarrior from "../enemies/main-11/sarkaz-withered-warrior/unit.js";
import * as scorchingVineParameters from "../enemies/act41side/scorching-vine/parameters.js";
import * as scorchingVine from "../enemies/act41side/scorching-vine/unit.js";
import * as seaSkimmerParameters from "../enemies/rogue-2/sea-skimmer/parameters.js";
import * as seaSkimmer from "../enemies/rogue-2/sea-skimmer/unit.js";
import * as seabornPredatorParameters from "../enemies/act34side/seaborn-predator/parameters.js";
import * as seabornPredator from "../enemies/act34side/seaborn-predator/unit.js";
import * as shanhaiLeaderParameters from "../enemies/act23side/shanhai-leader/parameters.js";
import * as shanhaiLeader from "../enemies/act23side/shanhai-leader/unit.js";
import * as sharphelmKnightParameters from "../enemies/act13d5/sharphelm-knight/parameters.js";
import * as sharphelmKnight from "../enemies/act13d5/sharphelm-knight/unit.js";
import * as simulatedBlackCloudParameters from "../enemies/act1autochess/simulated-black-cloud/parameters.js";
import * as simulatedBlackCloud from "../enemies/act1autochess/simulated-black-cloud/unit.js";
import * as simulatedCorrosionParameters from "../enemies/act1autochess/simulated-corrosion/parameters.js";
import * as simulatedCorrosion from "../enemies/act1autochess/simulated-corrosion/unit.js";
import * as simulatedMirrorMembraneParameters from "../enemies/act1autochess/simulated-mirror-membrane/parameters.js";
import * as simulatedMirrorMembrane from "../enemies/act1autochess/simulated-mirror-membrane/unit.js";
import * as simulatedMirrorWaveParameters from "../enemies/act3autochess/simulated-mirror-wave/parameters.js";
import * as simulatedMirrorWave from "../enemies/act3autochess/simulated-mirror-wave/unit.js";
import * as simulatedParasiteParameters from "../enemies/act1autochess/simulated-parasite/parameters.js";
import * as simulatedParasite from "../enemies/act1autochess/simulated-parasite/unit.js";
import * as simulatedRegenerationParameters from "../enemies/act1autochess/simulated-regeneration/parameters.js";
import * as simulatedRegeneration from "../enemies/act1autochess/simulated-regeneration/unit.js";
import * as simulatedShadowParameters from "../enemies/act3autochess/simulated-shadow/parameters.js";
import * as simulatedShadow from "../enemies/act3autochess/simulated-shadow/unit.js";
import * as simulatedSpineParameters from "../enemies/act1autochess/simulated-spine/parameters.js";
import * as simulatedSpine from "../enemies/act1autochess/simulated-spine/unit.js";
import * as simulatedThicketParameters from "../enemies/act3autochess/simulated-thicket/parameters.js";
import * as simulatedThicket from "../enemies/act3autochess/simulated-thicket/unit.js";
import * as sinfulChimeraParameters from "../enemies/main-14/sinful-chimera/parameters.js";
import * as sinfulChimera from "../enemies/main-14/sinful-chimera/unit.js";
import * as skullshattererParameters from "../enemies/initial/skullshatterer/parameters.js";
import * as skullshatterer from "../enemies/initial/skullshatterer/unit.js";
import * as snowChildParameters from "../enemies/act46side/snow-child/parameters.js";
import * as snowChild from "../enemies/act46side/snow-child/unit.js";
import * as sodaBottleParameters from "../enemies/act47side/soda-bottle/parameters.js";
import * as sodaBottle from "../enemies/act47side/soda-bottle/unit.js";
import * as soulVortexParameters from "../enemies/main-14/soul-vortex/parameters.js";
import * as soulVortex from "../enemies/main-14/soul-vortex/unit.js";
import * as spiritVeilParameters from "../enemies/main-14/spirit-veil/parameters.js";
import * as spiritVeil from "../enemies/main-14/spirit-veil/unit.js";
import * as taintedOriginiumSlugParameters from "../enemies/main-14/tainted-originium-slug/parameters.js";
import * as taintedOriginiumSlug from "../enemies/main-14/tainted-originium-slug/unit.js";
import * as temporarySoundEngineerParameters from "../enemies/act43side/temporary-sound-engineer/parameters.js";
import * as temporarySoundEngineer from "../enemies/act43side/temporary-sound-engineer/unit.js";
import * as testPowerArmorParameters from "../enemies/act19side/test-power-armor/parameters.js";
import * as testPowerArmor from "../enemies/act19side/test-power-armor/unit.js";
import * as theAvengerParameters from "../enemies/crisis-12/the-avenger/parameters.js";
import * as theAvenger from "../enemies/crisis-12/the-avenger/unit.js";
import * as tideCasterParameters from "../enemies/act12side/tide-caster/parameters.js";
import * as tideCaster from "../enemies/act12side/tide-caster/unit.js";
import * as tombstoneParameters from "../enemies/act12d6/tombstone/parameters.js";
import * as tombstone from "../enemies/act12d6/tombstone/unit.js";
import * as translationSubstrateParameters from "../enemies/main-15/translation-substrate/parameters.js";
import * as translationSubstrate from "../enemies/main-15/translation-substrate/unit.js";
import * as unicycleToyParameters from "../enemies/act35side/unicycle-toy/parameters.js";
import * as unicycleToy from "../enemies/act35side/unicycle-toy/unit.js";
import * as ursusRaiderParameters from "../enemies/main-08/ursus-raider/parameters.js";
import * as ursusRaider from "../enemies/main-08/ursus-raider/unit.js";
import * as villainParameters from "../enemies/act43side/villain/parameters.js";
import * as villain from "../enemies/act43side/villain/unit.js";
import * as wParameters from "../enemies/initial/w/parameters.js";
import * as w from "../enemies/initial/w/unit.js";
import * as waregeistLanternParameters from "../enemies/act15side/waregeist-lantern/parameters.js";
import * as waregeistLantern from "../enemies/act15side/waregeist-lantern/unit.js";
import * as waregeistMirrorParameters from "../enemies/act15side/waregeist-mirror/parameters.js";
import * as waregeistMirror from "../enemies/act15side/waregeist-mirror/unit.js";
import * as waregeistScrollParameters from "../enemies/act15side/waregeist-scroll/parameters.js";
import * as waregeistScroll from "../enemies/act15side/waregeist-scroll/unit.js";
import * as waregeistSealParameters from "../enemies/act15side/waregeist-seal/parameters.js";
import * as waregeistSeal from "../enemies/act15side/waregeist-seal/unit.js";
import * as waregeistSpearParameters from "../enemies/act15side/waregeist-spear/parameters.js";
import * as waregeistSpear from "../enemies/act15side/waregeist-spear/unit.js";
import * as waregeistTeapotParameters from "../enemies/act15side/waregeist-teapot/parameters.js";
import * as waregeistTeapot from "../enemies/act15side/waregeist-teapot/unit.js";
import * as waterNinjaParameters from "../enemies/act44side/water-ninja/parameters.js";
import * as waterNinja from "../enemies/act44side/water-ninja/unit.js";
import * as weepingBoyParameters from "../enemies/rogue-2/weeping-boy/parameters.js";
import * as weepingBoy from "../enemies/rogue-2/weeping-boy/unit.js";
import * as windInstrumentalistParameters from "../enemies/act29side/wind-instrumentalist/parameters.js";
import * as windInstrumentalist from "../enemies/act29side/wind-instrumentalist/unit.js";
import * as windListenerParameters from "../enemies/rogue-6/wind-listener/parameters.js";
import * as windListener from "../enemies/rogue-6/wind-listener/unit.js";
import * as witheredApostleParameters from "../enemies/main-12/withered-apostle/parameters.js";
import * as witheredApostle from "../enemies/main-12/withered-apostle/unit.js";
import * as yetiIcecleaverParameters from "../enemies/main-06/yeti-icecleaver/parameters.js";
import * as yetiIcecleaver from "../enemies/main-06/yeti-icecleaver/unit.js";
import * as yetiSquadronParameters from "../enemies/main-06/yeti-squadron/parameters.js";
import * as yetiSquadron from "../enemies/main-06/yeti-squadron/unit.js";
import * as yokaiParameters from "../enemies/initial/yokai/parameters.js";
import * as yokai from "../enemies/initial/yokai/unit.js";
import * as yuanZaiParameters from "../enemies/rogue-4/yuan-zai/parameters.js";
import * as yuanZai from "../enemies/rogue-4/yuan-zai/unit.js";
import * as yuechangchenParameters from "../enemies/act23side/yuechangchen/parameters.js";
import * as yuechangchen from "../enemies/act23side/yuechangchen/unit.js";
import * as zaaroParameters from "../enemies/act21side/zaaro/parameters.js";
import * as zaaro from "../enemies/act21side/zaaro/unit.js";
import type { EnemyResolver } from "./schedule.js";

export function readSpawnFacts(fields: JsonObject) {
    const notCountInTotal = fields.notCountInTotal;

    return {
        notCountInTotal:
            notCountInTotal === undefined
                ? false
                : boolean(notCountInTotal, "enemy notCountInTotal"),
        lifePointLoss: readLifePointLoss(fields),
    };
}

function createDefinition(data: EnemyData, lookup: Lookup): UnitDefinition {
    switch (data.id) {
        case aberrantBeastParameters.enemyId:
            return aberrantBeast.create(aberrantBeastParameters.resolve(data));

        case adventureSailorParameters.enemyId:
            return adventureSailor.create(adventureSailorParameters.resolve(data));

        case amateurPerformerParameters.enemyId:
            return amateurPerformer.create(amateurPerformerParameters.resolve(data));

        case arcGuardParameters.enemyId:
            return arcGuard.create(arcGuardParameters.resolve(data));

        case arcMirrorGuardParameters.enemyId:
        case arcMirrorGuardParameters.leaderId:
            return arcMirrorGuard.create(arcMirrorGuardParameters.resolve(data));

        case armorlessUnionCleanupSquadParameters.enemyId:
            return armorlessUnionCleanupSquad.create(
                armorlessUnionCleanupSquadParameters.resolve(data),
            );

        case artsMasterParameters.enemyId:
        case artsMasterParameters.advancedId:
            return artsMaster.create(artsMasterParameters.resolve(data));

        case auspiciousParrotParameters.enemyId:
            return auspiciousParrot.create(auspiciousParrotParameters.resolve(data));

        case avengerParameters.enemyId:
            return avenger.create(avengerParameters.resolve(data));

        case barrierDroneParameters.enemyId:
        case barrierDroneParameters.proId:
            return barrierDrone.create(barrierDroneParameters.resolve(data));

        case bigBobParameters.enemyId:
            return bigBob.create(bigBobParameters.resolve(data));

        case bigUglyThingParameters.enemyId:
            return bigUglyThing.create(bigUglyThingParameters.resolve(data));

        case blazingOriginiumSlugParameters.enemyId:
        case blazingOriginiumSlugParameters.flamingId:
            return blazingOriginiumSlug.create(blazingOriginiumSlugParameters.resolve(data));

        case boilbloodKnightParameters.enemyId:
            return boilbloodKnight.create(boilbloodKnightParameters.resolve(data));

        case boilingPointParameters.enemyId:
            return boilingPoint.create(boilingPointParameters.resolve(data));

        case bombtailParameters.enemyId:
            return bombtail.create(bombtailParameters.resolve(data));

        case boneSeaDrifterParameters.enemyId:
            return boneSeaDrifter.create(boneSeaDrifterParameters.resolve(data));

        case bountyHunterKnightParameters.enemyId:
            return bountyHunterKnight.create(bountyHunterKnightParameters.resolve(data));

        case boxerPrisonerParameters.enemyId:
            return boxerPrisoner.create(boxerPrisonerParameters.resolve(data));

        case bridgeBoatmanParameters.enemyId:
        case bridgeBoatmanParameters.veteranId:
            return bridgeBoatman.create(bridgeBoatmanParameters.resolve(data));

        case brinePeddlerParameters.enemyId:
            return brinePeddler.create(brinePeddlerParameters.resolve(data));

        case cabbageSeedParameters.enemyId:
            return cabbageSeed.create(cabbageSeedParameters.resolve(data));

        case carrionHoundParameters.enemyId:
        case carrionHoundParameters.proId:
            return carrionHound.create(carrionHoundParameters.resolve(data));

        case casterSpeedboatParameters.enemyId:
            return casterSpeedboat.create(casterSpeedboatParameters.resolve(data, lookup));

        case catapultParameters.enemyId:
        case catapultParameters.advancedId:
            return catapult.create(catapultParameters.resolve(data));

        case chillOriginiumSlugParameters.enemyId:
        case chillOriginiumSlugParameters.alphaId:
            return chillOriginiumSlug.create(chillOriginiumSlugParameters.resolve(data));

        case cityBreakerParameters.enemyId:
            return cityBreaker.create(cityBreakerParameters.resolve(data));

        case coalitionHoundParameters.enemyId:
            return coalitionHound.create(coalitionHoundParameters.resolve(data));

        case corruptedKnightsParameters.corruptedId:
        case corruptedKnightsParameters.witheredId:
            return corruptedKnights.create(corruptedKnightsParameters.resolve(data));

        case crossbowmanParameters.enemyId:
            return crossbowman.create(crossbowmanParameters.resolve(data));

        case crownslayerParameters.enemyId:
            return crownslayer.create(crownslayerParameters.resolve(data));

        case currentEnvoyParameters.enemyId:
            return currentEnvoy.create(currentEnvoyParameters.resolve(data));

        case dazzlingChefParameters.enemyId:
            return dazzlingChef.create(dazzlingChefParameters.resolve(data));

        case deepSeaSliderParameters.enemyId:
        case deepSeaSliderParameters.enrichedId:
            return deepSeaSlider.create(deepSeaSliderParameters.resolve(data));

        case defenseCrusherParameters.enemyId:
        case defenseCrusherParameters.advancedId:
            return defenseCrusher.create(defenseCrusherParameters.resolve(data));

        case defenseDroneParameters.enemyId:
            return defenseDrone.create(defenseDroneParameters.resolve(data));

        case degenbrecherParameters.enemyId:
            return degenbrecher.create(degenbrecherParameters.resolve(data));

        case delegationChampionParameters.enemyId:
            return delegationChampion.create(delegationChampionParameters.resolve(data));

        case delegationShieldbearerParameters.enemyId:
            return delegationShieldbearer.create(delegationShieldbearerParameters.resolve(data));

        case delegationSoldierParameters.enemyId:
        case delegationSoldierParameters.veteranId:
            return delegationSoldier.create(delegationSoldierParameters.resolve(data));

        case demonicBladeParameters.enemyId:
            return demonicBlade.create(demonicBladeParameters.resolve(data));

        case desperateBreadwinnerParameters.enemyId:
            return desperateBreadwinner.create(desperateBreadwinnerParameters.resolve(data));

        case diverParameters.enemyId:
            return diver.create(diverParameters.resolve(data));

        case docileArmedBurdenbeastParameters.enemyId:
            return docileArmedBurdenbeast.create(docileArmedBurdenbeastParameters.resolve(data));

        case dockSailorParameters.enemyId:
        case dockSailorParameters.advancedId:
            return dockSailor.create(dockSailorParameters.resolve(data));

        case domesticatedOriginiumSlugParameters.enemyId:
            return domesticatedOriginiumSlug.create(
                domesticatedOriginiumSlugParameters.resolve(data),
            );

        case dorFailureParameters.enemyId:
        case dorFailureParameters.alphaId:
            return dorFailure.create(dorFailureParameters.resolve(data));

        case dorReplicaParameters.enemyId:
            return dorReplica.create(dorReplicaParameters.resolve(data));

        case dublinnFlamechaserParameters.enemyId:
        case dublinnFlamechaserParameters.advancedId:
            return dublinnFlamechaser.create(dublinnFlamechaserParameters.resolve(data));

        case dublinnFlamechaserGuardParameters.enemyId:
            return dublinnFlamechaserGuard.create(dublinnFlamechaserGuardParameters.resolve(data));

        case dublinnGuardParameters.enemyId:
        case dublinnGuardParameters.proId:
            return dublinnGuard.create(dublinnGuardParameters.resolve(data));

        case dublinnHeavyDefenderParameters.enemyId:
        case dublinnHeavyDefenderParameters.leaderId:
            return dublinnHeavyDefender.create(dublinnHeavyDefenderParameters.resolve(data));

        case dublinnHoundParameters.enemyId:
        case dublinnHoundParameters.proId:
            return dublinnHound.create(dublinnHoundParameters.resolve(data));

        case dublinnPhalanxParameters.enemyId:
        case dublinnPhalanxParameters.proId:
            return dublinnPhalanx.create(dublinnPhalanxParameters.resolve(data));

        case dublinnScoutParameters.enemyId:
        case dublinnScoutParameters.leaderId:
            return dublinnScout.create(dublinnScoutParameters.resolve(data));

        case dublinnShadowCasterParameters.enemyId:
        case dublinnShadowCasterParameters.leaderId:
            return dublinnShadowCaster.create(dublinnShadowCasterParameters.resolve(data));

        case dublinnShadowbladeParameters.enemyId:
            return dublinnShadowblade.create(dublinnShadowbladeParameters.resolve(data));

        case duckLordParameters.enemyId:
        case duckLordParameters.bandId:
            return duckLord.create(duckLordParameters.resolve(data));

        case enragedPossessedLeaderParameters.enemyId:
            return enragedPossessedLeader.create(enragedPossessedLeaderParameters.resolve(data));

        case entangledVinesParameters.enemyId:
            return entangledVines.create(entangledVinesParameters.resolve(data));

        case fallenSnowpriestParameters.enemyId:
            return fallenSnowpriest.create(fallenSnowpriestParameters.resolve(data));

        case famigliaCleanerParameters.enemyId:
        case famigliaCleanerParameters.shadowId:
            return famigliaCleaner.create(famigliaCleanerParameters.resolve(data));

        case festivalBalloonParameters.enemyId:
            return festivalBalloon.create(festivalBalloonParameters.resolve(data));

        case festivalSaxophonistParameters.enemyId:
            return festivalSaxophonist.create(festivalSaxophonistParameters.resolve(data));

        case fieldArmyHeavyArtilleryParameters.enemyId:
            return fieldArmyHeavyArtillery.create(fieldArmyHeavyArtilleryParameters.resolve(data));

        case fieldArmyShieldguardParameters.enemyId:
            return fieldArmyShieldguard.create(fieldArmyShieldguardParameters.resolve(data));

        case flyingToasterParameters.enemyId:
            return flyingToaster.create(flyingToasterParameters.resolve(data));

        case focusingSoulRemnantParameters.enemyId:
        case focusingSoulRemnantParameters.proId:
            return focusingSoulRemnant.create(focusingSoulRemnantParameters.resolve(data));

        case forsakenParameters.enemyId:
            return forsaken.create(forsakenParameters.resolve(data));

        case freeParameters.enemyId:
            return free.create(freeParameters.resolve(data));

        case frontlinePusherParameters.enemyId:
            return frontlinePusher.create(frontlinePusherParameters.resolve(data));

        case frostDroneParameters.enemyId:
            return frostDrone.create(frostDroneParameters.resolve(data));

        case frostFeatherbeastParameters.enemyId:
            return frostFeatherbeast.create(frostFeatherbeastParameters.resolve(data));

        case ghostLeaderParameters.enemyId:
            return ghostLeader.create(ghostLeaderParameters.resolve(data));

        case gopnikParameters.enemyId:
        case gopnikParameters.enhancedId:
            return gopnik.create(gopnikParameters.resolve(data));

        case gravekeeperGargoyleParameters.enemyId:
        case gravekeeperGargoyleParameters.advancedId:
            return gravekeeperGargoyle.create(gravekeeperGargoyleParameters.resolve(data));

        case guerrillaShieldguardParameters.enemyId:
            return guerrillaShieldguard.create(guerrillaShieldguardParameters.resolve(data));

        case guiltyDesignerParameters.enemyId:
            return guiltyDesigner.create(guiltyDesignerParameters.resolve(data));

        case hardenedPrisonerParameters.enemyId:
            return hardenedPrisoner.create(hardenedPrisonerParameters.resolve(data));

        case heavyCrossbowRaiderParameters.enemyId:
            return heavyCrossbowRaider.create(heavyCrossbowRaiderParameters.resolve(data));

        case heavyDefenderParameters.enemyId:
        case heavyDefenderParameters.leaderId:
        case heavyDefenderParameters.centurionId:
            return heavyDefender.create(heavyDefenderParameters.resolve(data));

        case heavyScoutParameters.enemyId:
            return heavyScout.create(heavyScoutParameters.resolve(data));

        case houndParameters.enemyId:
        case houndParameters.proId:
            return hound.create(houndParameters.resolve(data));

        case icefieldArtsGuardParameters.enemyId:
        case icefieldArtsGuardParameters.proId:
            return icefieldArtsGuard.create(icefieldArtsGuardParameters.resolve(data));

        case ilionWoodenBurdenbeastParameters.enemyId:
            return ilionWoodenBurdenbeast.create(ilionWoodenBurdenbeastParameters.resolve(data));

        case imperialArmorParameters.enemyId:
            return imperialArmor.create(imperialArmorParameters.resolve(data));

        case imperialArtilleryParameters.enemyId:
        case imperialArtilleryParameters.advancedId:
            return imperialArtillery.create(imperialArtilleryParameters.resolve(data));

        case infantryParameters.enemyId:
            return infantry.create(infantryParameters.resolve(data));

        case infusedSlugParameters.enemyId:
            return infusedSlug.create(infusedSlugParameters.resolve(data));

        case infusedSoulHuskParameters.enemyId:
        case infusedSoulHuskParameters.proId:
            return infusedSoulHusk.create(infusedSoulHuskParameters.resolve(data));

        case invisibleCasterParameters.enemyId:
            return invisibleCaster.create(invisibleCasterParameters.resolve(data));

        case invisibleCrossbowmanParameters.enemyId:
        case invisibleCrossbowmanParameters.leaderId:
            return invisibleCrossbowman.create(invisibleCrossbowmanParameters.resolve(data));

        case ironLampstandParameters.enemyId:
            return ironLampstand.create(ironLampstandParameters.resolve(data));

        case jesseltonParameters.enemyId:
            return jesselton.create(jesseltonParameters.resolve(data));

        case jetCanisterParameters.enemyId:
        case jetCanisterParameters.advancedId:
            return jetCanister.create(jetCanisterParameters.resolve(data));

        case jetmanParameters.enemyId:
            return jetman.create(jetmanParameters.resolve(data));

        case juBeastParameters.enemyId:
            return juBeast.create(juBeastParameters.resolve(data));

        case laughingSpectatorParameters.enemyId:
            return laughingSpectator.create(laughingSpectatorParameters.resolve(data));

        case londiniumArtilleryParameters.enemyId:
            return londiniumArtillery.create(londiniumArtilleryParameters.resolve(data));

        case lookoutParameters.enemyId:
            return lookout.create(lookoutParameters.resolve(data));

        case lostColossusParameters.enemyId:
            return lostColossus.create(lostColossusParameters.resolve(data));

        case lurkerParameters.enemyId:
            return lurker.create(lurkerParameters.resolve(data));

        case makeshiftCatapultParameters.enemyId:
            return makeshiftCatapult.create(makeshiftCatapultParameters.resolve(data));

        case mateoGuardParameters.enemyId:
            return mateoGuard.create(mateoGuardParameters.resolve(data));

        case mealTerminalParameters.enemyId:
            return mealTerminal.create(mealTerminalParameters.resolve(data, lookup));

        case militaryHoundParameters.enemyId:
        case militaryHoundParameters.advancedId:
            return militaryHound.create(militaryHoundParameters.resolve(data));

        case mioParameters.enemyId:
            return mio.create(mioParameters.resolve(data));

        case mirrorEyeParameters.enemyId:
            return mirrorEye.create(mirrorEyeParameters.resolve(data));

        case mudrockColossusParameters.enemyId:
            return mudrockColossus.create(mudrockColossusParameters.resolve(data));

        case pathfinderBreakerParameters.enemyId:
            return pathfinderBreaker.create(pathfinderBreakerParameters.resolve(data));

        case pathfinderMessengerParameters.enemyId:
            return pathfinderMessenger.create(pathfinderMessengerParameters.resolve(data));

        case pathfinderSniperParameters.enemyId:
            return pathfinderSniper.create(pathfinderSniperParameters.resolve(data));

        case penitentChaliceParameters.enemyId:
            return penitentChalice.create(penitentChaliceParameters.resolve(data));

        case pompeiiParameters.enemyId:
            return pompeii.create(pompeiiParameters.resolve(data));

        case possessedHeavyDefenderParameters.enemyId:
            return possessedHeavyDefender.create(possessedHeavyDefenderParameters.resolve(data));

        case possessedSoldierParameters.enemyId:
            return possessedSoldier.create(possessedSoldierParameters.resolve(data));

        case prisonerParameters.enemyId:
        case prisonerParameters.experiencedId:
            return prisoner.create(prisonerParameters.resolve(data));

        case protagonistParameters.enemyId:
            return protagonist.create(protagonistParameters.resolve(data));

        case ragingBoarParameters.enemyId:
            return ragingBoar.create(ragingBoarParameters.resolve(data));

        case rampagingManeaterParameters.enemyId:
            return rampagingManeater.create(rampagingManeaterParameters.resolve(data));

        case rapidCrossbowmanParameters.enemyId:
        case rapidCrossbowmanParameters.advancedId:
            return rapidCrossbowman.create(rapidCrossbowmanParameters.resolve(data));

        case ratKingParameters.enemyId:
            return ratKing.create(ratKingParameters.resolve(data));

        case recidivistParameters.enemyId:
        case recidivistParameters.legendaryId:
            return recidivist.create(recidivistParameters.resolve(data));

        case recklessUnderlingParameters.enemyId:
            return recklessUnderling.create(recklessUnderlingParameters.resolve(data));

        case remnantDrummerParameters.enemyId:
        case remnantDrummerParameters.proId:
            return remnantDrummer.create(remnantDrummerParameters.resolve(data));

        case remnantHornistParameters.enemyId:
        case remnantHornistParameters.proId:
            return remnantHornist.create(remnantHornistParameters.resolve(data));

        case repairAssistantParameters.enemyId:
            return repairAssistant.create(repairAssistantParameters.resolve(data));

        case reverberationParameters.enemyId:
            return reverberation.create(reverberationParameters.resolve(data));

        case rhineDefenseMemberParameters.enemyId:
            return rhineDefenseMember.create(rhineDefenseMemberParameters.resolve(data));

        case sanctuarySwordsmanParameters.enemyId:
            return sanctuarySwordsman.create(sanctuarySwordsmanParameters.resolve(data));

        case sanktaEyeParameters.enemyId:
            return sanktaEye.create(sanktaEyeParameters.resolve(data));

        case sanktaLeviathanParameters.enemyId:
            return sanktaLeviathan.create(sanktaLeviathanParameters.resolve(data));

        case sanktaWingParameters.enemyId:
            return sanktaWing.create(sanktaWingParameters.resolve(data));

        case sarkazBloodlineArtisanParameters.enemyId:
        case sarkazBloodlineArtisanParameters.advancedId:
            return sarkazBloodlineArtisan.create(
                sarkazBloodlineArtisanParameters.resolve(data, lookup),
            );

        case sarkazBloodlineBombardierParameters.enemyId:
        case sarkazBloodlineBombardierParameters.advancedId:
            return sarkazBloodlineBombardier.create(
                sarkazBloodlineBombardierParameters.resolve(data, lookup),
            );

        case sarkazBloodlineChainCasterParameters.enemyId:
        case sarkazBloodlineChainCasterParameters.advancedId:
            return sarkazBloodlineChainCaster.create(
                sarkazBloodlineChainCasterParameters.resolve(data, lookup),
            );

        case sarkazBloodlineHatredParameters.enemyId:
        case sarkazBloodlineHatredParameters.advancedId:
            return sarkazBloodlineHatred.create(
                sarkazBloodlineHatredParameters.resolve(data, lookup),
            );

        case sarkazBloodlineParasiteParameters.enemyId:
            return sarkazBloodlineParasite.create(
                sarkazBloodlineParasiteParameters.resolve(data, lookup),
            );

        case sarkazBloodlinePunisherParameters.enemyId:
        case sarkazBloodlinePunisherParameters.advancedId:
            return sarkazBloodlinePunisher.create(
                sarkazBloodlinePunisherParameters.resolve(data, lookup),
            );

        case sarkazBloodlineWarriorParameters.enemyId:
        case sarkazBloodlineWarriorParameters.advancedId:
            return sarkazBloodlineWarrior.create(
                sarkazBloodlineWarriorParameters.resolve(data, lookup),
            );

        case sarkazBoneGuardLeaderParameters.enemyId:
            return sarkazBoneGuardLeader.create(
                sarkazBoneGuardLeaderParameters.resolve(data, lookup),
            );

        case sarkazCenturionParameters.enemyId:
            return sarkazCenturion.create(sarkazCenturionParameters.resolve(data));

        case sarkazDecayedVanguardParameters.enemyId:
        case sarkazDecayedVanguardParameters.proId:
            return sarkazDecayedVanguard.create(sarkazDecayedVanguardParameters.resolve(data));

        case sarkazGreatswordsmanParameters.enemyId:
        case sarkazGreatswordsmanParameters.leaderId:
            return sarkazGreatswordsman.create(sarkazGreatswordsmanParameters.resolve(data));

        case sarkazLancerParameters.enemyId:
            return sarkazLancer.create(sarkazLancerParameters.resolve(data));

        case sarkazParadoxBruteParameters.enemyId:
            return sarkazParadoxBrute.create(sarkazParadoxBruteParameters.resolve(data));

        case sarkazRoyalCasterParameters.enemyId:
            return sarkazRoyalCaster.create(sarkazRoyalCasterParameters.resolve(data));

        case sarkazRoyalWarriorParameters.enemyId:
        case sarkazRoyalWarriorParameters.eliteId:
            return sarkazRoyalWarrior.create(sarkazRoyalWarriorParameters.resolve(data));

        case sarkazSupplyCartParameters.enemyId:
        case sarkazSupplyCartParameters.proId:
            return sarkazSupplyCart.create(sarkazSupplyCartParameters.resolve(data));

        case sarkazSwordsmanParameters.enemyId:
            return sarkazSwordsman.create(sarkazSwordsmanParameters.resolve(data));

        case sarkazWitheredTankParameters.enemyId:
        case sarkazWitheredTankParameters.proId:
            return sarkazWitheredTank.create(sarkazWitheredTankParameters.resolve(data));

        case sarkazWitheredWarriorParameters.enemyId:
        case sarkazWitheredWarriorParameters.proId:
            return sarkazWitheredWarrior.create(sarkazWitheredWarriorParameters.resolve(data));

        case scorchingVineParameters.enemyId:
            return scorchingVine.create(scorchingVineParameters.resolve(data));

        case seaSkimmerParameters.enemyId:
            return seaSkimmer.create(seaSkimmerParameters.resolve(data));

        case seabornPredatorParameters.enemyId:
        case seabornPredatorParameters.iridescentId:
            return seabornPredator.create(seabornPredatorParameters.resolve(data));

        case mutantGiantRockSpiderParameters.enemyId:
        case mutantGiantRockSpiderParameters.alphaId:
            return mutantGiantRockSpider.create(
                mutantGiantRockSpiderParameters.resolve(data, lookup),
            );

        case mutantRockSpiderParameters.enemyId:
        case mutantRockSpiderParameters.alphaId:
            return mutantRockSpider.create(mutantRockSpiderParameters.resolve(data, lookup));

        case mutantSandBeastParameters.enemyId:
        case mutantSandBeastParameters.alphaId:
            return mutantSandBeast.create(mutantSandBeastParameters.resolve(data, lookup));

        case netherseaSwarmcallerParameters.enemyId:
        case netherseaSwarmcallerParameters.proId:
            return netherseaSwarmcaller.create(netherseaSwarmcallerParameters.resolve(data));

        case newbornBloodlineParameters.enemyId:
            return newbornBloodline.create(newbornBloodlineParameters.resolve(data, lookup));

        case novicePriestParameters.enemyId:
            return novicePriest.create(novicePriestParameters.resolve(data));

        case nucleusBreederParameters.enemyId:
        case nucleusBreederParameters.iridescentId:
            return nucleusBreeder.create(nucleusBreederParameters.resolve(data, lookup));

        case nucleusBroodlingParameters.enemyId:
        case nucleusBroodlingParameters.proId:
            return nucleusBroodling.create(nucleusBroodlingParameters.resolve(data));

        case nucleusCollectorParameters.enemyId:
        case nucleusCollectorParameters.iridescentId:
            return nucleusCollector.create(nucleusCollectorParameters.resolve(data, lookup));

        case nucleusDrifterParameters.enemyId:
            return nucleusDrifter.create(nucleusDrifterParameters.resolve(data));

        case slugParameters.enemyId:
            return slug.create(slugParameters.resolve(data));

        case shanhaiLeaderParameters.enemyId:
        case shanhaiLeaderParameters.proId:
            return shanhaiLeader.create(shanhaiLeaderParameters.resolve(data));

        case sharphelmKnightParameters.enemyId:
        case sharphelmKnightParameters.captainId:
            return sharphelmKnight.create(sharphelmKnightParameters.resolve(data));

        case simulatedBlackCloudParameters.enemyId:
            return simulatedBlackCloud.create(simulatedBlackCloudParameters.resolve(data));

        case simulatedCorrosionParameters.enemyId:
            return simulatedCorrosion.create(simulatedCorrosionParameters.resolve(data));

        case simulatedMirrorMembraneParameters.enemyId:
            return simulatedMirrorMembrane.create(simulatedMirrorMembraneParameters.resolve(data));

        case simulatedMirrorWaveParameters.enemyId:
            return simulatedMirrorWave.create(simulatedMirrorWaveParameters.resolve(data));

        case simulatedParasiteParameters.enemyId:
            return simulatedParasite.create(simulatedParasiteParameters.resolve(data));

        case simulatedRegenerationParameters.enemyId:
            return simulatedRegeneration.create(simulatedRegenerationParameters.resolve(data));

        case simulatedShadowParameters.enemyId:
            return simulatedShadow.create(simulatedShadowParameters.resolve(data));

        case simulatedSpineParameters.enemyId:
            return simulatedSpine.create(simulatedSpineParameters.resolve(data));

        case simulatedThicketParameters.enemyId:
            return simulatedThicket.create(simulatedThicketParameters.resolve(data));

        case sinfulChimeraParameters.enemyId:
        case sinfulChimeraParameters.proId:
            return sinfulChimera.create(sinfulChimeraParameters.resolve(data));

        case skullshattererParameters.enemyId:
            return skullshatterer.create(skullshattererParameters.resolve(data));

        case snowChildParameters.enemyId:
            return snowChild.create(snowChildParameters.resolve(data));

        case sodaBottleParameters.enemyId:
            return sodaBottle.create(sodaBottleParameters.resolve(data));

        case soulVortexParameters.enemyId:
            return soulVortex.create(soulVortexParameters.resolve(data));

        case spiritVeilParameters.enemyId:
            return spiritVeil.create(spiritVeilParameters.resolve(data));

        case taintedOriginiumSlugParameters.enemyId:
            return taintedOriginiumSlug.create(taintedOriginiumSlugParameters.resolve(data));

        case temporarySoundEngineerParameters.enemyId:
            return temporarySoundEngineer.create(temporarySoundEngineerParameters.resolve(data));

        case testPowerArmorParameters.enemyId:
            return testPowerArmor.create(testPowerArmorParameters.resolve(data));

        case theAvengerParameters.enemyId:
            return theAvenger.create(theAvengerParameters.resolve(data));

        case tideCasterParameters.enemyId:
        case tideCasterParameters.proId:
            return tideCaster.create(tideCasterParameters.resolve(data));

        case tombstoneParameters.enemyId:
            return tombstone.create(tombstoneParameters.resolve(data));

        case translationSubstrateParameters.enemyId:
            return translationSubstrate.create(translationSubstrateParameters.resolve(data));

        case unicycleToyParameters.enemyId:
            return unicycleToy.create(unicycleToyParameters.resolve(data));

        case ursusRaiderParameters.enemyId:
            return ursusRaider.create(ursusRaiderParameters.resolve(data));

        case villainParameters.enemyId:
            return villain.create(villainParameters.resolve(data));

        case wParameters.enemyId:
            return w.create(wParameters.resolve(data));

        case waregeistLanternParameters.enemyId:
        case waregeistLanternParameters.advancedId:
            return waregeistLantern.create(waregeistLanternParameters.resolve(data, lookup));

        case waregeistMirrorParameters.enemyId:
            return waregeistMirror.create(waregeistMirrorParameters.resolve(data, lookup));

        case waregeistScrollParameters.enemyId:
        case waregeistScrollParameters.advancedId:
            return waregeistScroll.create(waregeistScrollParameters.resolve(data, lookup));

        case waregeistSealParameters.enemyId:
        case waregeistSealParameters.advancedId:
            return waregeistSeal.create(waregeistSealParameters.resolve(data, lookup));

        case waregeistSpearParameters.enemyId:
        case waregeistSpearParameters.advancedId:
            return waregeistSpear.create(waregeistSpearParameters.resolve(data, lookup));

        case waregeistTeapotParameters.enemyId:
        case waregeistTeapotParameters.advancedId:
            return waregeistTeapot.create(waregeistTeapotParameters.resolve(data, lookup));

        case waterNinjaParameters.enemyId:
            return waterNinja.create(waterNinjaParameters.resolve(data));

        case weepingBoyParameters.enemyId:
        case weepingBoyParameters.proId:
            return weepingBoy.create(weepingBoyParameters.resolve(data));

        case windInstrumentalistParameters.enemyId:
        case windInstrumentalistParameters.witchKingId:
            return windInstrumentalist.create(windInstrumentalistParameters.resolve(data));

        case windListenerParameters.enemyId:
            return windListener.create(windListenerParameters.resolve(data));

        case witheredApostleParameters.enemyId:
            return witheredApostle.create(witheredApostleParameters.resolve(data, lookup));

        case yetiIcecleaverParameters.enemyId:
            return yetiIcecleaver.create(yetiIcecleaverParameters.resolve(data));

        case yetiSquadronParameters.enemyId:
            return yetiSquadron.create(yetiSquadronParameters.resolve(data));

        case yokaiParameters.enemyId:
        case yokaiParameters.mk2Id:
        case yokaiParameters.eliteId:
            return yokai.create(yokaiParameters.resolve(data));

        case yuanZaiParameters.enemyId:
        case yuanZaiParameters.proId:
            return yuanZai.create(yuanZaiParameters.resolve(data));

        case yuechangchenParameters.enemyId:
            return yuechangchen.create(yuechangchenParameters.resolve(data));

        case zaaroParameters.enemyId:
            return zaaro.create(zaaroParameters.resolve(data));

        default:
            throw new RangeError(`unsupported enemy content ${data.id}`);
    }
}

export function createEnemyResolver(database: ReadonlyMap<string, JsonObject>): EnemyResolver {
    function record(id: string): JsonObject {
        const raw = database.get(id);
        if (raw === undefined) {
            throw new RangeError(`missing enemy database record ${id}`);
        }

        if (raw.Key !== id) {
            throw new TypeError(`enemy database record does not match requested ID ${id}`);
        }

        return raw;
    }

    const lookup: Lookup = (id) => selectEnemyData(record(id), 0);

    return ({ id, level, overwrittenData }) => {
        const data = selectEnemyData(record(id), level, overwrittenData);

        return { definition: createDefinition(data, lookup), ...readSpawnFacts(data.fields) };
    };
}
