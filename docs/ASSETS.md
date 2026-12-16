# FoulFeather asset list

18 images to generate. Each prompt is complete on its own.

## How to generate them

1. Work in order. `player-m-idle.png` comes first because later prompts use it as the style reference.
2. Where a prompt says **Attach**, upload that image along with the prompt.
3. Download the original PNG. Do not use a screenshot, and do not resize, crop or remove the magenta.
4. Save it under the exact filename, in `assets-raw/` at the top of this repo.
5. Regenerate if the number of sprites is wrong, sprites touch each other, or a character's outfit changes between poses. Small pixel flaws are fine.

Colours follow the Aterrador logo: orange `#F69308`, white `#FAFAF8` and near-black `#070301`, with amber and charcoal as in-between shades.

The magenta background is removed during the build. Sprites are also cut apart, reduced to a true pixel grid and matched to the palette then.

## 1. Players

### 1. `player-m-idle.png`

**Used for:** Character select, main hub. Sets the style for everything else.

```text
Square image, 1024x1024. One full-body pixel art character sprite, centred, filling about 80% of the height. A friendly young Bangladeshi man, a university badminton player, short black hair, brown skin, orange short-sleeved jersey with white side stripes, charcoal shorts, orange headband, white court shoes. Chunky proportions, about 4 heads tall. He stands in three-quarter view facing right, relaxed ready stance, badminton racket held in his right hand. The racket has a thin shaft and a small oval head. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. Background: one perfectly flat, solid magenta #FF00FF filling everything behind the subject. No shadow on the background, no scenery, no floor, no glow. Do not use magenta or pink anywhere in the subject. No text, letters, numbers, logos or watermark anywhere.
```

### 2. `player-m-poses.png`

**Used for:** Serve and smash animation, win screen

**Attach:** player-m-idle.png

```text
Landscape image, 1536x1024. Draw exactly 4 sprites in a single horizontal row, evenly spaced, with a wide empty gap between them. Nothing touches or overlaps its neighbour or the image edge. All sprites are at the same scale. All four are the same young man from the attached reference: identical face, hair, outfit, colours, proportions and racket, facing right. From left to right: (1) low ready crouch, racket in front; (2) wind-up, weight on the back foot, racket pulled behind the head, free arm pointing up; (3) jump smash in mid-air, racket arm fully extended overhead and forward; (4) celebrating, both fists raised, big smile, racket in one hand. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. Background: one perfectly flat, solid magenta #FF00FF filling everything behind the subject. No shadow on the background, no scenery, no floor, no glow. Do not use magenta or pink anywhere in the subject. No text, letters, numbers, logos or watermark anywhere.
```

### 3. `player-f-idle.png`

**Used for:** Character select, main hub

**Attach:** player-m-idle.png (for style only)

```text
Square image, 1024x1024. One full-body pixel art character sprite, centred, filling about 80% of the height, matching the attached reference in pixel size, proportions, outline and lighting. A friendly young Bangladeshi woman, a university badminton player, black hair in a high ponytail, brown skin, orange short-sleeved jersey with white side stripes, full-length charcoal track pants, orange wristbands, white court shoes. She stands in three-quarter view facing right, relaxed ready stance, badminton racket in her right hand. The racket has a thin shaft and a small oval head. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. Background: one perfectly flat, solid magenta #FF00FF filling everything behind the subject. No shadow on the background, no scenery, no floor, no glow. Do not use magenta or pink anywhere in the subject. No text, letters, numbers, logos or watermark anywhere.
```

### 4. `player-f-poses.png`

**Used for:** Serve and smash animation, win screen

**Attach:** player-f-idle.png

```text
Landscape image, 1536x1024. Draw exactly 4 sprites in a single horizontal row, evenly spaced, with a wide empty gap between them. Nothing touches or overlaps its neighbour or the image edge. All sprites are at the same scale. All four are the same young woman from the attached reference: identical face, ponytail, outfit, colours, proportions and racket, facing right. From left to right: (1) low ready crouch, racket in front; (2) wind-up, weight on the back foot, racket pulled behind the head, free arm pointing up; (3) jump smash in mid-air, racket arm fully extended overhead and forward, ponytail flying; (4) celebrating, both fists raised, big smile, racket in one hand. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. Background: one perfectly flat, solid magenta #FF00FF filling everything behind the subject. No shadow on the background, no scenery, no floor, no glow. Do not use magenta or pink anywhere in the subject. No text, letters, numbers, logos or watermark anywhere.
```

## 2. Mascot, umpire and birds

### 5. `mascot.png`

**Used for:** Loading screen, tips, empty states, 404 page

```text
Landscape image, 1536x1024. Draw exactly 4 sprites in a single horizontal row, evenly spaced, with a wide empty gap between them. Nothing touches or overlaps its neighbour or the image edge. All sprites are at the same scale. All four are the same mascot: a scruffy, mischievous badminton shuttlecock character. The rounded cork base is its head, at the bottom, with two big expressive eyes and an orange band; the white feathers fan upward like wild hair, with one feather bent and one missing. Tiny arms and legs. From left to right: (1) cheeky grin, waving; (2) determined, leaning forward to fly; (3) dizzy, spiral eyes, feathers ruffled; (4) overjoyed, jumping with arms up. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. Background: one perfectly flat, solid magenta #FF00FF filling everything behind the subject. No shadow on the background, no scenery, no floor, no glow. Do not use magenta or pink anywhere in the subject. No text, letters, numbers, logos or watermark anywhere.
```

### 6. `umpire.png`

**Used for:** Form feedback: waiting, 'FAULT!' on errors, approval on success

```text
Landscape image, 1536x1024. Draw exactly 3 sprites in a single horizontal row, evenly spaced, with a wide empty gap between them. Nothing touches or overlaps its neighbour or the image edge. All sprites are at the same scale. All three are the same badminton umpire sitting on a tall umpire's high chair with a ladder: a middle-aged Bangladeshi man with a moustache, glasses, charcoal blazer, white shirt and orange tie. From left to right: (1) calm, hands on knees, watching; (2) calling a fault, stern face, one arm thrust straight out to the side with open palm; (3) smiling, giving a thumbs up. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. Background: one perfectly flat, solid magenta #FF00FF filling everything behind the subject. No shadow on the background, no scenery, no floor, no glow. Do not use magenta or pink anywhere in the subject. No text, letters, numbers, logos or watermark anywhere.
```

### 7. `bird-fly.png`

**Used for:** Birds that cross the sky and drop feathers, a nod to JU's winter migratory birds

```text
Landscape image, 1536x1024. Draw exactly 4 sprites in a single horizontal row, evenly spaced, with a wide empty gap between them. Nothing touches or overlaps its neighbour or the image edge. All sprites are at the same scale. All four are the same small migratory wild duck in pure side view, flying to the right: charcoal and white body, orange beak. A looping wing-flap cycle, from left to right: (1) wings fully up; (2) wings level, moving down; (3) wings fully down; (4) wings level, moving up. Body position, size and head stay identical in every frame; only the wings change. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. Background: one perfectly flat, solid magenta #FF00FF filling everything behind the subject. No shadow on the background, no scenery, no floor, no glow. Do not use magenta or pink anywhere in the subject. No text, letters, numbers, logos or watermark anywhere.
```

## 3. World

### 8. `campus-skyline.png`

**Used for:** Background behind the court on every screen size

```text
Landscape image, 1536x1024. A wide side-view background strip of a Bangladeshi university campus at night, spanning the full width edge to edge and occupying only the lower half of the image. Everything stands on one straight horizontal base at the bottom edge. Left to right: low burnt-orange brick modernist academic buildings with geometric openings and a few warm lit windows; near the centre, a tall monument inspired by the Jahangirnagar University Shaheed Minar, made of three slender tapering burnt-orange brick columns rising close together; then more burnt-orange brick buildings and rounded tropical trees. Mostly charcoal and burnt orange-brown, darker and lower contrast than a foreground, trees as charcoal silhouettes. The upper half is only the flat magenta background. No moon, stars, clouds or people. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. Background: one perfectly flat, solid magenta #FF00FF filling everything behind the subject. No shadow on the background, no scenery, no floor, no glow. Do not use magenta or pink anywhere in the subject. No text, letters, numbers, logos or watermark anywhere.
```

### 9. `foliage.png`

**Used for:** Foreground layer that moves on scroll and swipe

```text
Landscape image, 1536x1024. A wide side-view foreground strip of tropical plants at night, spanning the full width edge to edge and occupying only the bottom third of the image: dark bushes, banana leaves, tall grass and a few small orange flowers. The left and right edges are similar so the strip can repeat. Near-black and charcoal leaves with thin orange rim light. The upper two thirds are only the flat magenta background. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. Background: one perfectly flat, solid magenta #FF00FF filling everything behind the subject. No shadow on the background, no scenery, no floor, no glow. Do not use magenta or pink anywhere in the subject. No text, letters, numbers, logos or watermark anywhere.
```

### 10. `crowd.png`

**Used for:** Audience beside the court; jumps when you score

```text
Landscape image, 1536x1024. A wide row of cheering university students seen from the front, spanning the full width edge to edge and occupying only the lower 40% of the image, cut off at the waist by the bottom edge. About 14 diverse young Bangladeshi men and women, some wearing hijab, in casual clothes in white, orange, amber and charcoal, some holding plain blank banners, clappers or phones. Simple cheerful faces, slightly dark as if behind the floodlights. Everything above them is only the flat magenta background. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. Background: one perfectly flat, solid magenta #FF00FF filling everything behind the subject. No shadow on the background, no scenery, no floor, no glow. Do not use magenta or pink anywhere in the subject. No text, letters, numbers, logos or watermark anywhere.
```

### 11. `hub-stations.png`

**Used for:** The four tappable places: Register, Bracket, Certificates, News

```text
Square image, 1024x1024. Exactly four separate objects in a 2x2 grid, each centred in its own quarter with wide empty gaps, all front view and the same scale. Top left: a tournament registration desk with a small orange awning, a clipboard and a cup of pens. Top right: a tall electronic scoreboard on two posts with floodlights on top and a completely blank dark screen. Bottom left: a wooden trophy cabinet with glass doors, a glowing rolled certificate with a ribbon, and small trophies inside. Bottom right: a wooden notice board with a little roof and several blank pinned papers. All signs, screens and papers are blank. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. Background: one perfectly flat, solid magenta #FF00FF filling everything behind the subject. No shadow on the background, no scenery, no floor, no glow. Do not use magenta or pink anywhere in the subject. No text, letters, numbers, logos or watermark anywhere.
```

## 4. Items

### 12. `items.png`

**Used for:** Flying shuttle, feather particles, menu and pointer art

```text
Landscape image, 1536x1024. Draw exactly 4 sprites in a single horizontal row, evenly spaced, with a wide empty gap between them. Nothing touches or overlaps its neighbour or the image edge. All sprites are at the same scale. From left to right: (1) a feather shuttlecock in pure side view, cork base pointing right, feathers to the left, cork with an orange band; (2) one single loose white feather, slightly curved; (3) a badminton racket standing vertically, head up, thin shaft, oval head with visible strings, orange frame, black grip; (4) two crossed badminton rackets with a shuttlecock above the crossing, like an emblem. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. Background: one perfectly flat, solid magenta #FF00FF filling everything behind the subject. No shadow on the background, no scenery, no floor, no glow. Do not use magenta or pink anywhere in the subject. No text, letters, numbers, logos or watermark anywhere.
```

### 13. `trophies.png`

**Used for:** Bracket winners and category cards

```text
Landscape image, 1536x1024. Draw exactly 3 sprites in a single horizontal row, evenly spaced, with a wide empty gap between them. Nothing touches or overlaps its neighbour or the image edge. All sprites are at the same scale. From left to right: (1) a large golden champion's cup with two handles and a shuttlecock on top; (2) a round golden medal emblem showing two male badminton players side by side in silhouette, orange ribbon; (3) a round golden medal emblem showing two female badminton players side by side in silhouette, one with a ponytail, white ribbon. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. Background: one perfectly flat, solid magenta #FF00FF filling everything behind the subject. No shadow on the background, no scenery, no floor, no glow. Do not use magenta or pink anywhere in the subject. No text, letters, numbers, logos or watermark anywhere.
```

## 5. Full pictures

### 14. `news-announcement.png`

**Used for:** Default news cover: announcements

**Attach:** mascot.png

```text
Landscape image, 1536x1024. A full scene: a shuttlecock mascot with big eyes shouting into an orange megaphone on a floodlit outdoor badminton court at night, burnt-orange brick campus buildings behind. Main subject in the centre, calm space at the edges so it can be cropped. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. No text, letters, numbers, logos or watermark anywhere.
```

### 15. `news-schedule.png`

**Used for:** Default news cover: fixtures

```text
Landscape image, 1536x1024. A full scene: close view of a badminton net at night with two rackets leaning on it, a wristwatch and a blank paper calendar hanging from the net, orange floodlights glowing behind. Main subject in the centre, calm space at the edges so it can be cropped. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. No text, letters, numbers, logos or watermark anywhere.
```

### 16. `news-results.png`

**Used for:** Default news cover: results

```text
Landscape image, 1536x1024. A full scene: a shuttlecock landing on the court line with a burst of dust, seen from low on the ground, with a blank scoreboard and a cheering crowd out of focus as simple shapes behind, orange floodlights. Main subject in the centre, calm space at the edges so it can be cropped. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. No text, letters, numbers, logos or watermark anywhere.
```

### 17. `certificate-frame.png`

**Used for:** Placeholder certificate background; all text is added live

```text
Landscape image, 1536x1024. A decorative certificate border, perfectly flat and front-on, filling the whole image. Pixel art ornament in orange, amber and black along all four edges, no thicker than 12% of the height, with crossed badminton rackets in the two top corners and shuttlecocks in the two bottom corners, left-right symmetrical. The entire inside is one completely empty, flat white #FAFAF8 area. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. No text, letters, numbers, logos or watermark anywhere.
```

### 18. `key-art.png`

**Used for:** Link preview on Facebook, Messenger and WhatsApp; posters

**Attach:** player-m-idle.png and player-f-idle.png

```text
Landscape image, 1536x1024. A dramatic full scene: the two badminton players from the attached references leap side by side on a floodlit outdoor court at night, seen from a low angle. The man is mid-smash and the woman is ready at the net; a glowing shuttlecock with an orange trail flies toward the viewer. Behind them, burnt-orange brick campus buildings, three slender tapering burnt-orange brick monument columns, and flying ducks. Keep the top quarter as simple near-black sky, where a title will be added later. Style: 16-bit era pixel art, like a polished SNES sports game. Large, clearly visible square pixels on one consistent grid, hard edges, no anti-aliasing, no blur, no soft gradients, 1-pixel dark outline (#070301). Night-time lighting with warm orange floodlights from above. Strict limited palette of orange, white and black: orange #F69308, light amber #EAB35D, dark amber #D28823, burnt orange-brown #7A4310, cream #FCEABE, white #FAFAF8, warm charcoal #2A211B, near-black #070301, plus natural skin tones. No blue, green, red or purple. The subject must stay readable on a black page, so dark areas are warm charcoal rather than pure black and have a thin orange rim light. No text, letters, numbers, logos or watermark anywhere.
```

## No prompt needed

| Asset | Source |
|---|---|
| Aterrador 32 logo | Your SVG. The black square is removed and the empty margin trimmed. |
| JU logo | SVG from Wikipedia, matching the emblem on juniv.edu. The file is unaltered: certificates show it in its own blue, and the dark footer shows it in solid white. |
| FoulFeather title and favicon | Made in code, so a name change is a text edit |
| Court, net, sky, stars, moon, floodlight glow | Code |
| Buttons, panels, form fields, icons, page transitions, dust, confetti | Code |
| Tournament bracket | Code, drawn from live data |
| Sound effects (hit, score, fault), off by default | Synthesised in the browser |
| Fonts: Press Start 2P (titles), Jersey 15 (headings), Hind Siliguri (body text and Bangla) | Google Fonts, open licence, self-hosted |
