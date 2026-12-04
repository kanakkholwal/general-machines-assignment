# Research: Bangkok plot feasibility tool

Research date 2026-12-04. Confidence: **H** = read in primary text, **M** = consistent secondary sources, **L** = single or unverified source.

## 1. Which plan is in force

- **Bangkok Comprehensive Plan B.E. 2556 (2013) is in force.** Royal Gazette vol. 130, part 41 ก, 16 May 2013. **H**
  - Full text: https://download.asa.or.th/03media/04law/cpa/mr56-bma.pdf (ASA mirror of the gazette; ratchakitcha.soc.go.th returns 403).
- 4th revision: approved by the BMA planning committee 9 Apr 2026; public display 10 Aug to 9 Nov 2026 (closed). Expected in the Gazette around mid/late 2027. Not law yet. **M**
  - https://plan4bangkok.com/ , https://www.nationthailand.com/news/general/40062056 , https://www.bangkokpost.com/thailand/general/3255824
- The gazette's ข้อ 1 sets a 5-year life. The plan still applies because no replacement has been gazetted (all sources treat it as current). The legal mechanism for the extension was not checked. **M**

## 2. Zone pick: ย.7 (orange, medium-density residential)

ข้อ 14: "residential areas next to the inner city, within mass-transit service".

- It has the highest FAR of the medium-density zones, so it is realistic for condos, which is the building type the brief names.
- Every rule binds on a typical plot. Example: a 2,000 m² plot on a 12 m soi.
  - FAR caps floor area at 10,000 m², which is exactly the condo cap that needs a 30 m road or a station within 500 m.
  - A tower of 23 m or more triggers MR 33: 6 m setbacks and a 10 m road.
  - Height is capped at twice the distance to the far side of the 12 m road.
  - OSR 6% (600 m²) ties with the high-rise 30% open-space rule (600 m²).
- The 500 m station exception means a single "near BTS/MRT" input visibly changes the outcome. Good for the "live" demo.

## 3. Rules for ย.7

### 3a. Zoning (Comprehensive Plan 2556, ข้อ 14), all **H**

| Rule                                                | Value                                                                                                                                 |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| FAR                                                 | ≤ 5 : 1 (ข้อ 14 วรรคท้าย (1))                                                                                                           |
| OSR (unroofed open space ÷ total floor area)        | ≥ 6% (ข้อ 14 (2)), and never below the Building Control Act's minimum open space                                                       |
| Permeable planted area                              | ≥ 50% of the open space (ข้อ 14 (2))                                                                                                   |
| Condo (อาคารอยู่อาศัยรวม) > 10,000 m² total floor area | banned unless on a public road with ≥ 30 m right-of-way **or** within 500 m of a mass-transit station (ข้อ 14 (11))                    |
| Hotel > 50 rooms                                    | road ≥ 16 m or ≤ 500 m to a station (ข้อ 14 (8))                                                                                       |
| Commercial use > 5,000 m²                           | 5,000 to 10,000 m² needs a 16 m road; above 10,000 m² needs a 30 m road; either rule is waived within 500 m of a station (ข้อ 14 (12)) |
| Office > 1,000 m²                                   | 1,000 to 10,000 m² needs a 16 m road or ≤ 500 m to a station (ข้อ 14 (13))                                                             |
| Factories                                           | banned except listed types ≤ 500 m² (ข้อ 14 (1))                                                                                       |

- **FAR definition (ข้อ 4):** total floor area of every floor of every building ÷ plot area. **H**
- **OSR definition (ข้อ 4):** unroofed open space on the plot ÷ total floor area. **H**
- **FAR bonus (ข้อ 51 to 57).** Combined cap +20% (ข้อ 57). **H**
  - Affordable or original-resident housing: +20%, bonus floor area ≤ 4× the affordable area (ข้อ 52).
  - Public open space: only in ย.8 to ย.10 and พ.2 to พ.5, so **not ย.7** (ข้อ 53).
  - Public parking near stations: public buildings only (ข้อ 54).
  - Rainwater retention: 1 m³ per 50 m² of plot earns +5%, pro rata up to +20% (ข้อ 55).
  - Green building certification: levels 1 to 4 earn +5/10/15/20% (ข้อ 56).

Neighbouring zones, for the zone switcher later (all **H**, same gazette): ย.5 FAR 4 / OSR 7.5%, ย.6 FAR 4.5 / OSR 6.5%.

### 3b. Building Control Act rules

**Definitions**

| Term                           | Meaning                                                 | Source     | Conf. |
| ------------------------------ | ------------------------------------------------------- | ---------- | ----- |
| High-rise (อาคารสูง)            | height ≥ 23.00 m, measured from ground to the roof deck | MR 33 ข้อ 1 | H     |
| Extra-large (อาคารขนาดใหญ่พิเศษ) | ≥ 10,000 m² total, or on any one floor                  | MR 33 ข้อ 1 | H     |
| Large (อาคารขนาดใหญ่)           | > 2,000 m², or ≥ 15 m tall with > 1,000 m²              | MR 55 ข้อ 1 | H     |

**Road setback (MR 55 ข้อ 41).** Applies to buildings over 2 storeys or 8 m. **H**

| Road width W | Setback                                                         |
| ------------ | --------------------------------------------------------------- |
| < 6 m        | ≥ 3 m from road centreline (applies to any building)            |
| < 10 m       | ≥ 6 m from road **centreline**, i.e. 6 − W/2 from the plot line |
| 10 to 20 m   | ≥ W/10 from the road boundary                                   |
| > 20 m       | ≥ 2 m from the road boundary                                    |

**Height plane (MR 55 ข้อ 44 to 46)** **H**

- Height at any point ≤ 2 × the horizontal distance from that point, measured perpendicular, to the **far** boundary of the nearest public road.
- Height is measured from road or ground level to the highest part of the building. Rooftop structures are excluded (MR 68 amendment).
- Two unequal roads on both sides of the building: use the wider road, if the roads are ≤ 60 m apart and the building's frontage on the wider road is ≤ 60 m (ข้อ 45).
- Corner of two unequal roads: use the wider road, and the building's length along the narrower road must be ≤ 60 m (ข้อ 46).
- Sources: https://infocenter.oic.go.th/FILEWEB/CABINFOCENTER71/DRAWER055/GENERAL/DATA0000/00000019.PDF and https://law.yotathai.com/law/building-characteristics-2543/%E0%B8%82%E0%B9%89%E0%B8%AD-44

**Water setback (MR 55 ข้อ 42)** **H**

- Canal or river < 10 m wide: ≥ 3 m.
- Canal or river ≥ 10 m wide: ≥ 6 m.
- Lake or sea: ≥ 12 m.

**Neighbour setback, walls with openings or balconies (MR 55 ข้อ 50)** **H**

- Building ≤ 9 m tall: ≥ 2 m.
- Building 9 to 23 m tall: ≥ 3 m.
- Blank walls: ≥ 0.5 m. On the boundary only if the building is ≤ 15 m and the neighbour consents in writing.
- Source: https://law.yotathai.com/law/building-characteristics-2543/%E0%B8%82%E0%B9%89%E0%B8%AD-50

**High-rise or extra-large buildings (MR 33, as amended by MR 50)** **H**

- Site frontage (ข้อ 2):
  - Total floor area ≤ 30,000 m²: one side of the plot ≥ 12 m long on a public road with ≥ 10 m right-of-way, continuous to another road of ≥ 10 m.
  - Total floor area > 30,000 m²: the road must be ≥ 18 m.
  - The access strip from the road to the building must be ≥ 12 m wide and clear for fire engines.
- Fire road around the building (ข้อ 3): ≥ 6 m wide, unroofed.
- Setback (ข้อ 4): the outermost part of the building, above or below ground, must be ≥ 6 m from neighbour plots **and** from public roads.
- Open space (ข้อ 6): residential needs ≥ 30% of plot area.
- Source: https://download.asa.or.th/03media/04law/cba/mr/mr35-33-upd69.pdf

**Low-rise open space (MR 55 ข้อ 33)** **H**

- Residential and condo: ≥ 30% of the largest floor's area.
- Source: https://law.yotathai.com/law/building-characteristics-2543/%E0%B8%82%E0%B9%89%E0%B8%AD-33

### 3c. Overlays

- **Aviation:** the legal basis is the Air Navigation Act 2497, s.58 to 60. **H**
  - Building inside an air-navigation safety zone needs written CAAT permission. CAAT issues a free per-site height check in 12 working days.
  - The zones are Ministry of Transport notices: Don Mueang 2540 and Suvarnabhumi 2551, each with a map.
  - The height surfaces themselves were **not extracted** (the zone maps are scanned PDFs).
  - Sources: https://asa.or.th/laws-and-regulations/ava/ and https://www.caat.or.th/certificates-licenses/construction-permit-within-air-navigation-safety-zone/height-inspection-within-air-navigation-safety-zone/
  - Decision: v1 does not model the surfaces. If the plot falls inside either zone, the tool flags "CAAT height check required"; the zone outline is to be traced from the ASA maps.
- **Rivers and canals:** use the MR 55 ข้อ 42 water setback as a per-edge "water" type. **H**
- **Chao Phraya riverside and Rattanakosin height overlays:** not researched. Decision: pick a demo site well away from the river.
- **Flood retention:** zone ล.5 only. Projects of 5 rai (8,000 m²) or more must provide retention of ≥ 5% of plot area (Plan 2556 ข้อ 42). **H.** Not applied to ย.7 unless the ล.5 overlay is set.

### 3d. Parking (MR 7 (2517) and the Bangkok building ordinance 2544)

| Rule                      | Value                                                                                       | Conf. |
| ------------------------- | ------------------------------------------------------------------------------------------- | ----- |
| Condo with units ≥ 60 m²  | 1 space per unit                                                                            | M     |
| Large building            | 1 space per 120 m² of floor area, fractions round up                                        | M     |
| Both rules apply          | take the larger count                                                                       | M     |
| Stall size                | 2.4 × 5.0 m at 90°; 2.4 × 5.5 m at 30° or more; 2.4 × 6.0 m when parallel (ordinance ข้อ 86) | H     |
| Aisle width               | 6.0 m when parking at more than 60°; 5.5 m at 30 to 60°; 3.5 m below 30° (ordinance ข้อ 88)  | H     |
| Vehicle entrance          | ≥ 6 m wide two-way, 3.5 m one-way (ข้อ 88)                                                   | H     |
| Entrance position         | centreline ≥ 20 m from the start of a junction curve (ข้อ 89)                                | H     |
| Car park with ≥ 15 spaces | access must connect to a public road ≥ 6 m wide (ข้อ 90)                                     | H     |
| Fractions                 | round up per use type, take the larger total (ข้อ 85)                                        | H     |

- Sources: https://so04.tci-thaijo.org/index.php/transportandmaritimelawjournal/article/download/263351/179349 , https://www.feasyonline.com/content/detail/1292/ , https://www.iibh.org/kijun/pdf/Thai_02_MRs.pdf
- Bangkok building ordinance 2544, parking clauses (ข้อ 83 to 103): https://download.asa.or.th/03media/04law/cba/bb/bb44-03.pdf , mirror https://www.bsa.or.th/ (ข้อบัญญัติกรุงเทพมหานคร เรื่องควบคุมอาคาร พ.ศ. 2544)
- Gross area per space: a double-loaded 90° bay is 5 + 6 + 5 = 16 m deep, so each space takes 2.4 × 8 = 19.2 m² net. Use 30 m² gross per space to allow for ramps and cores (assumption).

## 4. Client feasibility metrics (what the tool reports)

| Metric                     | Formula                                                                                                                    |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Max total floor area (GFA) | min(FAR × plot area × (1 + bonus), floor area that fits in the envelope, 10,000 m² if the condo cap applies)               |
| Floors                     | number of floors that fit under the height plane; 3.0 m floor-to-floor, 4.5 m ground floor (assumption)                    |
| Open space                 | plot area − footprint; must be ≥ max(OSR × GFA, 30% rule)                                                                  |
| Permeable area             | ≥ 50% of the open space                                                                                                    |
| Units                      | residential floor area × 0.72 efficiency ÷ average unit size (default 35 m²)                                               |
| Saleable area (NSA)        | units × unit size                                                                                                          |
| Parking                    | max(units with ≥ 60 m² × 1, ⌈GFA ÷ 120⌉ if large building); parking floor area ≈ spaces × 30 m²                            |
| Pass/fail checklist        | FAR, OSR, permeable area, each setback, height plane, high-rise frontage, condo 10,000 m² cap, parking provided ≥ required |

**Decision:** parking floor area counts toward FAR. ข้อ 4 says "every floor of every building", and ข้อ 54 exempts parking only for the bonus case, which implies parking normally counts. This is the conservative reading.

## 5. Pre-build data and maths

### 5a. Open data

| Need                   | Source                                                                | Gap and plan                                                                                                                                                                                                                                                                                                                    |
| ---------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Plot                   | User draws it (no cadastre API; DOL LandsMaps refused the connection) | Accept any polygon. Optionally import GeoJSON.                                                                                                                                                                                                                                                                                  |
| Buildings with heights | OSM through Overpass (ODbL)                                           | Height and level tags are sparse in Bangkok (no count obtained; the Overpass stats query timed out). Fallback order: `height` tag, then `building:levels` × 3.2 m, then 3 floors. Overture (GeoParquet, ODbL) as an offline pre-bake option. Google Open Buildings 2.5D covers Thailand, but only as a ~4 m raster, so skip it. |
| Roads and widths       | OSM `highway` + `width` / `est_width`                                 | Width is mostly missing. The user confirms the right-of-way width of each road edge; default by highway class (soi 6, tertiary 12, secondary 16, primary 30). Note that OSM width is the carriageway, while the law uses right-of-way (เขตทาง).                                                                                 |
| Zoning map             | None open (CPD portals 403; plan4bangkok has PDFs only)               | The user picks the zone. One ย.7 demo site is labelled from the PDF map.                                                                                                                                                                                                                                                        |
| Stations (500 m rule)  | OSM `railway=station` + `station=subway/light_rail/monorail`          | Compute the distance live.                                                                                                                                                                                                                                                                                                      |

### 5b. Setbacks on irregular, multi-road plots

1. Tag each plot edge as road (with width W), neighbour, or water (with width).
2. Get each edge's setback distance d_i from §3b, taking the max of the applicable rules. A high-rise sets d_i ≥ 6 m on every edge.
3. Buildable footprint = plot − ⋃ (each edge segment buffered by d_i), using clipper2 (`clipper2-js`) polygon difference.
   - This handles concave plots, short edges and different setbacks per edge, which a uniform inward buffer cannot.
4. If the result is empty or a sliver narrower than a minimum building width (6 m), report "no buildable area".

### 5c. Height plane in 3D

- For each road edge j: H_j(p) = 2 × (dist(p, road boundary line j) + W_j). The far boundary is the near boundary pushed out by W_j.
- Allowed height at a point = min over the governing roads of H_j(p). Apply ข้อ 45/46 to choose the governing road on corner and two-road plots.
- Build the envelope as **stepped floor plates**, not a sloped mesh:
  - Floor k with top height h_k has the plate buildable − ⋃ buffer(road edge j, max(0, h_k/2 − W_j)).
  - This reuses the same offset engine. The plates sum exactly to floor area, and they match how architects read the rule.
- A translucent sloped "sky plane" is drawn on top only for clarity.
- Hard caps:
  - h < 23 m unless the MR 33 frontage rule is met (road ≥ 10 m and frontage ≥ 12 m).
  - GFA ≤ 10,000 m² unless road ≥ 30 m or a station is within 500 m.
  - GFA ≥ 10,000 m² also counts as extra-large, which triggers MR 33 the same way a high-rise does.

## 6. Input limits

| Input                 | Valid range                                               | Outside the range                                                                                            |
| --------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Plot area             | 100 to 50,000 m²                                          | Below the range: "too small for multi-unit". Above it: warn that a master plan is needed, but still compute. |
| Plot polygon          | Simple polygon of 3 to 200 vertices, no self-intersection | Block, highlight the crossing edge, keep the last valid state.                                               |
| Road right-of-way     | 2 to 80 m per road edge; at least one road edge required  | No road edge: "landlocked, not buildable" (MR 55 needs road access).                                         |
| Floors (design input) | 1 to the envelope's maximum                               | Clamp and show which rule binds.                                                                             |
| Floor-to-floor        | 2.8 to 4.5 m                                              | Clamp.                                                                                                       |
| Unit size             | 22 to 200 m²                                              | Clamp. Crossing 60 m² switches the parking rule.                                                             |
| Location              | Inside the Bangkok boundary                               | Outside: "rules not loaded for this area".                                                                   |

## 7. User flow

1. Open the map centred on the demo ย.7 site. Nearby OSM buildings load in 3D.
2. Draw the plot by clicking vertices. Area and perimeter update live.
3. Each edge auto-tags as road when it is within 3 m of an OSM road, otherwise as neighbour. Click an edge to change its type or road width.
4. Pick the zone (ย.7 by default) and the building type (condo, apartment, hotel, office). The station distance is computed automatically.
5. The rules panel shows every rule with its value, its source clause and whether it binds.
6. The 3D view shows the plot, the stepped envelope and the sky plane among the existing buildings. A toggle shows each rule's effect: switching one off grows the envelope.
7. Two or three generated designs (a podium plus tower, a slab, an L or courtyard block), each fitted to the envelope. Each design has a feasibility table and a pass/fail checklist.
8. Change any input and everything recomputes in under 100 ms, with no reload.
9. Export a one-page PDF or a link with the state in the URL.

## 8. Assumptions

- The plot boundary edge on a road equals the road's right-of-way boundary. No planned road widening is modelled (the Plan 2556 ข้อ 44 road projects are ignored).
- Road width means right-of-way (เขตทาง), entered or confirmed by the user.
- The Bangkok building ordinance 2544 does not tighten any MR 55 or MR 33 number used here. Not verified clause by clause.
- Parking counts toward FAR. Basement floors also count.
- Every unit is assumed to have openings on all faces, so neighbour setbacks use the "with openings" values.
- Floor-to-floor 3.0 m (ground floor 4.5 m), efficiency 72%, average unit 35 m².
- No FAR bonuses by default. A toggle covers rainwater retention and green certification.

## 9. Conflicts and calls made

| Conflict                                                                                                            | Call                                                                                   |
| ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| ย.6 FAR: 4.5 (2556 gazette) vs 3.5 (news on the 4th revision draft)                                                 | Use the gazette: the draft is not law.                                                 |
| ย.7 OSR: 5% (my memory) vs 6% (gazette ข้อ 14)                                                                       | 6%, from the primary text.                                                             |
| Gazette citation: part 39 ก vs 41 ก                                                                                 | 41 ก, confirmed on the page header.                                                    |
| Road setback measured from the centreline (< 10 m) vs the boundary (≥ 10 m)                                         | Implement both exactly. The centreline cases need the road width to find the boundary. |
| Neighbour setback for a high-rise: 3 m (MR 55) vs 6 m (MR 33)                                                       | 6 m: the stricter rule wins.                                                           |
| Open space: OSR 6% of GFA vs 30% of plot (MR 33) vs 30% of the largest floor (MR 55)                                | Apply the strictest; the checklist lists each one.                                     |
| Parking: per unit vs per 120 m²                                                                                     | Larger count (both secondary sources agree).                                           |
| Condo parking "1 per 2 families" (old MR 7 translation, iibh.org) vs "1 per unit ≥ 60 m²" (2021 paper, feasyonline) | Per unit ≥ 60 m²: the newer source cites the Bangkok ordinance.                        |
| Plan 2556 legally expired after 5 years (ข้อ 1) vs still applied in practice                                         | Treat it as in force; state it in the UI footer.                                       |

## Open items, not verified

| Item                                              | Blocked or missing link                                                                          | Needed for the build?                              | Status                                                                                                                                                                           |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MR 55 ข้อ 50 neighbour setback                     | sanook.com (secondary only)                                                                      | **Yes**: per-edge setback for buildings under 23 m | Verified via law.yotathai.com                                                                                                                                                    |
| MR 55 ข้อ 33 open space                            | secondary only                                                                                   | **Yes**: checklist item                            | Verified via law.yotathai.com                                                                                                                                                    |
| Bangkok ordinance 2544                            | no URL found at first                                                                            | **Yes**: parking layout                            | Verified via the ASA and BSA mirrors (ข้อ 85 to 90)                                                                                                                               |
| Parking aisle widths                              | not found                                                                                        | **Yes**: parking floor area                        | Verified (ข้อ 88)                                                                                                                                                                 |
| Plan 2556 gazette                                 | http://www.ratchakitcha.soc.go.th/DATA/PDF/2556/A/039/1.PDF (403)                                | **Yes**                                            | Verified via the ASA mirror                                                                                                                                                      |
| MR 55 gazette                                     | http://www.ratchakitcha.soc.go.th/DATA/PDF/2543/A/046/1.PDF (403)                                | **Yes**                                            | Verified via the OIC and BMA copies                                                                                                                                              |
| BMA plan summary table                            | https://webportal.bangkok.go.th/public/user_files_editor/354/aboutcpud/2556/1/06_cpd56.pdf (403) | No: the gazette covers it                          | Not needed                                                                                                                                                                       |
| Zoning GIS                                        | https://cpudapp.bangkok.go.th , https://webportal.bangkok.go.th/cpd (403)                        | Nice to have; the user picks the zone              | **Open**; the workaround is in §5a                                                                                                                                               |
| Cadastre                                          | https://landsmaps.dol.go.th (connection refused)                                                 | No: the user draws the plot                        | Not needed                                                                                                                                                                       |
| Aviation height surfaces                          | https://www.caat.or.th (403 at first)                                                            | Low: pick a demo site outside the zones            | Legal basis verified; surfaces **open**                                                                                                                                          |
| OSM height and road-width coverage                | https://overpass-api.de (502, timeout)                                                           | **Yes**: decides how much fallback is needed       | **Partial**: 22,881 building footprints in bbox 13.74,100.55 to 13.79,100.60 (2026-12-04), so footprints are dense. Height and width tag counts timed out; re-run at build time. |
| Ordinance 2544 rules that override MR 55 setbacks | not checked clause by clause                                                                     | Medium                                             | **Open**; read ordinance ข้อ 41 to 60 (ASA PDF above)                                                                                                                             |
| Riverside and Rattanakosin height overlays        | not researched                                                                                   | No for a ย.7 demo site                             | Out of scope                                                                                                                                                                     |
