# Quellen und Lizenzen

Automatisch erzeugt mit `node tools/credits.mjs`. Alles, was hier nicht steht (Figuren, Leveldesign, Schilder, Effekte, Story), ist für dieses Spiel selbst erstellt.

## Kurzfassung

| Was | Quelle | Lizenz | Pflichten |
|---|---|---|---|
| Foto-Oberflächen, Umgebungsbilder, 3D-Modelle | [Poly Haven](https://polyhaven.com/license) | CC0 | keine; Nennung freiwillig. Nicht als eigenes Werk ausgeben. |
| Einzelne Oberflächen und Schmutzmasken | [ambientCG](https://ambientcg.com/) | CC0 | keine |
| 148 Geräusche und Musikstücke, 180 Sprachaufnahmen | [ElevenLabs](https://elevenlabs.io) (Gratis-Konto) | Nutzungsbedingungen des Gratis-Kontos | **nur nichtkommerziell**, bei Veröffentlichung „elevenlabs.io“ im Titel nennen ([Hilfeseite](https://help.elevenlabs.io/hc/en-us/articles/13313564601361)) |
| 3D-Engine | [three.js](https://threejs.org) | MIT | Lizenzhinweis bleibt im Code |
| Windows-Programm: Hülle mit eingebautem Browser | [Electron 45.8.2](https://github.com/electron/electron/releases/tag/v45.8.2), darin Chromium, Node.js und FFmpeg (26.12.2026) | MIT, Chromium-Teile unter eigenen freien Lizenzen | Lizenztexte liegen dem Programm bei (Ordner `LIZENZEN`) |
| Windows-Installer | [NSIS 3.09](https://nsis.sourceforge.io) | zlib | keine |
| Programmsymbol und Bild im Installer (`windows/`) | eigene Bilder aus dem Spiel, 26.12.2026 | – | keine |

Für einen Verkauf des Spiels bräuchte es ein bezahltes ElevenLabs-Konto oder andere Töne; Texturen und Modelle dürfen auch verkauft werden.

## Oberflächen, Umgebungsbilder, Masken (35)

| Datei | Quelle | Lizenz | Datum |
|---|---|---|---|
| assets/tex/vinyl_c.webp, vinyl_n.webp | Poly Haven: [grey_tiles](https://polyhaven.com/a/grey_tiles) | CC0 | 24./25.12.2026 |
| assets/tex/tilefloor_c.webp, tilefloor_n.webp | Poly Haven: [granite_tile_04](https://polyhaven.com/a/granite_tile_04) | CC0 | 24./25.12.2026 |
| assets/tex/tiledirty_c.webp, tiledirty_n.webp | Poly Haven: [worn_tile_floor](https://polyhaven.com/a/worn_tile_floor) | CC0 | 24./25.12.2026 |
| assets/tex/tilewhite_c.webp, tilewhite_n.webp | ambientCG: [Tiles107](https://ambientcg.com/a/Tiles107) | CC0 | 24./25.12.2026 |
| assets/tex/metro_c.webp, metro_n.webp | ambientCG: [Tiles032](https://ambientcg.com/a/Tiles032) | CC0 | 24./25.12.2026 |
| assets/tex/ceiling_c.webp, ceiling_n.webp | ambientCG: [OfficeCeiling001](https://ambientcg.com/a/OfficeCeiling001) | CC0 | 24./25.12.2026 |
| assets/tex/paint_c.webp, paint_n.webp | ambientCG: [PaintedPlaster017](https://ambientcg.com/a/PaintedPlaster017) | CC0 | 24./25.12.2026 |
| assets/tex/peel_c.webp, peel_n.webp | ambientCG: [PaintedPlaster006](https://ambientcg.com/a/PaintedPlaster006) | CC0 | 24./25.12.2026 |
| assets/tex/conc_c.webp, conc_n.webp | Poly Haven: [concrete_wall_008](https://polyhaven.com/a/concrete_wall_008) | CC0 | 24./25.12.2026 |
| assets/tex/concform_c.webp, concform_n.webp | Poly Haven: [concrete_wall_004](https://polyhaven.com/a/concrete_wall_004) | CC0 | 24./25.12.2026 |
| assets/tex/concrust_c.webp, concrust_n.webp | Poly Haven: [concrete_wall_006](https://polyhaven.com/a/concrete_wall_006) | CC0 | 24./25.12.2026 |
| assets/tex/concfloor_c.webp, concfloor_n.webp | Poly Haven: [garage_floor](https://polyhaven.com/a/garage_floor) | CC0 | 24./25.12.2026 |
| assets/tex/concdirty_c.webp, concdirty_n.webp | Poly Haven: [dirty_concrete](https://polyhaven.com/a/dirty_concrete) | CC0 | 24./25.12.2026 |
| assets/tex/ballast_c.webp, ballast_n.webp | ambientCG: [Gravel022](https://ambientcg.com/a/Gravel022) | CC0 | 24./25.12.2026 |
| assets/tex/asphalt_c.webp, asphalt_n.webp | Poly Haven: [asphalt_02](https://polyhaven.com/a/asphalt_02) | CC0 | 24./25.12.2026 |
| assets/tex/pavers_c.webp, pavers_n.webp | Poly Haven: [concrete_pavers](https://polyhaven.com/a/concrete_pavers) | CC0 | 24./25.12.2026 |
| assets/tex/brick_c.webp, brick_n.webp | Poly Haven: [red_brick_03](https://polyhaven.com/a/red_brick_03) | CC0 | 24./25.12.2026 |
| assets/tex/wornwall_c.webp, wornwall_n.webp | Poly Haven: [worn_plaster_wall](https://polyhaven.com/a/worn_plaster_wall) | CC0 | 24./25.12.2026 |
| assets/tex/terrazzo_c.webp, terrazzo_n.webp | ambientCG: [Terrazzo001](https://ambientcg.com/a/Terrazzo001) | CC0 | 24./25.12.2026 |
| assets/tex/parquet_c.webp, parquet_n.webp | Poly Haven: [herringbone_parquet](https://polyhaven.com/a/herringbone_parquet) | CC0 | 24./25.12.2026 |
| assets/tex/roofing_c.webp, roofing_n.webp | Poly Haven: [tarred_gravel](https://polyhaven.com/a/tarred_gravel) | CC0 | 24./25.12.2026 |
| assets/tex/oldpaper_c.webp, oldpaper_n.webp | Poly Haven: [decrepit_wallpaper](https://polyhaven.com/a/decrepit_wallpaper) | CC0 | 24./25.12.2026 |
| assets/tex/woodfine_c.webp, woodfine_n.webp | Poly Haven: [fine_grained_wood](https://polyhaven.com/a/fine_grained_wood) | CC0 | 24./25.12.2026 |
| assets/tex/plywood_c.webp, plywood_n.webp | Poly Haven: [plywood](https://polyhaven.com/a/plywood) | CC0 | 24./25.12.2026 |
| assets/tex/chips_c.webp, chips_n.webp | ambientCG: [PaintedMetal012](https://ambientcg.com/a/PaintedMetal012) | CC0 | 24./25.12.2026 |
| assets/tex/rust_c.webp, rust_n.webp | Poly Haven: [rusty_metal_04](https://polyhaven.com/a/rusty_metal_04) | CC0 | 24./25.12.2026 |
| assets/tex/shutter_c.webp, shutter_n.webp | Poly Haven: [painted_metal_shutter](https://polyhaven.com/a/painted_metal_shutter) | CC0 | 24./25.12.2026 |
| assets/tex/linen_c.webp, linen_n.webp | Poly Haven: [rough_linen](https://polyhaven.com/a/rough_linen) | CC0 | 24./25.12.2026 |
| assets/tex/leather_c.webp, leather_n.webp | Poly Haven: [brown_leather](https://polyhaven.com/a/brown_leather) | CC0 | 24./25.12.2026 |
| assets/tex/env_klinik.webp | Poly Haven: [hospital_room](https://polyhaven.com/a/hospital_room) | CC0 | 24./25.12.2026 |
| assets/tex/env_keller.webp | Poly Haven: [debris_basement_corridor](https://polyhaven.com/a/debris_basement_corridor) | CC0 | 24./25.12.2026 |
| assets/tex/env_garage.webp | Poly Haven: [parking_garage](https://polyhaven.com/a/parking_garage) | CC0 | 24./25.12.2026 |
| assets/tex/env_nacht.webp | Poly Haven: [cobblestone_street_night](https://polyhaven.com/a/cobblestone_street_night) | CC0 | 24./25.12.2026 |
| assets/tex/mask_world.webp | ambientCG: [Leaking001](https://ambientcg.com/a/Leaking001), [Leaking005](https://ambientcg.com/a/Leaking005), [Leaking009](https://ambientcg.com/a/Leaking009) | CC0 | 24./25.12.2026 |
| assets/tex/mask_prop.webp | ambientCG: [SurfaceImperfections016](https://ambientcg.com/a/SurfaceImperfections016), [SurfaceImperfections001](https://ambientcg.com/a/SurfaceImperfections001), [Scratches003](https://ambientcg.com/a/Scratches003), [Scratches005](https://ambientcg.com/a/Scratches005), [Fingerprints002](https://ambientcg.com/a/Fingerprints002) | CC0 | 24./25.12.2026 |

## 3D-Modelle (85)

| Datei | Quelle | Lizenz | Datum |
|---|---|---|---|
| bedframe (assets/models.bin, assets/tex/m_bedframe_*.webp) | Poly Haven: [old_bed_frame](https://polyhaven.com/a/old_bed_frame) | CC0 | 24./25.12.2026 |
| desk (assets/models.bin, assets/tex/m_desk_*.webp) | Poly Haven: [metal_office_desk](https://polyhaven.com/a/metal_office_desk) | CC0 | 24./25.12.2026 |
| schoolchair (assets/models.bin, assets/tex/m_schoolchair_*.webp) | Poly Haven: [SchoolChair_01](https://polyhaven.com/a/SchoolChair_01) | CC0 | 24./25.12.2026 |
| monobloc (assets/models.bin, assets/tex/m_monobloc_*.webp) | Poly Haven: [plastic_monobloc_chair_01](https://polyhaven.com/a/plastic_monobloc_chair_01) | CC0 | 24./25.12.2026 |
| drawers (assets/models.bin, assets/tex/m_drawers_*.webp) | Poly Haven: [drawer_cabinet](https://polyhaven.com/a/drawer_cabinet) | CC0 | 24./25.12.2026 |
| steelshelf (assets/models.bin, assets/tex/m_steelshelf_*.webp) | Poly Haven: [steel_frame_shelves_03](https://polyhaven.com/a/steel_frame_shelves_03) | CC0 | 24./25.12.2026 |
| toolcart (assets/models.bin, assets/tex/m_toolcart_*.webp) | Poly Haven: [tool_cart](https://polyhaven.com/a/tool_cart) | CC0 | 24./25.12.2026 |
| storagecart (assets/models.bin, assets/tex/m_storagecart_*.webp) | Poly Haven: [industrial_storage_cart](https://polyhaven.com/a/industrial_storage_cart) | CC0 | 24./25.12.2026 |
| wheelchair (assets/models.bin, assets/tex/m_wheelchair_*.webp) | Poly Haven: [wheelchair_01](https://polyhaven.com/a/wheelchair_01) | CC0 | 24./25.12.2026 |
| extinguisher (assets/models.bin, assets/tex/m_extinguisher_*.webp) | Poly Haven: [korean_fire_extinguisher_01](https://polyhaven.com/a/korean_fire_extinguisher_01) | CC0 | 24./25.12.2026 |
| trashcan (assets/models.bin, assets/tex/m_trashcan_*.webp) | Poly Haven: [metal_trash_can](https://polyhaven.com/a/metal_trash_can) | CC0 | 24./25.12.2026 |
| microscope (assets/models.bin, assets/tex/m_microscope_*.webp) | Poly Haven: [industrial_microscope](https://polyhaven.com/a/industrial_microscope) | CC0 | 24./25.12.2026 |
| medbox (assets/models.bin, assets/tex/m_medbox_*.webp) | Poly Haven: [medical_box](https://polyhaven.com/a/medical_box) | CC0 | 24./25.12.2026 |
| tvold (assets/models.bin, assets/tex/m_tvold_*.webp) | Poly Haven: [Television_01](https://polyhaven.com/a/Television_01) | CC0 | 24./25.12.2026 |
| tvold2 (assets/models.bin, assets/tex/m_tvold2_*.webp) | Poly Haven: [television_02](https://polyhaven.com/a/television_02) | CC0 | 24./25.12.2026 |
| clock (assets/models.bin, assets/tex/m_clock_*.webp) | Poly Haven: [wall_clock](https://polyhaven.com/a/wall_clock) | CC0 | 24./25.12.2026 |
| crutches (assets/models.bin, assets/tex/m_crutches_*.webp) | Poly Haven: [vintage_crutches_01](https://polyhaven.com/a/vintage_crutches_01) | CC0 | 24./25.12.2026 |
| stool (assets/models.bin, assets/tex/m_stool_*.webp) | Poly Haven: [metal_stool_02](https://polyhaven.com/a/metal_stool_02) | CC0 | 24./25.12.2026 |
| clipboard (assets/models.bin, assets/tex/m_clipboard_*.webp) | Poly Haven: [clipboard](https://polyhaven.com/a/clipboard) | CC0 | 24./25.12.2026 |
| plant1 (assets/models.bin, assets/tex/m_plant1_*.webp) | Poly Haven: [potted_plant_04](https://polyhaven.com/a/potted_plant_04) | CC0 | 24./25.12.2026 |
| plant2 (assets/models.bin, assets/tex/m_plant2_*.webp) | Poly Haven: [anthurium_botany_01](https://polyhaven.com/a/anthurium_botany_01) | CC0 | 24./25.12.2026 |
| plant3 (assets/models.bin, assets/tex/m_plant3_*.webp) | Poly Haven: [calathea_orbifolia_01](https://polyhaven.com/a/calathea_orbifolia_01) | CC0 | 24./25.12.2026 |
| fern (assets/models.bin, assets/tex/m_fern_*.webp) | Poly Haven: [fern_02](https://polyhaven.com/a/fern_02) | CC0 | 24./25.12.2026 |
| cardbox (assets/models.bin, assets/tex/m_cardbox_*.webp) | Poly Haven: [cardboard_box_01](https://polyhaven.com/a/cardboard_box_01) | CC0 | 24./25.12.2026 |
| crate1 (assets/models.bin, assets/tex/m_crate1_*.webp) | Poly Haven: [wooden_crate_01](https://polyhaven.com/a/wooden_crate_01) | CC0 | 24./25.12.2026 |
| crate2 (assets/models.bin, assets/tex/m_crate2_*.webp) | Poly Haven: [wooden_crate_02](https://polyhaven.com/a/wooden_crate_02) | CC0 | 24./25.12.2026 |
| milcrate (assets/models.bin, assets/tex/m_milcrate_*.webp) | Poly Haven: [old_military_crate](https://polyhaven.com/a/old_military_crate) | CC0 | 24./25.12.2026 |
| barrel1 (assets/models.bin, assets/tex/m_barrel1_*.webp) | Poly Haven: [Barrel_01](https://polyhaven.com/a/Barrel_01) | CC0 | 24./25.12.2026 |
| barrel2 (assets/models.bin, assets/tex/m_barrel2_*.webp) | Poly Haven: [Barrel_02](https://polyhaven.com/a/Barrel_02) | CC0 | 24./25.12.2026 |
| barrel3 (assets/models.bin, assets/tex/m_barrel3_*.webp) | Poly Haven: [barrel_03](https://polyhaven.com/a/barrel_03) | CC0 | 24./25.12.2026 |
| jerrycan (assets/models.bin, assets/tex/m_jerrycan_*.webp) | Poly Haven: [metal_jerrycan_green](https://polyhaven.com/a/metal_jerrycan_green) | CC0 | 24./25.12.2026 |
| canister (assets/models.bin, assets/tex/m_canister_*.webp) | Poly Haven: [plastic_jerrycan](https://polyhaven.com/a/plastic_jerrycan) | CC0 | 24./25.12.2026 |
| toolbox (assets/models.bin, assets/tex/m_toolbox_*.webp) | Poly Haven: [metal_toolbox](https://polyhaven.com/a/metal_toolbox) | CC0 | 24./25.12.2026 |
| handtruck (assets/models.bin, assets/tex/m_handtruck_*.webp) | Poly Haven: [hand_truck](https://polyhaven.com/a/hand_truck) | CC0 | 24./25.12.2026 |
| generator (assets/models.bin, assets/tex/m_generator_*.webp) | Poly Haven: [portable_generator](https://polyhaven.com/a/portable_generator) | CC0 | 24./25.12.2026 |
| utilbox1 (assets/models.bin, assets/tex/m_utilbox1_*.webp) | Poly Haven: [utility_box_01](https://polyhaven.com/a/utility_box_01) | CC0 | 24./25.12.2026 |
| utilbox2 (assets/models.bin, assets/tex/m_utilbox2_*.webp) | Poly Haven: [utility_box_02](https://polyhaven.com/a/utility_box_02) | CC0 | 24./25.12.2026 |
| powerbox (assets/models.bin, assets/tex/m_powerbox_*.webp) | Poly Haven: [power_box_01](https://polyhaven.com/a/power_box_01) | CC0 | 24./25.12.2026 |
| seccam (assets/models.bin, assets/tex/m_seccam_*.webp) | Poly Haven: [security_camera_01](https://polyhaven.com/a/security_camera_01) | CC0 | 24./25.12.2026 |
| aircon (assets/models.bin, assets/tex/m_aircon_*.webp) | Poly Haven: [exterior_aircon_unit](https://polyhaven.com/a/exterior_aircon_unit) | CC0 | 24./25.12.2026 |
| airduct (assets/models.bin, assets/tex/m_airduct_*.webp) | Poly Haven: [modular_airduct_rectangular_01](https://polyhaven.com/a/modular_airduct_rectangular_01) | CC0 | 24./25.12.2026 |
| sconce (assets/models.bin, assets/tex/m_sconce_*.webp) | Poly Haven: [industrial_caged_sconce](https://polyhaven.com/a/industrial_caged_sconce) | CC0 | 24./25.12.2026 |
| walllamp (assets/models.bin, assets/tex/m_walllamp_*.webp) | Poly Haven: [industrial_wall_lamp](https://polyhaven.com/a/industrial_wall_lamp) | CC0 | 24./25.12.2026 |
| tyre (assets/models.bin, assets/tex/m_tyre_*.webp) | Poly Haven: [old_tyre](https://polyhaven.com/a/old_tyre) | CC0 | 24./25.12.2026 |
| rim (assets/models.bin, assets/tex/m_rim_*.webp) | Poly Haven: [rusted_wheel_rim_01](https://polyhaven.com/a/rusted_wheel_rim_01) | CC0 | 24./25.12.2026 |
| ladder (assets/models.bin, assets/tex/m_ladder_*.webp) | Poly Haven: [wooden_ladder](https://polyhaven.com/a/wooden_ladder) | CC0 | 24./25.12.2026 |
| manhole (assets/models.bin, assets/tex/m_manhole_*.webp) | Poly Haven: [water_manhole_cover](https://polyhaven.com/a/water_manhole_cover) | CC0 | 24./25.12.2026 |
| barrier1 (assets/models.bin, assets/tex/m_barrier1_*.webp) | Poly Haven: [concrete_road_barrier](https://polyhaven.com/a/concrete_road_barrier) | CC0 | 24./25.12.2026 |
| barrier2 (assets/models.bin, assets/tex/m_barrier2_*.webp) | Poly Haven: [concrete_road_barrier_02](https://polyhaven.com/a/concrete_road_barrier_02) | CC0 | 24./25.12.2026 |
| cement (assets/models.bin, assets/tex/m_cement_*.webp) | Poly Haven: [cement_bag](https://polyhaven.com/a/cement_bag) | CC0 | 24./25.12.2026 |
| trashbag (assets/models.bin, assets/tex/m_trashbag_*.webp) | Poly Haven: [trashbag](https://polyhaven.com/a/trashbag) | CC0 | 24./25.12.2026 |
| wetfloor (assets/models.bin, assets/tex/m_wetfloor_*.webp) | Poly Haven: [WetFloorSign_01](https://polyhaven.com/a/WetFloorSign_01) | CC0 | 24./25.12.2026 |
| lamp1 (assets/models.bin, assets/tex/m_lamp1_*.webp) | Poly Haven: [street_lamp_01](https://polyhaven.com/a/street_lamp_01) | CC0 | 24./25.12.2026 |
| lamp2 (assets/models.bin, assets/tex/m_lamp2_*.webp) | Poly Haven: [street_lamp_02](https://polyhaven.com/a/street_lamp_02) | CC0 | 24./25.12.2026 |
| floodlight (assets/models.bin, assets/tex/m_floodlight_*.webp) | Poly Haven: [flood_lights](https://polyhaven.com/a/flood_lights) | CC0 | 24./25.12.2026 |
| picnic (assets/models.bin, assets/tex/m_picnic_*.webp) | Poly Haven: [wooden_picnic_table](https://polyhaven.com/a/wooden_picnic_table) | CC0 | 24./25.12.2026 |
| cleaner (assets/models.bin, assets/tex/m_cleaner_*.webp) | Poly Haven: [all_purpose_cleaner](https://polyhaven.com/a/all_purpose_cleaner) | CC0 | 24./25.12.2026 |
| bleach (assets/models.bin, assets/tex/m_bleach_*.webp) | Poly Haven: [bleach_bottle](https://polyhaven.com/a/bleach_bottle) | CC0 | 24./25.12.2026 |
| canrust (assets/models.bin, assets/tex/m_canrust_*.webp) | Poly Haven: [can_rusted](https://polyhaven.com/a/can_rusted) | CC0 | 24./25.12.2026 |
| cans (assets/models.bin, assets/tex/m_cans_*.webp) | Poly Haven: [russian_food_cans_01](https://polyhaven.com/a/russian_food_cans_01) | CC0 | 24./25.12.2026 |
| gallon (assets/models.bin, assets/tex/m_gallon_*.webp) | Poly Haven: [plastic_bottle_gallon](https://polyhaven.com/a/plastic_bottle_gallon) | CC0 | 24./25.12.2026 |
| spray (assets/models.bin, assets/tex/m_spray_*.webp) | Poly Haven: [spray_paint_bottles](https://polyhaven.com/a/spray_paint_bottles) | CC0 | 24./25.12.2026 |
| ammobox (assets/models.bin, assets/tex/m_ammobox_*.webp) | Poly Haven: [ammo_box](https://polyhaven.com/a/ammo_box) | CC0 | 24./25.12.2026 |
| rat (assets/models.bin, assets/tex/m_rat_*.webp) | Poly Haven: [street_rat](https://polyhaven.com/a/street_rat) | CC0 | 24./25.12.2026 |
| sofa (assets/models.bin, assets/tex/m_sofa_*.webp) | Poly Haven: [sofa_02](https://polyhaven.com/a/sofa_02) | CC0 | 24./25.12.2026 |
| armchair (assets/models.bin, assets/tex/m_armchair_*.webp) | Poly Haven: [ArmChair_01](https://polyhaven.com/a/ArmChair_01) | CC0 | 24./25.12.2026 |
| coffeetable (assets/models.bin, assets/tex/m_coffeetable_*.webp) | Poly Haven: [modern_coffee_table_01](https://polyhaven.com/a/modern_coffee_table_01) | CC0 | 24./25.12.2026 |
| bookshelf (assets/models.bin, assets/tex/m_bookshelf_*.webp) | Poly Haven: [wooden_bookshelf_worn](https://polyhaven.com/a/wooden_bookshelf_worn) | CC0 | 24./25.12.2026 |
| homecab (assets/models.bin, assets/tex/m_homecab_*.webp) | Poly Haven: [painted_wooden_cabinet](https://polyhaven.com/a/painted_wooden_cabinet) | CC0 | 24./25.12.2026 |
| nightstand (assets/models.bin, assets/tex/m_nightstand_*.webp) | Poly Haven: [ClassicNightstand_01](https://polyhaven.com/a/ClassicNightstand_01) | CC0 | 24./25.12.2026 |
| wardrobe (assets/models.bin, assets/tex/m_wardrobe_*.webp) | Poly Haven: [vintage_cabinet_01](https://polyhaven.com/a/vintage_cabinet_01) | CC0 | 24./25.12.2026 |
| stove (assets/models.bin, assets/tex/m_stove_*.webp) | Poly Haven: [electric_stove](https://polyhaven.com/a/electric_stove) | CC0 | 24./25.12.2026 |
| microwave (assets/models.bin, assets/tex/m_microwave_*.webp) | Poly Haven: [vintage_microwave](https://polyhaven.com/a/vintage_microwave) | CC0 | 24./25.12.2026 |
| kettle (assets/models.bin, assets/tex/m_kettle_*.webp) | Poly Haven: [vintage_electric_kettle](https://polyhaven.com/a/vintage_electric_kettle) | CC0 | 24./25.12.2026 |
| table (assets/models.bin, assets/tex/m_table_*.webp) | Poly Haven: [dining_table](https://polyhaven.com/a/dining_table) | CC0 | 24./25.12.2026 |
| woodchair (assets/models.bin, assets/tex/m_woodchair_*.webp) | Poly Haven: [painted_wooden_chair_02](https://polyhaven.com/a/painted_wooden_chair_02) | CC0 | 24./25.12.2026 |
| suitcase (assets/models.bin, assets/tex/m_suitcase_*.webp) | Poly Haven: [vintage_suitcase](https://polyhaven.com/a/vintage_suitcase) | CC0 | 24./25.12.2026 |
| frame1 (assets/models.bin, assets/tex/m_frame1_*.webp) | Poly Haven: [hanging_picture_frame_01](https://polyhaven.com/a/hanging_picture_frame_01) | CC0 | 24./25.12.2026 |
| frame2 (assets/models.bin, assets/tex/m_frame2_*.webp) | Poly Haven: [standing_picture_frame_01](https://polyhaven.com/a/standing_picture_frame_01) | CC0 | 24./25.12.2026 |
| alarmclock (assets/models.bin, assets/tex/m_alarmclock_*.webp) | Poly Haven: [alarm_clock_01](https://polyhaven.com/a/alarm_clock_01) | CC0 | 24./25.12.2026 |
| boombox (assets/models.bin, assets/tex/m_boombox_*.webp) | Poly Haven: [boombox](https://polyhaven.com/a/boombox) | CC0 | 24./25.12.2026 |
| ball (assets/models.bin, assets/tex/m_ball_*.webp) | Poly Haven: [dirty_football](https://polyhaven.com/a/dirty_football) | CC0 | 24./25.12.2026 |
| duck (assets/models.bin, assets/tex/m_duck_*.webp) | Poly Haven: [rubber_duck_toy](https://polyhaven.com/a/rubber_duck_toy) | CC0 | 24./25.12.2026 |
| books (assets/models.bin, assets/tex/m_books_*.webp) | Poly Haven: [book_encyclopedia_set_01](https://polyhaven.com/a/book_encyclopedia_set_01) | CC0 | 24./25.12.2026 |
| ceillamp (assets/models.bin, assets/tex/m_ceillamp_*.webp) | Poly Haven: [modern_ceiling_lamp_01](https://polyhaven.com/a/modern_ceiling_lamp_01) | CC0 | 24./25.12.2026 |
