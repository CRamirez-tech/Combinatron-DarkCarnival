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

        // Verify base Dota 2 shop recipe (Crystalys = Claymore + Blades of Attack + 200g recipe)
        $crystalys = $service->getItemDetail('item_lesser_crit');
        $this->assertNotNull($crystalys);
        $this->assertSame('base', $crystalys['recipe']['origin']);
        $this->assertSame(200, $crystalys['recipe']['cost']);
        $this->assertSame(2000, $crystalys['totalCost']);
        $crystalysParts = array_column($crystalys['recipe']['paths'][0], 'id');
        $this->assertSame(['item_claymore', 'item_blades_of_attack'], $crystalysParts);

        // Verify combination finder with duplicate components (2x Bracer -> Vambrace)
        $matches = $service->findCombinationsByComponents(['item_bracer', 'item_bracer']);
        $this->assertGreaterThan(0, $matches['complete']);
        $readyIds = array_map(
            static fn (array $row): string => $row['item']['id'],
            array_filter($matches['results'], static fn (array $row): bool => $row['match']['complete'])
        );
        $this->assertContains('item_dc_vambrace', $readyIds);

        // Verify combination finder for purchasable Dota 2 recipe (Claymore + Blades of Attack -> Crystalys)
        $critMatches = $service->findCombinationsByComponents(['item_claymore', 'item_blades_of_attack']);
        $critReadyIds = array_map(
            static fn (array $row): string => $row['item']['id'],
            array_filter($critMatches['results'], static fn (array $row): bool => $row['match']['complete'])
        );
        $this->assertContains('item_lesser_crit', $critReadyIds);

        $service->clearCache();
    }
}
