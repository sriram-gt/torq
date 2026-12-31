# Torq graphics review

[Compare eight scenes](graphics/index.html) by dragging the divider or using the arrow keys. Home shows the new image and End shows the previous one. The viewer also works offline when opened from the checkout. With Play Torq running, [open it in the browser](http://127.0.0.1:43185/docs/graphics/index.html).

## What to look for

| Drive | Detail |
| --- | --- |
| [Fir Summit](http://127.0.0.1:43185/?trail=summit&vehicle=thar&quality=Quality) | Snow catches on individual branches and rock tops. The tyres pick up pale deposits. Scuffs break up the reflections on the ice. |
| [Pine Divide](http://127.0.0.1:43185/?trail=pine&vehicle=gannet&quality=Quality) | Drooping fir branches and grass frame the wheel tracks. The amber straps identify usable recovery trees. |
| [Sunken Kiln](http://127.0.0.1:43185/?trail=kiln&weather=rain&quality=Quality) | Water collects along ruts according to soil retention. Look for ripple rings and changes in rubber, mud and paint as the road dries. |
| [Basalt Coast](http://127.0.0.1:43185/?trail=coast&vehicle=viper&quality=Quality) | Watch foam break around the stacks. Press N to see the sun move down to the horizon and the ocean pick up the sunset. |
| [Ebb Point](http://127.0.0.1:43185/?trail=ebb&vehicle=thar&time=night&quality=Quality) | Compare the range of rear light on the road when reversing and braking. |
| [Red Mesa](http://127.0.0.1:43185/?trail=mesa&quality=Quality) | Eroded ledges cast narrow shadows on the cliff faces. Clusters of grass vary by slope position and distance from the road. |
| [Scorpio-N](http://127.0.0.1:43185/?trail=kiln&vehicle=scorpio&view=cabin&weather=rain&quality=Quality) | Watch the trail recede in both mirrors. Turn off the rain with **T** and check that the blades park. |
| [Cedar Basin](http://127.0.0.1:43185/?trail=cedar&vehicle=gannet&view=cabin&quality=Quality) | Check the steering position, mirror and snow passing outside the cab. |

## Frame measurements

The built-in profiler drove the same routes in headless Chrome with WebGPU on this Windows machine. Each run used Auto with a fixed 1920 × 1080 drawing buffer, 48 warm-up frames and 360 sampled frames. Add `&profile=run` to the drive URL and remove `&quality=Quality` to repeat. For the rain run also add `&view=cabin`. Each cell lists the original value followed by the review value.

| Scene | Average fps | 95th percentile frame interval, ms | Draws per frame | Triangles per frame |
| --- | ---: | ---: | ---: | ---: |
| Kestrel · Kiln rain, cabin | 118.0 → 112.5 | 8.5 → 16.6 | 723 → 730 | 1,841,183 → 1,878,649 |
| Thar 126 · Summit snow | 109.4 → 104.6 | 16.7 → 16.7 | 968 → 976 | 3,664,304 → 3,582,976 |
| Viper · Coast daylight | 119.7 → 120.0 | 8.5 → 8.4 | 817 → 825 | 2,164,631 → 2,408,254 |

The median frame interval was 8.3 ms in every run. Rain showed the largest increase in slower frames. Frame intervals include browser scheduling. Draw and triangle totals come from the renderer and include multiple passes. The totals exceed the graphics skill's initial desktop targets of 300 draws and 750,000 triangles. These short runs cover the starting sections on one system. For slower devices the Performance preset reduces the grass range, shadow resolution and ambient occlusion cost.

## Visual checks

The viewer pairs 1280 × 720 Quality captures with the same vehicle, start and camera on the previous build (`d98bcdb`) and this review. Wind, precipitation and waves continue to move between captures.

- On Pine Divide the median 8 × 8 luminance contrast rose from 10.77 to 14.05 in the right-hand firs and from 5.01 to 6.37 in the foreground soil. The fraction of pixels with any channel at 250 or higher remained 0.49% across the frame.
- Across four small camera shifts of 1 mm each, the median brightness of the fir region stayed within one level on a 0–255 scale. The ground region held at 97. The coastal horizon stripe check measured coherence 0.125 and amplitude 0.11 with no vertical pattern flagged.
- WebGL 2 checks included the wet midpoint of Needle Cape and the last section of Cedar Basin in the cab. A separate live drive covered the day-to-night transition, a switch to posts, camera change, quality change and resize.
- All 74 automated tests passed, including 36 vehicle and route simulations. New tests cover regrowing the same grass after a return trip, branch transparency, shoals across tile boundaries, snow near the camera and drying finishes. The Three.js rendering audit reported zero defects across 39 source files.

### Visual assessment

These are subjective ratings from 0 (missing) to 3 (strong). Stable scores identify areas that remained similar.

| Area | Before | After | Evidence |
| --- | ---: | ---: | --- |
| Art direction | 2 | 3 | Distinct forest, desert and coastal palettes through changing light |
| Vehicle | 3 | 3 | Existing detailed fleet with new wet finishes and biome-specific deposits |
| Obstacles | 2 | 3 | Rock ledges, snow caps and readable road shoulders |
| Interactables | 2 | 2 | Recovery straps remain visible on the new trees |
| World | 1 | 3 | Layered forest silhouettes, curved grass and shore foam |
| Materials | 2 | 3 | Reflective water in ruts, ice wear and vehicle droplets |
| Lighting | 2 | 3 | Cloud rims, dusk haze and reverse beam reach |
| Motion and effects | 2 | 3 | Flurries, ripple fronts and waves |
| Interface | 2 | 2 | All 13 garage cards refreshed, driving controls unchanged |
| Performance evidence | 2 | 2 | Repeatable desktop measurements, limited device coverage |

Clouds use layered noise and water uses displaced geometry with approximate depth. Vehicle reflections use environment captures. Snowfall is visual and the road still uses the existing snow and ice physics. WebGPU adds vegetation motion and parallax detail. The fallback keeps simpler shading.
