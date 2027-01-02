# 香城模擬器 (Heung Shing Simulator) v6.15.0 — 【比例大修正】

香城模擬器 (Heung Shing Simulator) v6.15.0 — 【比例大修正】 is a SimCity 2000-style city builder inspired by Hong Kong: an 18-district story campaign, isometric pixel-art buildings, a real day/night cycle with per-building lighting, Hong Kong weather and typhoon signals, a Legislative Council, a player-run transport company with trams, a light rail, a container port and an airport, a local SQLite save system and a classic windowed UI. Free, no in-app purchases.

Website and downloads: https://nortonyuen-oss.github.io/heung_shing_simulator/

Questions, bug reports and comments: [Heung Shing Lennon Wall](https://nortonyuen-oss.github.io/heung_shing_simulator/feedback.html).
Read public posts and replies on the website; sign in to GitHub to confirm a new
post or reply. Website messages are tracked with the `website-feedback` issue label.

![The Heung Shing skyline at night, zoomed out: dense lights, the airport and the harbour](docs/assets/gameplay/nightSkyline.webp)

## New in v6.15.0 — 【比例大修正】 / 【True to Scale】

The city's landmarks now share one ruler: a tile is 20 metres, and how tall a building stands and how much ground it takes follow the real thing. The Bank of China tower's roof is at 315 m and the IFC-style tower at 412 m, so beside the Connaught-style tower and Heung Shing Bank you can finally see which is taller. A set of older buildings is redrawn from 3D models, by day and by night: Heung Shing Hospital, Heung Shing University, Heung Shing Polytechnic University, the Convention Centre, the Legislative Council, the Grand Temple, St John's Cathedral and Murray House. Harbour City opens in three parts, each built on its own: Ocean Terminal, Ocean Centre and The Gateway. Ocean Terminal is a whole pier, 19 tiles out to sea. They unlock at populations of 15,000, 20,000 and 40,000. The Waterfront, a grand hotel, opens: a fountain court with a tower behind it, on 4x5 tiles, from a population of 25,000. The football ground is now Heung Shing Stadium, on 10x13 tiles, from a population of 40,000. Pass the City Super League Football Act and there is a match every March, June, September and December, with a full house and the fans' banners out. Typhoon signal No. 8 or above calls it off. The Macau Ferry Terminal sails to more than Macau: click it to open jetfoil routes to Shekou, Zhuhai, Zhongshan, Nansha and Shunde, each with its own berth. Parks, sports grounds and the swimming pool are redrawn at their real size, Victoria Park too. Heung Shing also has a flag of its own: the incense tree's flower on blue. A tidier picture: the new 1x shows twice as far across, and every building comes in far, middle and near pictures, so zooming right out no longer loads the large ones. Too many picture options? The View menu's switches are now one Picture quality setting with three levels: Low (older computers, phones), Normal and High definition. Old saves still load. An old convention centre, hospital, university, church or Murray House with empty land beside it is rebuilt at true size for free; one without room stays where it is with the new look. None of your roads or buildings are cleared. Old stadiums and grand temples keep their old look. Fixed: after the map was turned, distant roads could lag at the old angle, so buildings looked as if they stood on them. The view also no longer drifts as it turns, and new and old buildings are now equally bright at night.

## New in v6.14.0 — 【飛翔船】 / 【Flying to Macau】

Fly to Macau: the new red jetfoil sails the Hong Kong to Macau route. She sits on her hull near the pier, then rises on her foils out at sea and races off with a long white wake behind her. Any ferry pier can open a route to Macau. The Macau Ferry Terminal opens: press once on the sea by the shore and it is built, its line to Macau opened and a jetfoil put to work on it. It covers 12x8 tiles of sea, the jetfoils lie between its two piers, and it lights up at night. It unlocks at a population of 25,000. Shun Tak Centre opens: two towers of blue glass in red frames, with a shopping centre and a car park, on 12x4 tiles. Built by the sea it turns to face the water by itself. It unlocks at a population of 35,000. Build the ferry terminal off it and the two line up, the terminal's walkway running straight into the podium. Fixed: on a phone, the game could close by itself at dusk with the full sea switched on. The phone's sea now takes less work, and changes to the simple one if it runs too slowly. Computers are unchanged. The official site's encyclopedia adds the jetfoil as a 3D model you can drag round.

## New in v6.13.0 — 【巨輪入港】 / 【Big Ships in Port】

The container ship is redrawn, and at her real size: 334 m, close to 17 tiles, stacked with containers. She comes in fully laden, is worked down to half, and leaves empty, with her deck lamps lit at night. She berths in a new way too: in along the shore until she is off the quay, then eased in sideways; she is eased off again before she sails on or turns. The longer the straight shore and the wider the water off it, the better she berths. Neighbouring ports take turns. An old-style oil tanker, Light of Heung Shing, calls at your city: 170 m long, she anchors out at sea for a night or two. Each caller may be her or the superyacht Sea of Clouds, and neither comes in a typhoon. Two of the typhoon shelter's sampans and its open speedboat are redrawn from 3D models. The light-blue sampan, the white one and the speedboat are all about 7 m long, so zoom in to see them. The official site's encyclopedia adds the container ship, the tanker, the sampans and the speedboat, each a 3D model you can drag round. Fixed: in a city with no typhoon shelter, Sea of Clouds was drawn too large and without her lights at night.

## New in v6.12.0 — 【揚帆出海】 / 【Setting Sail】

The superyacht Sea of Clouds calls at your city: 60 m long, she sails in from the open sea every month or two, stays a night or two with all her lights on, and leaves. She may berth in a typhoon shelter whose use allows yachts, if it has the room; otherwise she anchors out at sea. She stays away in a typhoon. An inner sea with a bridge across it can now be a typhoon shelter: boats pass under flyovers and suspension bridges, and the water beneath them can be part of the shelter. Build the bridge first, then lay out the shelter. Low bridges and railway viaducts over the sea still bar the way. The red-sailed junk Heung Shing takes sightseers along the shore by day and comes home by lamplight. The city has one, once a typhoon shelter has the berths for her. The yachts and sailing boats are redrawn from 3D models at their real sizes: a 22 m flybridge yacht in white or dark blue, the two-masted Sea Breeze and the single-masted Windchaser. Windchaser's mast stands 31 m high and will not go under a bridge, so she never takes a berth behind one. At night only the fishing boats' lamps twinkle; the Jumbo, the yachts and the ferry keep a steady light. On a clear evening the sunset glitters on the water again, with Sea set to full.

## New in v6.11.0 — 【人船並處】 / 【People and Boats, Side by Side】

The Star Ferry, the Jumbo floating restaurant and four fishing boats are redrawn from 3D models at their real sizes: the ferry 37 m, the fishing boats 14 to 32 m. Their paint is faded and rusted by the sea, and their names read the right way round from every side. Night is the time to look: the purse seiner lights her rows of fish lamps and turns the water green, the ferry and the shrimp trawler carry strings of bulbs, and the Jumbo glows gold and red, with white tubes on in the kitchens behind. Every boat twinkles in her own time. The floating restaurant is no longer tied to a typhoon shelter: moor her anywhere at sea, a tile off the shore. The city can have one outside the shelters, and each shelter one of its own. Ferries, cruise ships and container ships sail round her. The sea moves: ripples, swell and drifting foam, splashes in the rain and waves in a typhoon, and even the Jumbo rises and falls with it. On a slower computer or phone, set Sea to simple or still in the menu. The fishing boats keep their own hours: the seiner and the gill netter leave at dusk and are back before dawn; the trawlers leave in the afternoon and stay in port for the fishing moratorium, May to August. None sails in a typhoon.

## New in v6.10.0 — 【香城運輸大亨】 / 【Transport Tycoon of Heung Shing】

Everything on the road and the rails is redrawn from 3D models: after the buses, the trams, metro trains, light rail cars, taxis, minibuses, cars, vans, trucks and the ice cream van, all in real proportions, their lamps in each one's own places at night. The official site's Bus Encyclopedia becomes the Vehicle Encyclopedia, with a tab each for buses, trams, the metro, the light rail and other vehicles: 68 designs and 89 3D models to drag round - front, side, rear and by night. Old links still work. The light rail has eight designs: the Phase V of 2020 is new, 225 riders for $560. Every design comes with its doors on the left and on the right, so a pair running back to back has each pantograph behind its own cab and its signs and numbers the right way round. All twelve metro trains are redrawn, from the white-fronted M-Train of 1979 and the East Rail's Yellow-head to the Q-Train and the R-Train. Trams run in four liveries - green, and adverts for Heung Shing Simulator, Lan and Night & Day - with their lettering the right way round in every direction. Three new buses: KMB's Dennis Trident ($260) and Long Win's and New World First Bus's ($290), 85 riders each. Gas cylinder trucks join the traffic, and school minibuses run when school starts and ends. Metro trains on the ground and on viaducts no longer cross over on the way into a terminus: they run straight in to their own platform and cross as they leave. How many trains a line can take now depends on its length, shown in the buying list, so short lines no longer jam. A saved line with too many trains is flagged; none is sold for you.

## New in v6.9.0 — 【巴士大典】 / 【Bus Encyclopedia】

The Bus Encyclopedia opens on the official site: the game's 20 bus designs in 21 liveries, each a 3D model you can drag round - front, side, rear and by night - with the name, riders, speed and price the game's buying list gives. Bus designs go from 10 to 20. New: the ex-London Daimler Fleetlines of China Motor Bus and KMB, China Motor Bus's Guy Arab V, Lantao Bus's Leyland Victory II, the Western Harbour Crossing's route 970, Citybus's Dennis Dragon, Citybus's Enviro500, the Cityflyer airport Enviro500, KMB's gold Enviro500 and New Lantao Bus's Enviro500. Every bus is redrawn from a 3D model: KMB's and China Motor Bus's Victory IIs, KMB's Dennis Dragon, the Dennis Condors of China Motor Bus and New World First Bus, Citybus's Trident, and KMB's and New World First Bus's Enviro500s - with head and tail lamps in each bus's own places at night. The buying list can be grouped by company or by era, from the Guy Arab of the 1960s to the Enviro500 of the 2010s. Each design carries its real chassis name and a rewritten description. Long Win's bus is now an Enviro500: 85 riders instead of 50, 1.05 times the speed instead of 1.2, still $320. KMB's Enviro500 carries 85 too. Citybus's Trident is an ordinary double-decker now: 85 riders, 1.0 times the speed, $290. New World First Bus's Condor takes 75 for $230. Buses in saved cities take the new art and figures. Where vehicles run side by side, the nearer lane is now drawn on top.

## New in v6.8.1 — 【衝上雲霄 III】 / 【Triumph in the Skies III】

Metro trains are bought by design, from a list with a picture of each, as for the light rail: twelve designs from 1979 to 2022 - the M-Train, the Yellow-head (East Rail), the refurbished M-Train, the Tung Chung line train, a new 3D Airport Express, the SP1900, the K-Train, the Disneyland Resort line train, the C-Train, the S-Train, the R-Train and the Q-Train - each with its own price, capacity and upkeep. Each train keeps its own design, so a line can run several, and a saved city's trains keep the design their line had.

## New in v6.8.0 — 【衝上雲霄 III】 / 【Triumph in the Skies III】

The airport is planned first and then grows by itself. The airport zone tool opens a planning window: pick 1 to 3 runways and the number of terminals, then drag the land - a new airport, or new land beside one, with a runway on either long side or longer runways at either end. Buildings, roads and power lines on that land are resumed with compensation and the sea is reclaimed; large terminals go in where the land allows, the runways lengthen up to 36 tiles when the terminals need it, and the airport builds a phase a month. Airports in older saves carry over as they stand.

## New in v6.7.2 — 【市區重建】 / 【Urban Renewal】

Taxis heading north-east or north-west, and the Odyssey, are drawn as big as the rest of the traffic again: the release art packaging had shrunk six vehicle pictures by up to a fifth, their night head and tail lamps left hanging off the body. Vehicle pictures now keep their full size in every direction.

## New in v6.7.1 — 【市區重建】 / 【Urban Renewal】

The Night Bloom Weekends market and the Lunar New Year fair stand at the street's scale: carts, hawkers, tables, string lights, fair booths and the people browsing them are the size of the people, lamps and traffic lights beside them (about 1.63 times larger), the gaps scaled too, so a lot holds fewer, bigger stalls; the fair's income stays about the same. The city can invest in stocks once its treasury passes $500,000 (was $10,000,000), and shares already held can always be sold.

## New in v6.7.0 — 【市區重建】 / 【Urban Renewal】

Commercial land grades: each site gets one grade - L, M, H or UH, the highest whose thresholds it passes - and builds by that grade's odds: grade L builds L 100%; grade M L and M half each; grade H M 30%, H 70%; grade UH H 40%, UH 60%. The "too many towers nearby" rule and the one-UH-within-6-tiles rule are gone. UH land grows UH towers at last: a new lot on grade H or UH land rolls its tier first and then its size, so a UH roll builds on 3x3 or more. UH towers level up and down where they stand and are never merged away; when land rises to grade UH, its H towers can turn UH. Group C land stops at grade M, grade H needs Group B or A, grade UH Group A only. A building that no longer fits its land's grade re-picks by the land's odds at 5% a month. Grade H and UH land grows no 1x1 shops: new lots pack against the road and their neighbours, old shops merge over time, and a stuck tile left empty 6 months becomes a free small park.

Densities take Hong Kong's planning names: residential and commercial land is Group A (high), Group B (medium) or Group C (low density); industrial is unchanged. Public and HOS housing no longer take a density - always Group A, or the district's height limit where lower; estates zoned before keep theirs. The tile inspector shows the land grade, this lot's building odds and why a grade is capped; the help's Grade A office quality threshold is corrected to 0.60.

## New in v6.6.2 — 【光輝歲月】 / 【Glorious Years】

The old tong lau of the commercial zones are hung with neon signs, after photos of Nathan Road in the 1980s: from above the shop fronts up to the third floor, sticking out over the street or flat on the wall, the corner blocks the busiest, and past a back corner over the road behind, so a block shows them whichever way the map is turned. There are 18 signs - a pawnshop, a goldsmith, a Chinese restaurant, a guesthouse, karaoke, a nightclub, a cha chaan teng, a mahjong school and more - each block's own, seeded by its lot. They light with the street lamps; the shops' signs go dark between 11 pm and 1:30 am, while the hotels, guesthouses, karaoke, nightclub, sauna and mahjong school burn till dawn.

Commercial UH towers need quality 0.75 now (was 0.78), and a commercial lot's scenery counts its city view as well as sea and hill views: parks nearby (more for each part of Victoria Park in reach), the trees around it, and the landmarks in sight, graded by how much of a sight each is - Ocean Park, the wetland park and the racecourse the most. The inspector says when Victoria Park is near.

6.6.1 makes the airport a zone. Drag it out like a housing estate and it lays itself out: runways along its long side, one runway for a 12x12 zone, two at 20 tiles deep, three at 32. Runways run up to 36 tiles long; past 12, every 4 tiles more add a small terminal to each level and one more flight a day on each route, up to 24. Drag again from the airport to grow it, deeper for another runway or longer for more terminals, and nothing already built moves. The council no longer votes on the North and Third Runways: once a level is built and the treasury can pay, the next one starts by itself, and the Third Runway can still overrun. A zone drawn the other way turns the whole plan a quarter, terminals and jet bridges with it; phones and tablets can drag it out too. The tile tools for runway, taxiway and apron and the airport parts are in sandbox mode only now, and airports in saved cities stay where they are and become airport zones.

6.6.2 gives the new and old buildings one look. The later Grade A offices and Nathan Road blocks take the first buildings' shadows, warm light, small detail and wear - rain streaks and grime run down from every sill on the old walk-ups, a warmer light on the offices - by a finish on their art, none of it redrawn. The flyover has aged to match: grey weathered concrete, water stains along the deck edge, joints and patched repairs, tar patches and worn paint on its road, grime at the piers' feet and its shade on the ground below; the suspension bridge stays clean. Neon signs too tall or too long for a walk-up's wall hang smaller, so every one of the 18 now shows, none hides much of another, and no one board fills a street.

## New in v6.5.2 — 【衝上雲霄II】 / 【Triumph in the Skies II】

The old airport carries straight on: a saved city's airport becomes the planned airport's first level where it stands (the South Runway, Terminal 1 and its parts, built in full and free), with its routes, draw, running costs and medals as before; the North and Third Runways follow through the council. The one-building airport is no longer built. A modular airport, SimCity 2000 style: lay runway, taxiway and apron tile by tile and they join up straight, crossing and in a T; terminals, control towers, radar, a light mast, a fire station, a fuel farm and a car park, drawn for all four views. The planned airport: mark a 12x12 site and it builds in phases like a housing estate, laid out after Chek Lap Kok. The South Runway first, up to 10 flights a day on each route; the council passes the North Runway for 14 and the Third Runway for 18. The second and third runways each wait on the airport's daily flights and passengers, the population and the commercial buildings; the airport panel ticks each one off. The Third Runway overruns 7 times in 10 without the ICAC, 3 in 10 with it: the treasury pays, the city forum has its say and the city is laughed at. The airport at night: runway edge, centre, threshold and approach strobe lights, taxiway lights, red beacons on the towers, and terminal glass lit a steady cool white. Planes land, taxi, park at the jet bridges and take off on the runways you lay; several gates on one apron taxi at once, one plane a runway, following in line, never head on, departures first come first served. Metro track: no ground or elevated track over a tile with tunnel under it, and only tunnel while the underground view is on; a new 地底模式 (underground mode) tick box, on by default.

6.5.1 adds 23 Grade A office towers to commercial zones: twelve 2x2, six 3x3 and five 4x4, four of them in the top grade, with glass curtain walls, spires, podiums and podium gardens, on grey paving. Two are 3x4 towers on 4x4 lots, the long side at the back, drawn mirrored when the map is turned 90 or 270 degrees so they keep facing the right way. Buildings in saved cities stay as they are; the new towers come up as commercial zones grow and rebuild. In the browser version, the airport's terminal and other buildings turn with the map again; they kept their old view after a map turn, so planes parked on the terminal's roof.

6.5.2 adds 15 Nathan Road buildings to commercial zones: eight 1x1, six 2x2 and one 3x3 - tong lau with a cha chaan teng, a pawnshop, a goldsmith, a Chinese restaurant, a guesthouse and a karaoke, a cinema, a department store, a hotel, and towers on a shopping podium. At night they show their own painted night views - neon signs, lit restaurant and hotel windows and shop fronts - and late at night the upper floors go dark while the street-level shops stay lit. Buildings in saved cities stay as they are; the new ones come up as commercial zones grow and rebuild.

## New in v6.4.12 — 【上車】 / 【All Aboard】

Buying buses works like OpenTTD now, and you choose them by looking at them. The depot's Buy tab is a list with a picture of every design; the one you pick shows large (click it to turn the bus round) with its price, capacity, top speed, riders a month, running cost and body, sorted as you like. A route's "+ Bus…" opens the same list for that route and sends the bus straight out. There are ten designs, each with its own figures: the KMB double-decker, the Citybus express, the NWFB double-decker, the KMB and CMB classics (cheap, small, slow), the KMB cream-and-red, the CMB air-cons in white and in cream, the Long Win Airbus (the fastest) and the NWFB new double-decker (the most riders); two of them come in two liveries. The company's buses now wear their own design on the road, with its capacity and speed and head and tail lamps at night; no bus lights interior tubes any more, and the bus inspector names the design. 6.4.1 reshapes the designs that looked thin and long on the road (the KMB cream-and-red, the NWFB double-decker, the Long Win Airbus and both CMB air-cons) to the KMB double-decker's length, width and height.

6.4.2 does the same for the light rail: "Add car…" on a line's card opens a list of seven designs with their pictures - the Phase I Comeng and Phase II Kawasaki in the original orange, three in KCR livery, and the Phase IV and the refurbished Phase I in MTR livery - each with its own capacity, price and upkeep. A light rail car has doors on one side only, so a pair's second car is drawn mirrored to put both cars' doors on the same side, and a car that has just reversed at a terminus keeps them to the kerb.

6.4.3 fixes zoning on the web version: picking a density in the density menu now takes the zone tool up (it used to leave the last tool, such as the power line, in hand), the menu no longer flashes open and shut on a tablet in the desktop layout, and the density and park menus open and close on a click rather than on hover.

6.4.4 redraws the power line: a line of fewer than five tiles stands on wooden country poles, one of five tiles or more on steel pylons with long sagging spans; roads, tracks and the sea pass under the wires, and a building put up on a line's tile takes that tile out. The grass is no longer one flat green - soft patches of drier and greener grass, greener by the water, here and there bare earth - and hills are lit by the way they slope instead of darkening as they rise.

6.4.5 runs a line into the power plant it touches, on a steel gantry at the plant's edge; gives the pylons aircraft warning lights as ICAO has them - a red light flashing on top through the night and steady red lights half way up - and red-and-white marker balls on the wire where a pylon line crosses the sea, a road or a railway; and lets a line cross water up to 10 tiles wide, a tower on each shore, and run up and down hills.

6.4.6 fixes a picture that would not show on the web: the first UFO sighting's post in the city forum.

6.4.7 lines a light rail pair's two cars up straight along the track in every design, and a pair reversing at a terminus now crosses to the other track together instead of one car on each track.

6.4.8 lets metro lines on the track - on the ground, on a viaduct or in a tunnel - run off the map: where the track reaches the map's edge, a small icon in Transport Mode, like a bus stop sign, carries the nearest line out there with one click, and its trains fade out at the edge. The website's game box now turns in 3D.

6.4.9 adds Settings > Buildings: shown as usual, see-through, or hidden with each lot left in its zone colour (grey where there is no zone), so the roads, stations and trains behind them can be seen. Parks and sports grounds go see-through too; bus depots, the airport and the ports stay as drawn. Hiding the buildings draws less than showing them.

6.4.10 lets the tram and the light rail run off the map too: where their track reaches the map's edge, an icon of their own (a tram in green, a light rail car in orange) carries the nearest line out there with one click. The far stop has riders coming in from that district and going out to it, the cars fade out at the edge and come back, and the line's card picks the district. A line already off the map one way can now be taken off another (extend it, click the other exit's icon and confirm) instead of having to be deleted and redrawn, and an extended line leaves by its end nearer the exit.

6.4.11 tidies the power lines and runs smoother. Once buildings stand beside it, line laid in a town comes down where the buildings and roads carry the power anyway (nothing loses power; line across open land stays), so a city laid all over with line, roads and all, no longer sits under a haze of wires; a line over a road grid no longer wires every pylon to every other. The street traffic, the metro's exit icons, its trains and the drawing order of moving things take about half the time a frame they did, most of all in transport mode with metro lines to the edge.

6.4.12 adds circular routes. Tick 循環線 in the bus route editor, or 循環綫 / 環狀綫 on a tram, light rail or metro line's card, and it runs on from its last stop round to its first, one way, never turning back at the ends. A loop needs three stops or more and no end off the map; a tram, light rail or surface metro loop needs track that comes back into the first stop the way it set out, and an underground metro loop digs the tunnel from its last station to its first, paid for once. On a loop every rider at a stop boards, and rides about half way round.

## New in v6.3.3 — 【香蕉你個芭樂】 / 【Banana Your Guava】

The map no longer floats in the air (6.3.1): a ring 16 tiles wide runs round it, carrying on its sea, grass, forest and the roads that leave it, with painted scenery and an isometric sky beyond, all grading into the haze. 6.3.2 darkens the ring at night with the countryside beside it. 6.3.3 gives each side what lies across it - farmland, fish ponds and villages past Yuen Long, country forest past Sai Kung, the town carried on behind the map in the urban districts - with metro and light rail running on off the map; roads off the map lie flat, and the view now stays over the map.

Chinese is now two languages. 香港中文 (Hong Kong Chinese) is the game as it was, in written Cantonese. 台灣中文 (Taiwan Chinese) is new, and it is a localisation rather than a conversion: the interface, the tutorial, the whole 18-district campaign script, the Heung Shing Forum, newspapers and side news, council debates, medals, fortune sticks and the lovers' stories are rewritten in Taiwan Mandarin and Taiwan's own idiom. It follows the Taiwan dubs of Hong Kong films, which turned a Cantonese curse into 香蕉你個芭樂 ("banana your guava"), and the release takes its name from that line. Everyday words take their Taiwan forms (巴士 becomes 公車, 的士 計程車, 軟件 軟體); Hong Kong's proper names stay (KMB, Citybus, the Star Ferry, every place name). The game now starts in your device's language: the browser version and the Android app follow the browser's languages, the desktop version the operating system's. zh-HK, zh-MO and Cantonese (yue) give Hong Kong Chinese, zh-TW Taiwan Chinese and Japanese 日本語; other Chinese goes by the time zone (Simplified Chinese gets Taiwan Chinese, the nearer to Mandarin), and anything else English. A language you pick yourself is kept. Also: 89 strings missing from English and Japanese are filled in, and on phones the Maps panel no longer fails when opened before a map is chosen.

## New in v6.2.13

The sky around the map is no longer one flat colour. It runs from the zenith down to the horizon and carries a layer of slowly drifting cloud, both following the hour (deep blue with white cloud at noon, gold in the last hour of daylight, coral under a grey-violet band at sunset, purple with pink-violet cloud at dusk, stars at night) and the weather (more cloud, greyer and darker through cloudy, showers and rainstorms, racing cloud under a typhoon signal). It is built to cost next to nothing: two extra quads a frame, half a megabyte of texture painted once, no redrawing, and nothing at all while the map fills the view; the browser version's compatibility (Canvas) mode keeps the plain colour. The phone version is out of beta: the Beta notice and badge are gone, the news strip scrolls its headlines as a marquee and a tap on it opens the Heung Shing Forum (taps used to fall through to the map), and the saved cities list shows each city as a card that fits the screen, with nothing over its title or Close in a city. In the 18-district campaign, the chapter map opened from a city (after winning a chapter, say) now saves and leaves the city and opens full screen over the title screen, instead of under the city's own bars. In the browser version and the Android app, a new version found before any city is open now installs without asking; in a city it still asks, and saves first.

## New in v6.2.12

Tram stops, metro stations, ferry piers and light rail stops get signs of their own in Transport Mode, each in the style of the real thing. A tram stop's sign is white over tram green with both ways' stop codes (01E Eastbound, 04W Westbound, numbered as the real trams are) and the tram head-on in a white disc. A metro station's is a mosaic platform wall in the station's own colour, its name in bold over English: the 17 real stations we know wear their real colours (Prince Edward purple, Tsim Sha Tsui yellow, Central red), any other a fixed one of the same palette, with the colours of the lines that call underneath. A pier wears an old pier's plaque, brush-lettered on off-white in a dark frame, with small boards hung below for where its ferries sail. A light rail stop has the navy platform board with the yellow LRV, and its route numbers on the vermilion band below. They show as the bus stop signs do (in Transport Mode, at 1x zoom or nearer, one switch in Settings for all of them); click one to rename the station, or, with that kind's line tool, to pick it. Stations are now named after the place they stand in rather than "Metro Station 3": two or three in one place get (North)/(South) or (West)/(East), as the real 大興（北）and 大興（南）, and renaming one to an empty name gives it back its place's name. Light rail lines get proper route numbers by their length (5xx short, 6xx middling, 7xx long, from 505, 610 and 705), never two the same.

## New in v6.2.11

Bus stops get real-looking signs in Transport Mode: a KMB red disc with a black name board, or a Citybus yellow upright board (Settings → Bus stop sign design, saved with the city). Each sign shows the routes that call there, stays readable even when the stop is behind a tower, and works with a mouse or a finger: tap the route board while editing a route to add or remove the stop, or the name board to rename it. Signs can be switched off, and hide when zoomed out below 1x. Real maps (the 24 presets, random Hong Kong windows and the whole territory) now name their ground after 212 real places and estates from the Lands Department, so the harbour map has Central on one side and Tsim Sha Tsui on the other, and a new stop is simply called after the place it stands in; made-up maps keep the shuffled 18 districts, and your own district signs still win. In the browser version, if a phone's graphics stop working the game saves and reopens in compatibility (Canvas) mode instead of reloading again and again, and starting a new city on a phone no longer pops the keyboard up straight away.

## New in v6.2.10

A big city runs lighter and faster on a phone, at top speed above all. The game now draws only what is on screen: in a large city at night over a third of what it drew each frame was off screen, which cost time and left garbage for the browser to clear. In a test on an emulated phone the frame rate nearly doubled and the garbage made at top speed fell by about a third. Festival decorations are held at half resolution on a phone, as night lights already are (the Lunar New Year fair from 120 MB to 30 MB), the dragon boat paddles and the ice cream van now stream, and the thunder is mono. The worst evening (night, a festival, a typhoon and every sound at top speed) went from 392 to 313 MB on most phones, and from 606 to 474 MB on older phones without compressed textures.

## New in v6.2.9

Metro and light rail viaducts now cross the sea (not a typhoon shelter, a ferry pier's berths or the harbour front) and each other's ground track, tram track included: a viaduct over the other railway runs two levels above it, with no pier on its track, and boats and cruise ships pass underneath. A big city at night on a phone holds far less memory: in the browser version long recordings (music, the street and typhoon beds, the dragon boat music, the drums) now stream instead of being decoded whole, metro and light rail pictures load only as they are needed, and the game makes much less garbage at top speed. On a busy phone a 高架站 could take 40 seconds or more to appear, its trains running on thin air; it now appears in a few seconds. The browser version also saves when its tab is hidden, saves and reloads if the phone takes back its graphics memory, and goes back into your city when the page reloads.

## New in v6.2.8

Public housing estates of three blocks or more now have a 冬菇亭, the estates' cooked food pavilion: a 香城茶餐廳 under a tiled roof on its own plaza, with railings, planters, a parasol and diners, at the front of the estate by the road. Its globe lamps light up at night. Taxis now come in the colours each district really sees, after the Transport Department's permitted operating areas: only red taxis on Hong Kong Island and in Kowloon, mostly green taxis in the New Territories where they ply, blue Lantau taxis only on Lantau and at the airport. New 18-district campaign chapters start in their own year, from 1978 for chapter 1 to 1995 for chapter 18; the story and the goals are unchanged, and runs already under way keep their years.

## New in v6.2.7

Dual roads on a phone now work as on a computer: any length (one tap lays two tiles), both lines shown in the preview, and up and down slopes as an ordinary road goes. Before, a phone treated a dual road as a flyover, with its nine-tile minimum and no slopes. A central reservation on raised ground now stands on the road; it was drawn at sea level, below it.

## New in v6.2.6

The central reservation's hedge and hedge-and-trees kinds are now kerbed flower beds: new art of low hedge with red, yellow and pink flowers, in five lengths with an oval bed at each end, mixed along each road so no two look alike; the trees stand in the beds. Palm planters are more common: a tenth of the lots along the road as shops or offices of medium density or more is now enough (it took nearly a fifth, all high-density). Importing a city in the browser is more reliable: picking a save could occasionally do nothing.

## New in v6.2.5

The road tool has a fourth kind, 雙線來回 (Dual road): one drag lays a road two lanes each way. Every road two tiles wide (old saves too) now gets a central reservation where it runs straight, chosen by what stands along it: palm planters by high-rise shops and offices, pavement railings on a kerb along busy high-rise homes, a hedge with trees in green open areas, a hedge elsewhere. It stops a tile short of every end and junction so traffic can turn and turn back, and gives way to tram or light rail track. Double-headed T lamps stand on it every 30 m and light both carriageways at night. The lamps and planters are Norton's art, squared to the game's isometric view. Fixed a level-crossing deadlock: a car waiting at a light rail crossing's red light was counted as on the track, so the train waited for the car and the car for the light, and the roads around stopped for good.

## New in v6.2.4

Traffic no longer draws one vehicle inside another. Every vehicle keeps its own length and a small gap behind the one in front; vehicles keep a junction clear while another crosses or turns in it; buses of one route keep apart instead of bunching, and wait for the cars ahead. At a terminus a bus or tram stands parallel to its stop, then pulls forward and turns round; a two-car light rail set stands on one track and reverses, instead of splitting across both. Bridges and undersea tunnels carry the traffic between their two ends, so a long suspension bridge is no longer empty in the middle. A suspension bridge's far anchorage no longer shows through the deck, and street furniture no longer stands in the sea under a bridge. Overhead gantry direction signs, placed after the Transport Department's Transport Planning and Design Manual, now stand on the approaches to flyovers, suspension bridges, undersea tunnels and roads out of the district: a panel over each lane with an arrow down to it, the destination in Chinese and English, blue (green onto a suspension bridge), lit at night, never at a junction.

## New in v6.2.3

Public and HOS housing estates now generate traffic. A building's traffic used to count only if a road lay within two steps of its first tile, while a lot develops with a road anywhere within five tiles. So every estate block, set back in its estate's gardens, and about a fifth of a city's people, added no traffic at all. Traffic now leaves each lot by the road nearest it, and an estate's blocks use the roads around the estate. Buildings' traffic is scaled so that a city's overall traffic stays where it was: the 太子 showcase is 0.266 before and 0.268 after, and none of the campaign chapters' starting towns gets busier. The road in front of the showcase's estates goes from 0.05 to 0.51.

## New in v6.2.2

Phones now keep building art compressed on the GPU. The web build makes an ASTC 6x6 copy of each building picture (a ninth of the memory of the usual RGBA), and a phone browser that supports ASTC loads those copies instead of the WebP. The 太子 showcase with a long suspension bridge now peaks at 284 MB on a phone, down from 483 MB, and the phone downloads 43.5 MB of building art instead of 136 MB. Phones without ASTC, computers and the desktop app keep the WebP. If a compressed picture fails to load, the game loads the WebP in the same pass. `npm run test:memory` checks both paths before every release. The official site's gallery adds screenshots of a public housing estate, a flyover and the suspension bridge.

## New in v6.2.1

Phones no longer close the game after a while of play. A big city at night held about 1.2 GB: every building model's four night pictures, loaded and never let go, and a suspension bridge's cables drawn as a picture per tile. In a browser, night art now loads only for the buildings on screen and is let go past a budget, a phone uses two night variants at half size, and the cables are drawn from three small shared pictures. The 太子 showcase with a long suspension bridge now peaks at 477 MB on a phone (textures 396, heap 89), checked before every release by `npm run test:memory`. The release is renamed 【天橋底下】.

## New in v6.2.0 — 【天橋底下】 / 【Under the Flyover】

Choose Ground, Flyover or Suspension Bridge in the road tool on a computer or phone. Flyovers climb four tiles at either end and cross roads, ground-level metro and light rail, or water; traffic on the bridge and the road below stays on its own level. Suspension bridges span at least ten water tiles, with Tsing Ma-style towers, cables, night lighting and sea reflections. Ground roads can now cross light rail at level crossings. Demolishing a bridge deck preserves the road or track below, and existing saves remain readable.

## New in v6.1.3

Tuen Mun's first star now counts cross-district bus routes when passengers have boarded at the off-map stop but have not yet returned to alight in town. Buses still outside at month end no longer cause carrying-route KPIs to be missed. Live off-map ridership statistics are populated too. Empty and suspended routes remain excluded; regression coverage includes month-end star awards and save reloads.

## New in v6.1.2

Zone a Science Park directly from the industrial tool on a computer or phone: only research buildings grow there, with demand driven by education and research policies. General industry also responds to local consumption and commercial supply chains; existing industry can still convert naturally at 80% higher education. Chapter 2's second star now needs 1,500 bus riders a month, down from 3,000. Directly zoned research buildings count toward its Science Park and 300-job objectives.

## New in v6.1.1

Phones stop closing the game after a while: the browser version kept every song the jukebox had played decoded in memory (65-104 MB a song), so half an hour of shuffle held about 500 MB of music and the phone shut the game; now only the song playing is kept. A UFO over a young city with few places to visit no longer throws an error on every frame.

## New in v6.1.0 — 【屋邨仔】 / 【Estate Kids】

Public and HOS housing estates are planned whole. A dragged 公屋 or 居屋 area is one estate, laid out as the Housing Authority lays one out: rows of blocks a tile apart around a central garden, with a community centre at 4 blocks, a market by the road at 6 and a ball court at 8 (an HOS court gets a community centre at 6 and no market). The open space meets Hong Kong's planning standard of 1 m² a person, and every leftover tile becomes a park, the first 2x2 a basketball court, so no tile stays stuck empty. Blocks open one at a time, every block of an estate in one design, with estates taking 和諧式, Y型 and 舊長型 (and 安泰苑 and 十字型 for HOS) in turn. A hillside site is planned terrace by terrace, its slopes planted with trees; an 8x8 public site takes the 安泰邨 estate art. The drag (on a computer and a phone) shows the plan, its population and open space, and hints when one more tile would fit another block. The community centre and market are built from the estate's inspect panel once half its blocks are lived in. Old public and HOS zones turn tiles no block can ever fill into sitting-out areas. Chapter 1 now zones private homes only.

## New in v6.0.15

The light rail on a phone: the transport page has 輕鐵 (Light Rail) track, with its ground or elevated choice, stations, and lines tapped station by station, as on a computer. Until the Legislative Council passes Light Rail Funding (at 15,000 people) it says so, and chapter 7's 屯門 mission card now tells you how the light rail opens.

## New in v6.0.14

On a phone the bulldozer now takes up metro, tram and light rail track, tram stops and light rail stations, as on a computer: a stop or station first, then its track, the road under it left. A new 地底 (Underground) switch on the phone bulldozer reaches metro tunnels. Sandbox mode now works on the full Hong Kong territory map ($1 billion), and a new city opens with land in view instead of the middle of the harbour. The education panel counts homes only: map quarters with no homes show a dash, and the city average shows where education is heading; education also catches up faster. A new character in chapter 5: 夏慧BB at the Wong Tai Sin Temple.

## New in v6.0.13

Brighter nights: a rainy night is no longer near-black - the rain's wash and the cloud cover no longer stack on the night's darkness, so a black-rain night is now as bright as a clear night used to be - and a new 🌙 Night brightness setting (Standard / Bright, the new default / Brightest) in the View menu. Sandbox mode, a switch when founding a city: $1 billion for the city and the transport company, every building unlocked, no medals. Singh has his turban, and seventeen characters of The 18 Districts have new names (如花, 叉燒炳, 東方升, 達聞西, 雪雪B, 火雞姐, 生抽王 and more).

## New in v6.0.12

New cities can grow after zoning high-density public housing, commerce and industry around a coal plant: vacant zones receive a power connection but only actual buildings draw electricity. This fixes the false overload that pushed all three demand bars below zero, on ordinary maps and the full territory. The website now totals downloads across every GitHub release, so older downloads no longer fall out after 100 versions.

## New in v6.0.11

The 18 Districts' new buildings light up at night: the community centre, the Kowloon Walled City Park (hundreds of tenement windows and its street stalls), the Wetland Park, the Kai Tak cruise terminal and Sha Tin Racecourse now have baked night art - lit windows and their lamp posts - instead of only darkening. The cruise ship has its cabins lit at night with proper navigation lights (white masthead and stern lights, a green or red sidelight), darkens with the other boats, and leaves a wake while it sails.

## New in v6.0.10

The jukebox shuffles: a new 🔀 Shuffle mode plays every track once in a random order and moves on to the next song when one ends, and the browser version (phones and the Android app included) now starts on it instead of looping one track; the mode you pick is remembered, and a phone shows which one is on. On a phone, a typhoon shelter's outline no longer stays on the map after its panel is closed.

## New in v6.0.9

The 18 Districts picks up where you left off: the chapter map offers to continue a chapter from its latest save, or to start it again, and says when you last played it. Starting chapter 1 again asks whether to watch the prologue first. Eleven more characters have faces - the news anchor, the education officer, the factory owner and the workers' rep, the reporter, the youth volunteer, the film producer, Temple Street's claypot-rice boss and fortune teller Master So, the Tai O granny (chapter 10's own character) and a new Wonder Boy Biu - and chapter 16 has a City Super League night with its football commentator. The chapter map fits phones held either way in all three languages.

## New in v6.0.8

New art paid off from The 18 Districts' list. Sha Tin Racecourse is a new landmark on a 6x12 lot - Norton's painting cut into two 6x6 halves that the game joins (and mirrors) whichever way the map is turned - and the Wetland Park a new 4x4 one that cleans the air round it; chapters 6 and 8 now ask for the real buildings instead of the stadium and flagship park that stood in. The community centre and the Kai Tak cruise ship have their own art (four headings for the ship), the port master has a face, and chapter 14 ends on the terminal's opening. Mayor registration offers six new mayor looks named from the HKEAA name list, Captain Cool speaks for aviation, and the council's chief executive is your mayor, by name and face. The official website is redesigned as "Heung Shing 1999" - The 18 Districts' parchment with Hong Kong comic lettering, in the style of a late-90s PC game homepage - with the release history and the gallery on their own pages.

## New in v6.0.7

One look for the game and one for the story: the game's windows, panels and buttons are its own deep green and grey-white (no more blue title bars), and The 18 Districts keeps its parchment, maroon and gold - the chapter map now sits over a painting of the harbour at sunset, with the city's notices kept off it. A shorter About card with the game's icon, the icon without its black corners, the objectives panel docked against the edge on a phone, and chapter 3's pollution objective fixed (it read the city's pollution as a fraction and could not be won). The game is now called Heung Shing Simulator in English and 香城シミュレーター in Japanese.

## New in v6.0.6

Phone fixes: the chapter map of The 18 Districts no longer piles its numbers on top of each other - the map shows small dots and the chapters are a grid of buttons under it. The Bauhinia Medals open from Manage and More, and two round buttons at the lower right turn the map.

## New in v6.0.5

The City of Heung Shing for Android: a small app (APK, Android 7 or later with Chrome) that opens the browser version full screen, sharing its saves with Chrome and always on the latest release. Download it from the official website or the release page; your phone may ask you to allow apps from unknown sources.

## New in v6.0.4

Phone fixes for The 18 Districts: a dialogue closes after its last line on a phone held upright (finishing a chapter's first star could leave it stuck on screen), and a typhoon shelter can be built from a phone - its panel with Build now opens after the basin is drawn and when the inspect tool taps the shelter. New art: the Kowloon Walled City Park (now a 4x4 lot) and the Kai Tak cruise terminal seen from the sea and from the land; in the browser the terminal now turns with the map.

## New in v6.0.3

Mayor registration: before The 18 Districts, give the mayor your name and birthday, then pick a face from 36 Heung Shing characters. In the story the mayor speaks with your name and face, and the chapter map lets you change them. Your birthday month brings Mayor's Day: gold and purple fireworks over every city at eight in the evening.

## New in v6.0.2

The 18 Districts on a phone: the objectives panel no longer sits over the middle of the map. It docks under the top bar (a column on the left when the phone is held sideways), the objectives fold to one line until tapped, and the tutorial says where the phone keeps each tool (Build → Highways) and lights the phone's own buttons. The browser version also shows the prologue's letter again - its backdrop was missing from the web build.

## New in v6.0.1

The browser version no longer sometimes fails to start after a page refresh on slower devices such as phones: one start-up step could run before all of the game's scripts had loaded. Also a campaign fix: the prologue replayed from the title screen (The 18 Districts → Replay the prologue) is visible again - while the showcase city played behind the menu, the cut-scene and its backdrop were hidden with the rest of the game's layers. The website gallery opens with five new screenshots from The 18 Districts.

## New in v6.0.0

The 18 Districts, a story campaign: after the Queen's secret orders, play one chapter in each of Hong Kong's 18 districts, each on its own real district map with a prebuilt start town, three stars to win (the first within 12-24 months), mid-chapter events, a local character for every district and new chapter illustrations. Your progress is kept across saves. The campaign brings new systems to every city: container freight and its lorries, public and HOS housing estates, welfare bills and old buildings to repair or redevelop, a safety index, the Kai Tak cruise terminal, international airport routes with a night curfew, a new Chek Lap Kok map, the Kowloon Walled City park with its film shoots, and the Big Buddha up on its hill. Bus, ferry and metro lines can now run off the map to neighbouring districts. The city news gains a couple's one-time photo diary, and all 36 Bauhinia Medals are now judged, including the Grand Bauhinia for a star in all 18 districts.

## New in v5.11.0

The Bauhinia Medal cabinet belongs to you across all your cities: 36 honours to collect, with 31 currently judged and the rest awaiting their related systems. Open it from the top-bar medal count or the File menu. A new navy-and-brass cabinet brings series, search, earned/unearned filters, sorting and individual objective and award records; phones have a compact collection and detail view. Original enamel Bauhinia medals come in bronze, silver, gold and special finishes, while secret honours stay concealed until earned. Government stock trades now fill along their own price movement, preventing an instant buy-and-sell profit.

## New in v5.10.4

A light rail fix: after ground track crossed a road and street track was laid along the road from that level crossing, every later drag - even over plain open ground - was refused. Only the tiles a drag lays are checked now, and saved cities can build again straight away.

## New in v5.10.3

Light rail and tram fixes, mostly in Hong Kong Territory mode. Street track laid there is now drawn (it was laid and paid for but never showed on the road), and light rail stations can go on roads by the tram stop rules - a narrow road's straight or a dual carriageway's central reservation. Trams and their stops no longer sit below roads on raised land, road tiles no longer show green seams, light rail cars no longer clip through viaducts where a ramp meets the deck, and viaducts built at night no longer keep their night look by day. The Territory minimap is brighter and the ground at night is about 20% lighter.

## New in v5.10.2

Heung Shing Cha Chaan Teng joins the forum with your cafe illustration, a link to caacaanteng.com and five simulated neighbours’ replies. The advert appears when a city starts or loads, then once every six game months; its schedule survives saves and reloads. A new Heung Shing Alliance ticker advert links to the cafe too.

## New in v5.10.1

A light rail fix: ground track now follows the terrain - over one-level rises, across the corners of slopes and sideways along hillsides - instead of being refused midway with a terrain message on land that looks flat. Track tilts to fit each slope, neighbouring pieces always meet at one height where the terrain's own tiles don't line up, and the cars ride it smoothly. The refusal message now names what is in the way.

## New in v5.10.0

The light rail (輕鐵) arrives as a transport system of its own. Once the Legislative Council passes Light Rail Funding - a city of 15,000 at least - the grant goes to the transport company to build it. One track tool lays street track along roads, its own ballasted track over open ground with 45-degree turns, level crossings straight across roads, and viaducts two levels up with ramps put in by themselves. Stations come from a 豐年路-style render with a passengers' crossing at the stairs; cars run single or coupled back to back, queue with traffic on the road and run faster on their own track. At level crossings, traffic lights turn red and cars stop for the light rail. Riders, a flat fare, the company's books, live tracking and opening news follow.

## New in v5.9.0

Hong Kong territory now uses streamed terrain in the original game, with the same city tools, zoning, economy, transport and saves. Only nearby terrain details and visible road/building art are mounted; undeveloped chunks add no city-summary records. The minimap switches between Territory and Region, preserving the original coastline and fixing clicks that previously jumped to the wrong place. Ordinary maps remain the new-city default, with territory listed last. Zoning now refreshes power connections so residential, commercial and industrial lots develop automatically after roads and a power plant are built.

Desktop Chrome rendering tests reached about 60 FPS in an isolated 48,000-road scene; this is not a physical-iPhone or mature populated-city benchmark. Mobile controls remain Beta. Territory saves stay separate from ordinary city saves and can be backed up as `.heungshing` files.

## New in v5.8.2

A small mobile update: the status bar's nav handle is now a compact translucent ☰ button instead of a large labelled bar, a slim always-on ticker mirrors desktop's news/forum strip (with a new setting to turn it off), the status bar's date and time are back, and the Transport mode button now greys out up front when the transport company isn't enabled or unlocked yet, instead of only after switching into it.

## New in v5.8.0

Mobile **Beta** connects its remaining 14 tools, reaching full parity with desktop: metro and tram track, stations and lines; ferry piers and routes; the undersea tunnel; typhoon-shelter basins; terrain shaping; and the waterfront promenade. Mobile now covers all 60 map tools, previewed and confirmed in portrait or landscape before anything is built. Night contrast is also fixed: street lamps and lit building windows keep their full brightness instead of being dimmed by the night overlay.

## New in v5.7.0

Mobile **Beta** adds bus stops with side selection and walking coverage, depots with entrance rotation and road checks, and the complete route, purchase and vehicle-assignment flow. Six daily tools add power lines, tree planting, de-zoning, park and sports-ground styles, and bilingual district signs. Changes are previewed and confirmed in portrait or landscape, with live cost checks and local save/reload support. New power lines refresh connectivity immediately; palm-court construction now charges the displayed $500. Phones still select Mobile Beta automatically.

## New in v5.5.0

Play in a desktop browser with local IndexedDB saves, and download a `.heungshing` city file to back up or move between the desktop and browser editions. No city is uploaded. The browser build uses immutable assets and on-demand building and music loading. The official website displays recorded browser play sessions separately from downloads and page views. AI Cloud news and live coastal bulletins remain desktop features in this release.

Mobile touch controls are **Beta**. Phones automatically use the touch interface; desktop browsers keep the desktop interface. Portrait and landscape support construction drafts, pinch zoom and management panels. Some transport construction and terrain tools are still in development.

Browser build: `npm run prepare:release-assets`, `npm run build:web`, `npm run verify:web`, then `npm run preview:web`. Deployment and release requirements are documented in [the web release specification](docs/web-release-spec.md).

## New in v5.3.0

The transport company can build a railway once the city passes 30,000 people, with $80,000 of government capital for its first line. One track tool lays track underground, on the ground or on viaducts and works out the tunnels, portals, ramps and hill tunnels itself; lines may branch and share track, keeping their trains apart. Stations come underground (only the entrance shows), on the ground (two platforms and a footbridge) or elevated (an island platform). Five-door cars in M-Train or K-Train livery tilt on ramps, light up at night and change at interchanges; fares by distance and the rise in land value round its stations pay a good line back in about three years.

## New in v5.2.0

Roads that meet the map edge head-on now lead on to the neighbouring districts, signposted 「往X」: real Hong Kong neighbours on the district maps. They bring commuters, demand and visitors; industry with no road out and no container port loses a little demand. A new undersea tunnel is dragged from one shore across the sea to the other, with a twin-bore portal on each shore: traffic and transport-company bus routes cross under the water, the portals join the road without a seam and cover passing vehicles correctly from every side, and the tunnel takes tolls by its traffic. Transport-company buses now show from zoom 1.0.

## New in v5.1.0

Random maps can now be grown from scratch: alongside Real Hong Kong, the new Original mode builds a brand-new map for any landform (harbour, peninsula, islands, valley new town, hillside, plain) with real ridges, eroded valleys and ragged coasts, calibrated against Hong Kong's own terrain. The old generator with its straight rivers, flat-topped mountains and dirt dots is gone. Pickers beside the tool menu now stay on screen, so Victoria Park can be built on short windows.

## New in v5.0.0

Found your city on Hong Kong itself. A new start screen lays out the map, name, start year and road set on one page with a large preview. 23 maps of real Hong Kong districts, built at 20 m a tile from the Lands Department's terrain model, are picked from a map of the whole territory, each with an introduction. Every district plays differently: its own demand, tax base, traffic, tourism, wealth, density, jobs, land price and environment, some with a height limit, rated one to five stars for difficulty. Random maps now sample real Hong Kong terrain by landform (harbour, peninsula, islands, valley new town, hillside, plain) instead of the old generator. Hills may run right to the map edge, drawn as a rock face. A city minimap in the corner shows the whole city and where you are looking; new cities start on marked roads.

## New in v4.24.0

Mid-Autumn arrives: a lantern fair in Victoria Park with moon-gazers and picnics, candle-wax melting late at night with police on patrol, a fire dragon winding round a block of old homes, and a full moon in the sky. New Year fireworks light the city on the second day of the Lunar New Year. Lunar New Year stalls are resized to the true 20 m tile and the flower fairs fill with visitors. Large cities run much more smoothly at night, at dusk and while zooming. Existing saves remain compatible.

## New in v4.23.0

The 香城夜繽週 act opens event grounds to a nightly dai pai dong: hawker carts, queues, tables and stools, string lights, park lamp posts and electric boxes, giving way to festivals, with a per-ground on/off switch. A new 2×2 public market. Buildings move to a true 20 m tile, and old cities renew onto it. The Hungry Ghost festival and a larger Lunar New Year fair. The Star Ferry rests overnight and under signal 8; a public transport subsidy act; council news fixes. Existing saves remain compatible.

## New in v4.22.0

Waterfront dragon boat races with six crews, drifting, collisions, spectators and race audio; midnight bun scrambling on three towers with illustrated forum results. Build connected 1×1 event grounds for festivals and Lunar New Year markets. Existing saves remain compatible.

## What the game is

**Build.** Zone residential, commercial and industrial land, lay roads and bridges, place parks, schools, hospitals, police and fire stations and power plants. Buildings grow, upgrade and redevelop on their own with demand and land value; every model is original pixel art, and 133 of them ship pre-baked night textures.

**Run it.** Open a container port and cargo vessels sail in from open water, berth parallel to the quay and exchange cargo. Approve the airport and aircraft land along curved approaches and taxi to their gates. Found the Heung Shing Bus Company: build a depot, open routes, buy buses, and follow any of them with a live tracking camera.

**Govern.** Ten officials sit in the council; special resolutions are priced in months of city income and each member takes a stance. What passes really happens - a football exhibition match, a drone light show every three months - and it all ends up in the Heung Shing Forum and the newspapers, with optional cloud AI headlines if you connect your own key.

**Live through the day.** One displayed day is one game month: sunrise and sunset, weather, rainstorm warnings, typhoon signals, council bills and bus timetables all run on the same clock. After sunset the street lamps come on together and the windows fill in building by building; after 23:00 the towers wind down until half of them show nothing but street lamps, while hospitals and police stations stay lit until dawn.

| | |
|---|---|
| ![Downtown Heung Shing by day](docs/assets/gameplay/citySence.webp) A city that feels like Hong Kong: from public housing to glass towers, with minibuses and taxis driving on the left. | ![Sports grounds, the stadium, Ocean Park and a church](docs/assets/gameplay/sportAndAttraction.webp) Landmarks and leisure facilities unlock one by one as the city grows. |
| ![Low-density waterfront housing, a bridge and a temple](docs/assets/gameplay/newWaterfront.webp) Waterfront living: you set the zoning density, buildings upgrade themselves. | ![Housing on a hillside among autumn trees](docs/assets/gameplay/hillside.webp) Custom terrain - hills, slopes and woods are part of the map. |
| ![Rose Garden International Airport with an airliner on the runway](docs/assets/gameplay/airport.webp) The airport in operation, beside a bilingual district sign you named yourself. | ![The container port at night with cranes lit and ships berthing](docs/assets/gameplay/containerPort.webp) The container port works through the night. |
| ![Transport mode: the bus fleet list and live tracking cameras](docs/assets/gameplay/busTycoon.webp) Run your own bus company with per-vehicle load factors, takings and tracking cameras. | ![A residential district just after seven in the evening with windows lighting up](docs/assets/gameplay/nightSence2.webp) Night begins with the street lamps, then the windows come on one building at a time. |
| ![The Big Buddha lit up at night beside a neon street](docs/assets/gameplay/buddhaAtNight.webp) Landmarks stay fully lit until one in the morning. | ![The harbour on a rainy night](docs/assets/gameplay/rainyNight.webp) Weather on the sky clock: rain, mist, warnings and typhoon signals step up and down. |
| ![The council window with a special resolution and each member's stance](docs/assets/gameplay/legislativeCouncil.webp) A council, not just a menu: resolutions priced in months of income. | ![A forum post with the New Year fortune-drawing newspaper](docs/assets/gameplay/heungShingForum.webp) The Heung Shing Forum discusses everything, with illustrated newspaper pages. |
| ![A forum news post about a drone that crashed mid-show](docs/assets/gameplay/news.webp) What the council passes really happens - and makes the news when it goes wrong. | ![The residential overlay minimap with custom district names](docs/assets/gameplay/minimap.webp) Overlays and the districts you named, on one minimap. |

More screenshots: `docs/assets/gameplay/` (the same set the website gallery uses).

## Features

- Zone residential, commercial and industrial districts at three densities; buildings grow, upgrade and redevelop with demand and land value.
- Build roads and bridges, parks, schools, hospitals, police and fire stations, power plants, temples, churches and a growing list of landmarks (Ocean Park, the stadium, the coliseum, Murray House, the Big Buddha, the Space Museum and more).
- A real day/night cycle: one displayed day is one game month with real month lengths and leap years. Every calibrated model ships four baked night textures (peak, half-lit, deep night, street lamps only); each building picks its own from its tile seed, so the city lights up at dusk and dims after midnight block by block, while emergency services stay lit all night.
- Hong Kong weather on the same clock: conditions hold for hours, rainstorm warnings step amber/red/black with hysteresis, and typhoons arrive every few displayed days in season, climbing from Signal 1 to 10 and back over a day to a day and a half.
- A Legislative Council with ten officials: special resolutions priced in months of city income, real effects when passed, and follow-up news.
- The Heung Shing Bus Company (transport expansion): depots, routes, fleet purchases, maintenance and breakdowns on displayed time, per-vehicle load factors and takings, and live tracking cameras.
- Container ports with cargo vessels that sail in from open water, berth parallel to the quay, exchange cargo and sound their horn; Rose Garden International Airport with aircraft landing along curved approaches and taxiing to their gates.
- A weather-aware ice cream van that pulls up beside schools and attractions by day, plays its melody and merges back into traffic.
- Bilingual Hong Kong-style district signs; each sign defines a local news area whose traffic, education, health, pollution, land value and population feed headlines. Rename districts and the city itself any time.
- The Heung Shing Forum, illustrated newspapers, district news tickers, an annual temple fortune draw, a stock exchange tied to the economy, and optional cloud AI headlines (bring your own Ollama key).
- Classic overlays for pollution, crime, fire risk, population, land value, electricity and power plants; a minimap; map rotation; the viewpoint, zoom and rotation saved with every city.
- Budget, taxes, loans, department funding and city policies; a local SQLite save system with autosave.

## Electricity System

- Different building types consume different amounts of electricity.
- Different power plants have different output, upkeep, pollution, fire risk, and usable lifespan.
- Old plants gradually lose output and eventually become abandoned.
- Power shortages slow growth and can stop city expansion.
- The electricity overlay shows city power status and load.

<img width="1081" height="722" alt="Electricity overlay showing city power status and load" src="https://github.com/user-attachments/assets/f591c047-768d-4117-8dd6-63a1b41d33c4" />


## Requirements

- Node.js 22 LTS

## Run

```bash
npm install
npm start
```

Open http://localhost:3000/ in your browser.

## Desktop Development

### Optional AI news

AI headlines are optional and use Ollama Cloud with `gpt-oss:20b` preferred.
Local model execution is disabled so the game cannot consume player CPU or
memory. All simulation and rule-based news continue to work without a cloud
account, and models are not bundled into the Windows or macOS installers.

No API key is included in this repository, GitHub Actions, or any installer.
After installing the game, each player opens **Settings → AI News**, pastes
their own Ollama API key once, chooses an available model, and enables AI
headlines.

Packaged builds encrypt the Ollama Cloud API key and AI choices with Electron
`safeStorage` (macOS Keychain or Windows DPAPI). Browser development stores the
same settings in an AES-256-GCM encrypted file under `.data/`, protected by a
separate owner-only key file. The provider uses Node's built-in `fetch`, so it
adds no native dependency or platform-specific path to the `.exe` or `.dmg`
build.

The browser development flow stays the same. To test the installable desktop version locally:

```bash
npm run electron:dev
```

Desktop saves are stored in the operating system user data folder instead of the project `.data` folder.

## Desktop Updates

Installed Windows desktop builds check the latest GitHub Release after launch and can download NSIS updates in the background. When an update is ready, the app asks the player to restart and install it.

macOS builds currently show a download-page prompt instead of installing automatically because true macOS auto-update requires a signed app.

## Build Installers

macOS:

```bash
npm run dist:mac
```

Windows:

```bash
npm run dist:win
```

The installers are written to `release/`. Build Windows installers on Windows, or use the included GitHub Actions workflow.

For Windows auto-update, the GitHub Release must include the public NSIS setup file, `latest.yml`, and the matching setup `.blockmap`. The workflow patches `latest.yml` so the updater uses the same no-spaces setup filename shown on the website.

## Release Flow

Use semantic versions in `package.json`:

- `2.0.1` for bug fixes
- `2.1.0` for gameplay/content updates
- `3.0.0` for breaking save-format changes

Every release also has a theme name in `package.json` under `releaseTheme`. Use
the same name in the release notes, game About dialog and download website.

To trigger CI installer builds:

```bash
git tag v2.0.0
git push origin v2.0.0
```

## Download Website

The static download site lives in `docs/` and is designed for GitHub Pages. It links to the latest GitHub Release assets:

- `The.City.of.Heung.Shing-2.0.0-arm64.dmg`
- `The.City.of.Heung.Shing-2.0.0-x64.dmg`
- `The.City.of.Heung.Shing.Setup.2.0.0.exe`
- `The.City.of.Heung.Shing.2.0.0.exe`

To publish a new version:

1. Build the installers.
2. Create a GitHub Release for the matching tag.
3. Upload the installer files from `release/`.
4. Push `docs/` to `main`; the `Deploy Website` workflow publishes the site.

## Asset Optimization

`Models/` PNG files are the editable source of truth. Do not maintain a second
set of WebP models by hand. Every desktop build now prepares a content-addressed
release stage automatically as lossless WebP with a maximum source dimension of
1024px:

```bash
npm run prepare:release-assets
npm run verify:release-assets
```

The ignored output is written to `.data/package-assets/Models`. Packaging does
not run defringe or reinterpret antialiased edge colours: the checked-in PNG is
the visual master. Buildings have empty transparent canvas edges removed, while
trees retain their original canvas. Every result is then transparently padded
at the top and sides to the nearest power-of-two dimensions, bottom-centred, so
Phaser 3.60 can generate mipmaps when large source art is minified in-game.
`model-assets.json` preserves each logical PNG identity, maps it to the packaged
WebP, and records its content hash, trim, padding, mipmap eligibility and anchor
geometry. Deleted or replaced source files are reflected automatically on the
next build.

Electron packages exclude source `Models/**` and include only this staged WebP
tree and manifest. `npm run dist`, `npm run dist:mac`, and `npm run dist:win` all
run preparation and verification first. The current 145-model set is reduced
from 151.0 MiB to 95.5 MiB while keeping every visible RGBA pixel bit-exact and
all 145 packaged textures mipmap-safe.

Optional release-pipeline environment variables:

- `ASSET_MAX_DIMENSION` (default `1024`)

Example:

```bash
ASSET_MAX_DIMENSION=1024 npm run prepare:release-assets
npm run verify:release-assets
```

Defringe remains a separate authoring diagnostic and is never applied during
release packaging. To inspect a new PNG without changing the source model, run
a dry scan. Supplying an output directory writes mirrored preview PNGs:

```bash
npm run defringe:assets
npm run defringe:assets -- --match residential3 --output-dir .data/defringed
```

## Controls

- Use the left tool palette to place roads, zones, infrastructure, and power plants.
- Use the overlay buttons to switch map views.
- Use the rotate controls to change the map orientation.
- Click tiles or buildings to inspect details.

## Notes

- The game uses a local SQLite-backed save server.
- Map overlays, plant aging, and power shortages are part of the current gameplay loop.

## License and copyright

Copyright © 2026 nortonyuen-oss, for the portions the developer owns or may license.
The game is proprietary: free play, personal backups and specified sharing are
permitted by [LICENSE](LICENSE). The public source code is not an open-source
license grant. Repackaging, redistribution, derivative releases and asset reuse
require separate permission unless applicable law or a third-party license allows them.

Screenshots, guides and gameplay videos are welcome under the license, including
monetized commentary for content the developer can license. Third-party music and
other restricted content are excluded: the existing Suno free-plan tracks are not
cleared here for monetized videos or streams. Existing valid permissions for older
versions remain unaffected.

See the [copyright page](https://nortonyuen-oss.github.io/heung_shing_simulator/copyright.html),
[third-party notices](THIRD_PARTY_NOTICES.md) and [source inventory](docs/licensing/README.md).
