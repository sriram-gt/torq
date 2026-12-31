# Imported vehicles

The garage reads one vehicle at a time. The following IDs can be used with `?vehicle=scorpio&view=cabin` or `&view=dash` on the local server.

| ID | Supplied file | Instrument integration |
| --- | --- | --- |
| scorpio | 2022_mahindra_scorpio-n.glb | Original dial faces and rotating needle assemblies, live centre LCD |
| roxx | mahindra_-_thar_roxx.glb | Fitted right-hand-drive cabin and instrument pod for the exterior model |
| xuv | 2022-mahindra-xuv700.zip | Wide digital panel |
| lc300 | 2022_toyota_land_cruiser_300_vx.r.glb | Speed, revs and centre display on the cluster |
| fortuner | toyota_fortuner_2021.glb | Original needles and centre display |
| hilux | 2022_toyota_hilux.glb | Original needles and centre display |
| wrangler | jeep-wrangler-sport-s-1941-2025.zip | Live cluster behind the original bezels |
| willys | jeep_willys_1944.glb | Centre speedometer |
| jay | Willys Jeep.zip | Speed, revs, pitch and roll on the original gauges |
| buggy | willys_mountain_buggy_1.glb | Wide dash panel, existing winch outlet |
| polaris | polaris_scrambler_xp_1000_2018.glb | Round handlebar speedometer |

All source files came from the local collection. The [Willys Jeep licence](BLENDSWAP_LICENSE.txt) credits Jay-Artist. Check redistribution rights for the other source models before publishing. Torq uses local copies and has no runtime dependency on Downloads.

## Rig and calibration

The packaged GLBs are centred between the axles, scaled to metres and oriented toward negative Z. The body shell, wheel groups, steering components where separable and analogue needles have independent pivots. Geometry is quantized and compressed. The vehicle measurements and gameplay parameters are in [fleet.js](../src/fleet.js). The standalone `4x4_independent_rh_front_suspension.glb` supplies the front assemblies for the Scorpio-N, XUV700, Fortuner, Hilux and Land Cruiser. The right corner is mirrored for the left. Travel follows the simulated hubs. Linkages move as a group.

The [instrument renderer](../src/cluster.js) projects the readings into the source surfaces using local coordinates and depth limits. The original gauge artwork remains on vehicles with separate needles. Static displays use redrawn scales in the existing recesses. The dashboard close-up uses the same scene as the driving camera. The controls, gauge calibrations and vehicle dynamics are approximations.

## Mirrors and windscreen fit

Press **V** to enter the cabin and drag to check the opposite wing. Each visible mirror gets a live rear view from its own mount. The centre view, where fitted, includes the seats and rear window. The Viper uses a clear accessory screen. The Scrambler retains its handlebar speedometer and has no mirrors, windscreen, wipers or range selector. Each split windscreen on the two Willys Jeeps has a pair of blades suspended from the top rail.

[Glazing](../src/glazing.js) identifies lens surfaces and removes fixed front blades by triangle range in the decoded model. Recheck these ranges after re-exporting a vehicle, since mesh compression can reorder triangles. The [windshield profiles](../src/panes.js) use local metres and follow each screen's pitch and curvature. Run `node --test tests/glass.test.js` to check the fitted models, then inspect both passes of a wet sweep in the cabin and from the front.

[Scorpio-N on Red Mesa](review-glass.jpg) · [Willys in rain](review-willys.jpg)

The older open-top Thar 126 is retired from the game. Its Blender sources and historical graphics comparisons remain archived. Old vehicle links redirect to the five-door ROXX.
