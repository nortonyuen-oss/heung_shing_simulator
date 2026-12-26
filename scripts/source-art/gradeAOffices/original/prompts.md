# HEUNG SHING SIMULATOR — Grade A Office Collection
## A02–A24 | Production Prompt Pack v1.0

A01 is excluded because it already exists. Each English prompt is self-contained. The architectural designs are original, inspired by Hong Kong commercial architecture and late-1990s isometric city-builder visual language rather than copied game sprites.

### Ground-reference workflow
1. Attach the matching `footprint_NxM_grid.png` (geometry guide) to the image generator. The corresponding `_paved.png` is an optional Hong Kong red-brick and stone-curb visual guide.
2. Generate a single daytime reference orientation first. Preserve exact lot geometry; never resize it independently or change the camera.
3. Inspect the four footprint vertices, wall edges, roof, scale and alpha. Only then request the three additional rotations and night versions using the approved image.
4. Every tile = 20m × 20m; native projected tile = 128 × 64 px. Reference PNGs are drawn at 3× native scale with transparent padding. A non-square parcel is a parallelogram, not a symmetric rhombus: both grid axes still have slope ±1/2.
5. Floor counts are target visual massing, not real-world property data. High-rises may be vertically compressed consistently with the existing game assets.

### Asset index
| ID | Building | Era | Footprint | Real size | Target floors |
|---|---|---|---|---|---|
| A02 | 深啡色玻璃幕牆大廈 | 1980–1990 | 2×2 | 40m × 40m | 28 |
| A03 | 米白色花崗岩金融大廈 | 1980–1990 | 2×2 | 40m × 40m | 32 |
| A04 | 金色反光玻璃商廈 | 1980–1990 | 2×2 | 40m × 40m | 30 |
| A05 | 深藍色玻璃退台式大廈 | 1980–1990 | 2×2 | 40m × 40m | 38 |
| A06 | 雕塑式雙子商業大廈 | 1980–1990 | 3×3 | 60m × 60m | 40 |
| A07 | 深色玻璃方柱式商廈 | 1990–2005 | 2×2 | 40m × 40m | 45 |
| A08 | 銀藍色鋼結構大廈 | 1990–2005 | 3×3 | 60m × 60m | 55 |
| A09 | 三角形尖頂商廈 | 1990–2005 | 3×3 | 60m × 60m | 60 |
| A10 | 圓弧玻璃幕牆大廈 | 1990–2005 | 2×2 | 40m × 40m | 35 |
| A11 | 八角形金融大廈 | 1990–2005 | 2×2 | 40m × 40m | 42 |
| A12 | 商場連雙子辦公大樓 | 1990–2005 | 4×4 | 80m × 80m | 38 |
| A13 | 淺藍色全玻璃商廈 | 2005–2020 | 2×2 | 40m × 40m | 30 |
| A14 | 不對稱切角商業大廈 | 2005–2020 | 2×2 | 40m × 40m | 38 |
| A15 | 銀白色垂直線條商廈 | 2005–2020 | 2×2 | 40m × 40m | 25 |
| A16 | 海濱橫向大型商廈 | 2005–2020 | 3×4 | 60m × 80m | 22 |
| A17 | 高低錯落雙子大廈 | 2005–2020 | 3×3 | 60m × 60m | 36 |
| A18 | 商場平台連甲級商廈 | 2005–2020 | 3×4 | 60m × 80m | 32 |
| A19 | 空中花園式商業大廈 | 2020s | 2×2 | 40m × 40m | 35 |
| A20 | 垂直綠化智慧商廈 | 2020s | 2×2 | 40m × 40m | 28 |
| A21 | 模組式錯層玻璃大廈 | 2020s | 3×3 | 60m × 60m | 42 |
| A22 | ESG 低碳企業總部 | 2020s | 3×3 | 60m × 60m | 25 |
| A23 | 科技企業辦公園區 | 2020s | 4×4 | 80m × 80m | 15 |
| A24 | 超高層國際金融總部 | 2020s | 4×4 | 80m × 80m | 80 |

## A02 — 深啡色玻璃幕牆大廈

Footprint: **2×2 tiles** | 40m × 40m | Native ground bounding box: 256 × 128 px.

```text
HEUNG SHING SIMULATOR — A02
ASSET: 深啡色玻璃幕牆大廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 1980–1990
FOOTPRINT: EXACTLY 2 × 2 grid tiles, representing 40m × 40m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 256 × 128 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_2x2_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 28 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A compact rectangular tower with bronze-brown tinted glass, dark bronze mullions, narrow pale stone piers, a recessed double-height entrance and a modest flat roof with screened mechanical equipment. Deliberately simple corporate silhouette; muted bronze reflections, not mirror gold.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 2 × 2 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A03 — 米白色花崗岩金融大廈

Footprint: **2×2 tiles** | 40m × 40m | Native ground bounding box: 256 × 128 px.

```text
HEUNG SHING SIMULATOR — A03
ASSET: 米白色花崗岩金融大廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 1980–1990
FOOTPRINT: EXACTLY 2 × 2 grid tiles, representing 40m × 40m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 256 × 128 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_2x2_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 32 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A formal ivory granite-clad banking tower, closely spaced vertical stone piers and narrow dark blue-grey window strips, recessed ground-floor banking hall, shallow canopy, polished stone entrance plaza and a clearly stepped mechanical penthouse.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 2 × 2 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A04 — 金色反光玻璃商廈

Footprint: **2×2 tiles** | 40m × 40m | Native ground bounding box: 256 × 128 px.

```text
HEUNG SHING SIMULATOR — A04
ASSET: 金色反光玻璃商廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 1980–1990
FOOTPRINT: EXACTLY 2 × 2 grid tiles, representing 40m × 40m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 256 × 128 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_2x2_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 30 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A restrained champagne-gold reflective curtain-wall tower with thin bronze frames, beige stone podium, gently stepped upper mechanical levels, a roof service enclosure, and a small granite entrance plaza. Warm amber reflections, no excessive shine.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 2 × 2 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A05 — 深藍色玻璃退台式大廈

Footprint: **2×2 tiles** | 40m × 40m | Native ground bounding box: 256 × 128 px.

```text
HEUNG SHING SIMULATOR — A05
ASSET: 深藍色玻璃退台式大廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 1980–1990
FOOTPRINT: EXACTLY 2 × 2 grid tiles, representing 40m × 40m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 256 × 128 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_2x2_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 38 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A dark navy glass office tower with three graduated setbacks toward the top, pale grey horizontal bands, rectangular floor plates aligned with the grid, rooftop mechanical screens and a two-storey recessed stone-and-glass lobby.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 2 × 2 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A06 — 雕塑式雙子商業大廈

Footprint: **3×3 tiles** | 60m × 60m | Native ground bounding box: 384 × 192 px.

```text
HEUNG SHING SIMULATOR — A06
ASSET: 雕塑式雙子商業大廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 1980–1990
FOOTPRINT: EXACTLY 3 × 3 grid tiles, representing 60m × 60m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 384 × 192 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_3x3_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 40 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
An original pair of asymmetrical postmodern office towers on a shared stone podium, with alternating angular projecting bays, subtle teal glass, sculptural setbacks and distinctive stepped crowns. Both towers belong to a single integrated development; keep entrances and tower separation clear.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 3 × 3 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A07 — 深色玻璃方柱式商廈

Footprint: **2×2 tiles** | 40m × 40m | Native ground bounding box: 256 × 128 px.

```text
HEUNG SHING SIMULATOR — A07
ASSET: 深色玻璃方柱式商廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 1990–2005
FOOTPRINT: EXACTLY 2 × 2 grid tiles, representing 40m × 40m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 256 × 128 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_2x2_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 45 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A tall, slender square-plan financial headquarters, black-blue continuous curtain wall, disciplined fine silver mullions, a crisp flat crown, discreet rooftop service equipment, and a restrained granite-clad entrance base with broad recessed doors.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 2 × 2 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A08 — 銀藍色鋼結構大廈

Footprint: **3×3 tiles** | 60m × 60m | Native ground bounding box: 384 × 192 px.

```text
HEUNG SHING SIMULATOR — A08
ASSET: 銀藍色鋼結構大廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 1990–2005
FOOTPRINT: EXACTLY 3 × 3 grid tiles, representing 60m × 60m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 384 × 192 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_3x3_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 55 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
An original silver-blue steel-and-glass skyscraper with a faceted but grid-aligned massing, visible structural ribs at the corners, a layered metallic crown with a short architectural spire, a stone podium and a formal forecourt. Keep the cross-bracing architecturally plausible and the silhouette distinct.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 3 × 3 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A09 — 三角形尖頂商廈

Footprint: **3×3 tiles** | 60m × 60m | Native ground bounding box: 384 × 192 px.

```text
HEUNG SHING SIMULATOR — A09
ASSET: 三角形尖頂商廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 1990–2005
FOOTPRINT: EXACTLY 3 × 3 grid tiles, representing 60m × 60m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 384 × 192 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_3x3_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 60 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A landmark triangular-plan financial tower within a square parcel, blue-grey reflective glazing, lightly emphasized vertical corner fins, a tiered triangular crown and a slender spire. The triangular plan is a deliberate architectural exception to the orthogonal axes; preserve orthographic geometry and the square lot.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 3 × 3 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A10 — 圓弧玻璃幕牆大廈

Footprint: **2×2 tiles** | 40m × 40m | Native ground bounding box: 256 × 128 px.

```text
HEUNG SHING SIMULATOR — A10
ASSET: 圓弧玻璃幕牆大廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 1990–2005
FOOTPRINT: EXACTLY 2 × 2 grid tiles, representing 40m × 40m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 256 × 128 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_2x2_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 35 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A moderately slender office tower with one convex curved facade, blue-green glazing, a rectilinear service core, finely spaced horizontal floor bands, a rounded entrance canopy and a flat equipment-screened roof. Draw the curvature as an orthographic ellipse, never perspective.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 2 × 2 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A11 — 八角形金融大廈

Footprint: **2×2 tiles** | 40m × 40m | Native ground bounding box: 256 × 128 px.

```text
HEUNG SHING SIMULATOR — A11
ASSET: 八角形金融大廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 1990–2005
FOOTPRINT: EXACTLY 2 × 2 grid tiles, representing 40m × 40m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 256 × 128 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_2x2_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 42 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
An octagonal-plan office tower with four broad cardinal faces and four narrow chamfered corner faces, smoky silver-blue glass, restrained vertical metal ribs, a slightly recessed octagonal crown, and a compact stone-clad podium. Maintain consistent chamfer geometry on roof and base.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 2 × 2 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A12 — 商場連雙子辦公大樓

Footprint: **4×4 tiles** | 80m × 80m | Native ground bounding box: 512 × 256 px.

```text
HEUNG SHING SIMULATOR — A12
ASSET: 商場連雙子辦公大樓
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 1990–2005
FOOTPRINT: EXACTLY 4 × 4 grid tiles, representing 80m × 80m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 512 × 256 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_4x4_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 38 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
Two rectangular office towers of complementary heights above a shared four-storey shopping podium, pale stone and green-blue glass facades, glazed mall entrance, rooftop plant and a modest podium garden, discreet service driveway and blank retail sign panels. One integrated complex on one parcel.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 4 × 4 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A13 — 淺藍色全玻璃商廈

Footprint: **2×2 tiles** | 40m × 40m | Native ground bounding box: 256 × 128 px.

```text
HEUNG SHING SIMULATOR — A13
ASSET: 淺藍色全玻璃商廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 2005–2020
FOOTPRINT: EXACTLY 2 × 2 grid tiles, representing 40m × 40m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 256 × 128 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_2x2_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 30 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A clean modern light-blue curtain-wall office tower with narrow aluminium mullions, lightly differentiated facade panels, a transparent double-height lobby, a minimalist metal canopy, slim roof mechanical screen and a small paved entrance plaza.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 2 × 2 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A14 — 不對稱切角商業大廈

Footprint: **2×2 tiles** | 40m × 40m | Native ground bounding box: 256 × 128 px.

```text
HEUNG SHING SIMULATOR — A14
ASSET: 不對稱切角商業大廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 2005–2020
FOOTPRINT: EXACTLY 2 × 2 grid tiles, representing 40m × 40m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 256 × 128 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_2x2_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 38 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
An asymmetrical office tower with one sharply chamfered corner and a controlled step near the crown, blue-grey glazing, pale vertical metal fins and a recessed entrance at the cut corner. One coherent architectural volume rather than random stacked blocks.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 2 × 2 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A15 — 銀白色垂直線條商廈

Footprint: **2×2 tiles** | 40m × 40m | Native ground bounding box: 256 × 128 px.

```text
HEUNG SHING SIMULATOR — A15
ASSET: 銀白色垂直線條商廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 2005–2020
FOOTPRINT: EXACTLY 2 × 2 grid tiles, representing 40m × 40m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 256 × 128 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_2x2_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 25 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A medium-height silver-white office building with evenly spaced slender vertical aluminium fins, pale cyan glass between fins, a simple rectangular floor plate, a crisp horizontal roof parapet and a recessed glass lobby.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 2 × 2 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A16 — 海濱橫向大型商廈

Footprint: **3×4 tiles** | 60m × 80m | Native ground bounding box: 448 × 224 px.

```text
HEUNG SHING SIMULATOR — A16
ASSET: 海濱橫向大型商廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 2005–2020
FOOTPRINT: EXACTLY 3 × 4 grid tiles, representing 60m × 80m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 448 × 224 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_3x4_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 22 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A broad horizontal office building with two linked wings, a long glazed facade, horizontal sunshade strips, a central atrium entrance, landscaped setbacks and a discreet vehicle drop-off. Suggest a Hong Kong waterfront business district without depicting any sea, shoreline or surrounding city.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 3 × 4 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A17 — 高低錯落雙子大廈

Footprint: **3×3 tiles** | 60m × 60m | Native ground bounding box: 384 × 192 px.

```text
HEUNG SHING SIMULATOR — A17
ASSET: 高低錯落雙子大廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 2005–2020
FOOTPRINT: EXACTLY 3 × 3 grid tiles, representing 60m × 60m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 384 × 192 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_3x3_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 36 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
Two contemporary office towers of different heights, one approximately 36 floors and one around 28, grey-blue curtain walls and alternating pale vertical bands, connected by a low glazed entrance podium and a compact landscaped courtyard. One integrated development, not two separate sprites.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 3 × 3 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A18 — 商場平台連甲級商廈

Footprint: **3×4 tiles** | 60m × 80m | Native ground bounding box: 448 × 224 px.

```text
HEUNG SHING SIMULATOR — A18
ASSET: 商場平台連甲級商廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 2005–2020
FOOTPRINT: EXACTLY 3 × 4 grid tiles, representing 60m × 80m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 448 × 224 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_3x4_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 32 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A modern office tower above a three-storey retail podium, a broad glazed mall atrium, clean silver-blue upper facade, podium roof garden with paths and shade trees, subtle ventilation screens, retail windows and a discreet loading bay entirely within the lot.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 3 × 4 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A19 — 空中花園式商業大廈

Footprint: **2×2 tiles** | 40m × 40m | Native ground bounding box: 256 × 128 px.

```text
HEUNG SHING SIMULATOR — A19
ASSET: 空中花園式商業大廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 2020s
FOOTPRINT: EXACTLY 2 × 2 grid tiles, representing 40m × 40m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 256 × 128 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_2x2_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 35 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A slender modern glass tower with two or three genuine recessed sky-garden levels, small trees and planted terraces, vertical sunshade fins and a glazed ground lobby. Sky gardens are architecturally supported by columns and slabs, not floating platforms.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 2 × 2 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A20 — 垂直綠化智慧商廈

Footprint: **2×2 tiles** | 40m × 40m | Native ground bounding box: 256 × 128 px.

```text
HEUNG SHING SIMULATOR — A20
ASSET: 垂直綠化智慧商廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 2020s
FOOTPRINT: EXACTLY 2 × 2 grid tiles, representing 40m × 40m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 256 × 128 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_2x2_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 28 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A sustainable office building with blue-grey glass, ivory aluminium fins, contained vertical planting strips, shaded entry, small green roof and restrained solar panels. Keep greenery limited to designed planters and identifiable facade modules, never a jungle covering the whole building.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 2 × 2 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A21 — 模組式錯層玻璃大廈

Footprint: **3×3 tiles** | 60m × 60m | Native ground bounding box: 384 × 192 px.

```text
HEUNG SHING SIMULATOR — A21
ASSET: 模組式錯層玻璃大廈
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 2020s
FOOTPRINT: EXACTLY 3 × 3 grid tiles, representing 60m × 60m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 384 × 192 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_3x3_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 42 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A composed stack of several large rectilinear office volumes with modest staggered setbacks, mid-blue glazing, white structural bands, recessed planted terraces at the setbacks, roof mechanical screens and a spacious column-supported ground lobby. All projecting masses remain within the parcel.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 3 × 3 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A22 — ESG 低碳企業總部

Footprint: **3×3 tiles** | 60m × 60m | Native ground bounding box: 384 × 192 px.

```text
HEUNG SHING SIMULATOR — A22
ASSET: ESG 低碳企業總部
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 2020s
FOOTPRINT: EXACTLY 3 × 3 grid tiles, representing 60m × 60m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 384 × 192 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_3x3_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 25 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
A broad premium corporate headquarters with high-performance pale blue glazing, deep silver sunshades, a small central atrium, extensive but restrained roof garden, orderly solar panels, sheltered entrance and a compact landscaped forecourt. Distinctly corporate rather than residential.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 3 × 3 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A23 — 科技企業辦公園區

Footprint: **4×4 tiles** | 80m × 80m | Native ground bounding box: 512 × 256 px.

```text
HEUNG SHING SIMULATOR — A23
ASSET: 科技企業辦公園區
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 2020s
FOOTPRINT: EXACTLY 4 × 4 grid tiles, representing 80m × 80m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 512 × 256 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_4x4_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 15 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
An integrated low-to-medium-rise technology campus of two office wings linked by a glazed atrium, pale grey cladding, blue-green glass, accessible central courtyard, shaded walkways, roof gardens and modest rooftop solar arrays. No unrelated standalone buildings beyond the lot.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 4 × 4 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## A24 — 超高層國際金融總部

Footprint: **4×4 tiles** | 80m × 80m | Native ground bounding box: 512 × 256 px.

```text
HEUNG SHING SIMULATOR — A24
ASSET: 超高層國際金融總部
CATEGORY: Grade A office / commercial building
ERA: Hong Kong, 2020s
FOOTPRINT: EXACTLY 4 × 4 grid tiles, representing 80m × 80m in real-world ground area.
GRID SCALE: ONE tile = 20m × 20m; native projected tile = 128 × 64 pixels.
NATIVE GROUND BOUNDING BOX: 512 × 256 pixels, excluding padding and building height.
REFERENCE IMAGE: footprint_4x4_grid.png. Preserve its exact four corners, orientation and axes; use the supplied base as the only ground geometry reference.
TARGET HEIGHT: approximately 80 office floors, visually compressed where necessary to match the existing city assets.

ARCHITECTURE:
An original supertall international financial headquarters with a slender tapering silhouette, precisely repeated blue-silver glass curtain wall, subtly recessed mechanical bands, a clean stepped crown with optional short architectural fin, a generous stone-and-glass podium and formal entry plaza. Emphasize the exceptionally tall skyline silhouette while maintaining plausible structural proportions.

ART DIRECTION:
Create one original, premium Hong Kong Grade A office development as a game-ready isolated isometric building sprite. Use the visual character of late-1990s pre-rendered isometric city-building games (SC3000-era visual language): crisp miniature architecture, muted natural colour, subtle pixel-textured shading, clean material separation, readable rhythmic window patterns and believable architectural detail at small game zoom. Not a copy of existing game artwork.
Include an appropriately scaled commercial entrance, stone or red-brick pavement, a grey concrete curb, and 2–5 period-appropriate Hong Kong street details such as metal railings, low planters, a streetlamp, a litter bin or a fire hydrant. Retain small roof mechanical systems where appropriate. Props must not obstruct the building or exceed the lot. No residential balconies, clotheslines, domestic air-conditioning clutter or random text. No real brand logos.

GEOMETRY — NON-NEGOTIABLE:
Strict orthographic 2:1 isometric/dimetric projection. Each ground and orthogonal roof axis advances exactly 2 horizontal units for every 1 vertical unit, at screen angles ±26.565 degrees. All vertical walls remain vertical; no perspective, convergence or vanishing points. Use the provided 4 × 4 lot without altering its proportions, angles or scale. The footprint is a rhombus for a square lot and a parallelogram for a rectangular lot. Keep tower bases, podiums, entrance plaza and ground props within the exact lot boundary. Roof planes and grid-aligned edges follow the same axes. Deliberately curved or diagonal architectural features remain orthographically projected. Use consistent upper-left lighting with restrained lower-right shadows. Ground anchor = frontmost vertex of lot (bottom-center for square lots). No independent scale changes.

OUTPUT:
One complete isolated daytime building sprite, all parts visible, transparent PNG alpha outside the footprint and silhouette. No background scene, no sky, no roads beyond the base, no labels, no UI, no watermark, no reference grid lines in final artwork. Allow padded canvas above and on both sides, preserve the complete ground corners, no clipping. First produce one reference orientation only.

NEGATIVE PROMPT:
perspective camera, vanishing point, converging verticals, fake isometric, wrong ground angle, stretched or cropped ground, floating building, oversized props, toy plastic, glossy cartoon, anime, photorealistic architectural photograph, painterly concept art, exaggerated bloom, oversaturated colours, random lettering, brand marks, neighboring buildings, fake checkerboard transparency, white backdrop, black backdrop, multiple views in one image.
```

## Follow-up prompt — four consistent orientations
```text
Using the approved daytime reference image as the sole source of architectural identity, generate the three remaining orthographic 2:1 isometric rotations (90, 180 and 270 degrees around the vertical axis). Rotate the actual building geometry, not the camera projection or a mirrored flat image. Preserve massing, dimensions, floor rhythm, glass colour, roof equipment, entrance location and all facade-specific details. Keep lighting from screen upper-left in every view. Preserve grid scale: one tile = 20m × 20m; 128 × 64 native projected pixels. For a rectangular NxM lot, swap its projected grid orientation to MxN after each quarter turn and use the matching ground guide. Export each as a separate isolated transparent PNG; no composite sheet. Check all four corners, complete silhouette and anchor alignment.
```

## Follow-up prompt — night version
```text
Transform the approved daytime building sprite into a matching nighttime version without changing architecture, geometry, footprint, anchor, scale, camera, rotation, roof equipment or canvas registration. Use restrained warm-white and pale amber light in selected occupied office windows, some unlit floors, subtle illuminated lobby and entrance lights, and cool subdued blue-grey ambient materials. Avoid glowing borders, excessive neon and oversized bloom. Transparent alpha outside the silhouette and ground footprint. Keep the same exact registration as the day sprite.
```
