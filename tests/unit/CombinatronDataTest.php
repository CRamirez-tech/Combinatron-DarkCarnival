<?php

use App\Libraries\GameDataService;
use App\Libraries\VdfParser;
use CodeIgniter\Test\CIUnitTestCase;

/**
 * @internal
 */
final class CombinatronDataTest extends CIUnitTestCase
{
    public function testVdfParserParsesNestedBlocksAndComments(): void
    {
        $sample = <<<'VDF'
#base "ignored.txt"
"DOTAAbilities"
{
    //====================================
    // Sample Item
    //====================================
    "item_sample"
    {
        "ItemCost"      "1200"
        "AbilityValues"
        {
            "bonus_damage"  "25"
            "radius"
            {
                "value"                     "300"
                "affected_by_aoe_increase"  "1"
            }
        }
    }
}
VDF;

        $parser = new VdfParser();
        $parsed = $parser->parse($sample);

        $this->assertArrayHasKey('DOTAAbilities', $parsed);
        $item = $parsed['DOTAAbilities']['item_sample'];
        $this->assertSame('1200', $item['ItemCost']);
        $this->assertSame('Sample Item', $item['__comment']);
        $this->assertSame('300', $item['AbilityValues']['radius']['value']);
    }

    public function testCatalogLoadsExtraidoFilesAndLinksRecipes(): void
    {
        $service = new GameDataService(
            ROOTPATH . 'extraido',
            WRITEPATH . 'cache' . DIRECTORY_SEPARATOR . 'test_combinatron_catalog.json'
        );

        $catalog = $service->getCatalog(true);

        $this->assertGreaterThan(40, $catalog['summary']['craftableRecipes']);
        $this->assertSame(178, $catalog['summary']['totalRelics']);
        $this->assertSame(29, $catalog['summary']['totalHeroes']);
        $this->assertGreaterThan(750, $catalog['summary']['totalAffixes']);

        // Verify multi-path recipe (Trident has 4 build paths)
        $trident = $service->getItemDetail('item_dc_trident');
        $this->assertNotNull($trident);
        $this->assertCount(4, $trident['recipe']['paths']);

        // Verify Dota 2 Base catalog separation (items, recipes, neutrals, 120+ heroes)
        $this->assertArrayHasKey('dota2', $catalog);
        $this->assertGreaterThan(100, $catalog['dota2']['summary']['craftableRecipes']);
        $this->assertGreaterThan(150, $catalog['dota2']['summary']['totalNeutrals']);
        $this->assertGreaterThan(120, $catalog['dota2']['summary']['totalHeroes']);

        // Verify Crystalys has its base Dota 2 recipe in dota2 game, but NOT in dark_carnival
        $crystalysDota = $service->getItemDetail('item_lesser_crit', 'dota2');
        $this->assertNotNull($crystalysDota);
        $this->assertSame('base', $crystalysDota['recipe']['origin']);
        $this->assertSame(200, $crystalysDota['recipe']['cost']);
        $this->assertSame(2000, $crystalysDota['totalCost']);
        $crystalysParts = array_column($crystalysDota['recipe']['paths'][0], 'id');
        $this->assertSame(['item_claymore', 'item_blades_of_attack'], $crystalysParts);

        $crystalysDc = $service->getItemDetail('item_lesser_crit', 'dark_carnival');
        $this->assertNotNull($crystalysDc);
        $this->assertNull($crystalysDc['recipe']);

        // Verify Unwavering Condition exists in Dark Carnival
        $unwavering = $service->getItemDetail('item_dark_carnival_unwavering_condition', 'dark_carnival');
        $this->assertNotNull($unwavering);
        $this->assertTrue($unwavering['activeInEvent']);

        // Verify combination finder with duplicate components in Dark Carnival (2x Bracer -> Vambrace)
        $matches = $service->findCombinationsByComponents(['item_bracer', 'item_bracer'], 'dark_carnival');
        $this->assertGreaterThan(0, $matches['complete']);
        $readyIds = array_map(
            static fn (array $row): string => $row['item']['id'],
            array_filter($matches['results'], static fn (array $row): bool => $row['match']['complete'])
        );
        $this->assertContains('item_dc_vambrace', $readyIds);

        // Verify combination finder for Dota 2 base recipe (Claymore + Blades of Attack -> Crystalys)
        $critMatches = $service->findCombinationsByComponents(['item_claymore', 'item_blades_of_attack'], 'dota2');
        $critReadyIds = array_map(
            static fn (array $row): string => $row['item']['id'],
            array_filter($critMatches['results'], static fn (array $row): bool => $row['match']['complete'])
        );
        $this->assertContains('item_lesser_crit', $critReadyIds);

        $service->clearCache();
    }
}
