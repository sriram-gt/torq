# Imported vehicles

The garage reads one vehicle at a time. The following IDs can be used with `?vehicle=scorpio&view=cabin` or `&view=dash` on the local server.

| ID | Supplied file | Instrument integration |
| --- | --- | --- |
| scorpio | 2022_mahindra_scorpio-n.glb | Original dial faces and rotating needle assemblies, live centre LCD |
| roxx | mahindra_-_thar_roxx.glb | Right-hand-drive cabin with twin digital screens, a working steering wheel, pedals and selectors |
| xuv | 2022-mahindra-xuv700.zip | Wide digital panel with three selectable layouts and a favourite page |
| lc300 | 2022_toyota_land_cruiser_300_vx.r.glb | Twin dials, oil and voltage scales, wide centre display |
| fortuner | toyota_fortuner_2021.glb | Four working pointers, white dial markings and portrait trip display |
| hilux | 2022_toyota_hilux.glb | Blue needles, original scales, independent coolant and fuel gauges |
| wrangler | jeep-wrangler-sport-s-1941-2025.zip | Left-spoke cluster controls, rotating wheel and a separate off-road touchscreen |
| willys | jeep_willys_1944.glb | Centre speedometer |
| jay | Willys Jeep.zip | Speed, revs, pitch and roll on the original gauges |
| buggy | willys_mountain_buggy_1.glb | Wide dash panel, existing winch outlet |
| polaris | polaris_scrambler_xp_1000_2018.glb | Round handlebar speedometer |

All source files came from the local collection. The [Willys Jeep licence](BLENDSWAP_LICENSE.txt) credits Jay-Artist. Check redistribution rights for the other source models before publishing. Torq uses local copies and has no runtime dependency on Downloads.

## Rig and calibration

The [ROXX wheels](roxx-tyres.jpg) retain the original spoke faces. A continuous casing replaces the split rubber on each wheel and the tailgate spare. Brake calipers turn with the steering knuckles. The [cabin](roxx-cabin.jpg) has dimming screens, a [night view](roxx-night.jpg), live tilt indicators and [perforated seat trim](roxx-seats.jpg). Climate and audio buttons are decorative.

The Thar ROXX model arrived with an exterior shell. Its [fitted cabin](roxx-cabin.jpg) is a Three.js reconstruction. The instrument panel reads vehicle speed, revs, gear, transfer range and hazard state. The separate terrain monitor shows the heading to the next checkpoint, distance, pitch and roll. Try the [driver's seat](http://127.0.0.1:43185/?vehicle=roxx&trail=pine&view=cabin) or [instrument view](http://127.0.0.1:43185/?vehicle=roxx&trail=pine&view=dash).

The packaged GLBs are centred between the axles, scaled to metres and oriented toward negative Z. The body shell, wheel groups, steering components where separable and analogue needles have independent pivots. Geometry is quantized and compressed. The vehicle measurements and gameplay parameters are in [fleet.js](../src/fleet.js). The standalone `4x4_independent_rh_front_suspension.glb` supplies the front assemblies for the Scorpio-N, XUV700, Fortuner, Hilux and Land Cruiser. The right corner is mirrored for the left. Travel follows the simulated hubs. Linkages move as a group.

The [instrument renderer](../src/cluster.js) projects the readings into the source surfaces using local coordinates and depth limits. The Scorpio-N and Hilux retain their dial graphics. The Fortuner uses redrawn scales on its original decal mesh. The dashboard close-up uses the same scene as the driving camera. See [instrument controls, previews and references](instruments.md) for the seven closed vehicles, including the [Wrangler in daylight](instruments/wrangler-cabin.jpg) and [at night](instruments/wrangler-night.jpg). The controls, gauge calibrations and vehicle dynamics are approximations.

## SUV model fit

The four SUVs keep their supplied GLBs, paint colours and body profiles. [Door seals and trim](../src/suv-trim.js) follow each model's panel edges. On the XUV700 the tailgate seal sits behind the painted skin, the seat inserts sit above the cushions, and the [driver's view](xuv-cabin.jpg) retains the two factory screen surfaces. The gauges respond to driving. The XUV700 media tiles and Land Cruiser centre logo use static artwork from the original textures.

The [wheel assemblies](../src/suv-wheels.js) use the existing tyre radii. On the XUV700, Land Cruiser and Scorpio-N the discs spin with the hubs while the calipers follow the suspension and steering. The [lamp profiles](../src/suv-optics.js) place the [XUV700 projectors](xuv-projectors.jpg) and Land Cruiser lights on their original lenses. Reverse lights follow gear selection, including when a car rolls downhill in a forward gear.

## Tyres, lighting and interior

All eleven vehicles have [off-road tyres](../src/trail-rubber.js) with a continuous casing, raised shoulder lugs and staggered tread blocks. The [simulation settings](../src/handling.js) specify the bead radius, section width, block count and groove depth for each model. The ratio of groove depth to block spacing affects grip on loose surfaces and drag in mud. The dimensions and shift limits are game tuning values.

The Wrangler and Hilux use dark enamel. They and both classic Jeeps have [bumper-mounted fog lamps](../src/driving-lights.js) with fluted lenses and paired beams. The Wrangler's [cabin fittings](../src/wrangler-trim.js) include a stitched wheel, grab handles, door panels and a transfer lever that follows the range. The illuminated dials and off-road touchscreen keep their working controls.

The fit depends on the vertex positions and face order of the packaged models. After re-exporting a vehicle, run `node --test tests/imports.test.js` and inspect the lights, mirrors, wheel motion and cabin on both renderers.

## River crossings

The four SUVs, Fortuner, Hilux and Wrangler each have a [cabin boundary](../src/cabin-seal.js) fitted to the moving body. The river, coastal waves, tyre mist and splashes stay outside the passenger space as the suspension pitches and rolls. The Hilux bed and the four open vehicles remain exposed. Water still acts on the tyres, and the bow wave and wake stay visible outside.

[Driver's view of Boulder Run](roxx-ford.jpg) · [Drive the ROXX across the ford](http://127.0.0.1:43185/?vehicle=roxx&trail=ford&view=cabin)

## Mirrors and windscreen fit

Press **V** to enter the cabin and drag to check the opposite wing. Each visible mirror gets a live rear view from its own mount. The centre view, where fitted, includes the seats and rear window. The Scrambler retains its handlebar speedometer and has no mirrors, windscreen, wipers or range selector. Each split windscreen on the two Willys Jeeps has a pair of blades suspended from the top rail.

[Glazing](../src/glazing.js) identifies lens surfaces and removes fixed front blades by triangle range in the decoded model. Recheck these ranges after re-exporting a vehicle, since mesh compression can reorder triangles. The [windshield profiles](../src/panes.js) use local metres and follow each screen's pitch and curvature. Run `node --test tests/glass.test.js` to check the fitted models, then inspect both passes of a wet sweep in the cabin and from the front.

[Scorpio-N on Red Mesa](review-glass.jpg) · [Willys in rain](review-willys.jpg)

## Front blade references

These dimensions guided the game models. The glass curvature, pivots, motor timings and end stops were tuned to the supplied meshes. Catalogue listings vary by market and trim. The dimensions below describe the in-game fit.

| Vehicle | Driver / passenger rubber (mm) | Reference |
| --- | ---: | --- |
| Scorpio-N | 559 / 457 | [German Purje, 2022](https://www.germanpurje.com/collections/mahindra-scorpio-n-tgdi-2022/products/buy-front-wiper-blade-set-for-mahindra-scorpio-n-tgdi-2022-2218-inch-at-best-price-in-india) |
| Thar ROXX | 356 / 356 | [Zuko India, conventional pair](https://zukoindia.in/products/zuko-india-thar-roxx-mahindra-wiper-blade) |
| XUV700 | 610 / 381 | [Prootto, vehicle-specific pair](https://prootto.com/products/mahindra-xuv700-wiper-blades) |
| Land Cruiser 300 | 600 / 550 | [Wiper Blades Direct, 300 Series](https://wiperbladesdirect.com.au/pages/toyota-landcruiser-300-series-wiper-blades-size-guide) |
| Fortuner | 550 / 400 | [Uniwiper, 2015–26](https://www.uniwiper.com.au/wiper-blade/toyota/fortuner/2015-2026/) |
| Hilux | 550 / 400 | [Acatana, 2015–22](https://www.acatana.com.au/windscreen-wiper-blades-for-toyota-fortuner-gun156) |
| Wrangler | 400 / 400 | [JL replacement guide](https://www.paulstravelpictures.com/2018-2023-Jeep-Wrangler-Windshield-Wiper-Blades-Replacement-Guide/) |
| Willys MB | 229 / 229 | [Crown electric conversion](https://www.quadratec.com/products/crown-automotive-9-wiper-blade-willys-cj-series-electric-wiper-conversion-wshb1) |

The Mountain Buggy and Jay-Artist Willys have custom dimensions. The two split-screen Willys models use independent upper pivots. See [panes.js](../src/panes.js) for all ten linkages and the parked positions.

The older open-top Thar 126 is retired from the game. Its Blender sources and historical graphics comparisons remain archived. Old vehicle links redirect to the five-door ROXX.
