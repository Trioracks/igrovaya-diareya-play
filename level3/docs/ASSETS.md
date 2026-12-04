# Dungeon Rap — источники

- Музыка — локальный мастер проекта `igrovaya-diareya/design/tracks/Чума данжн.mp3`. В сборку вошёл тот же MP3 без перекодирования. Тег записи `Dungeon`, исполнители `Plata Goblina MF GUK`.
- Композиция, одежда и постановка исходят из утверждённых листов 01–11 пакета `IGROVAYA_DIAREYA_LEVEL3_CODEX_BUNDLE_V1`. Рецензируемые роли, геометрия ринга и спрайты реализованы в Canvas. Боксёрские позы, персонажи, ринг и интерфейс нарисованы для уровня.
- `assets/materials.png` — атлас материалов, созданный в ImageGen по утверждённым листам пользователя. Восемь ячеек содержат камень шахты, дерево, вулканический камень, мокрый камень, мшистую кладку, кору, красный лепесток и кирпич зала. Ячейки служат текстурами подвижной геометрии и отдельных предметов.
- `assets/runner-goblin.png` — созданный в ImageGen атлас Гоблина по листам шахты и погони. Два ряда по четыре позы дают бег, прыжок и рывок со спины и анфас. Части атласа размещены по общей опорной точке подошвы.
- `assets/runner-somersault.png` — оригинальные пиксельные фазы сальто вперёд. Три ряда по 32 кадра показывают один оборот со спины, спереди и сбоку.
- `../assets/life-lost.wav` — тот же звук потери жизни, что на первом уровне. Источник и лицензия зафиксированы в [ASSET-LICENSES.md](../../assets/ASSET-LICENSES.md).
- `audio.js` — синтез звуков уровня в Web Audio. Музыка и эффекты сведены одним звуковым выходом при запуске по HTTP.
- Шрифт `Press Start 2P` переиспользован из проекта. Лицензия находится в `assets/PressStart2P-OFL.txt` в корне сборки.

- assets/mine-set.png — оригинальные спрайты крепи с фонарём, скалы, штабеля и осыпи. Созданы встроенным ImageGen по листу 01 и размещены как отдельные объекты в мире шахты. Ближние и дальние скалы и облицовка борта берут камень из того же атласа. Фактура свода использует каменную ячейку materials.png с постоянной плотностью в координатах шахты. Объекты, борта и пол используют общую сферическую проекцию, кромка закрывает основание дальних объектов.

<details>
<summary>Промпт атласа шахты</summary>

Generate ONE transparent PNG game environment sprite atlas for the original pixel game Dungeon Rap. The input six-frame storyboard is STYLE, PALETTE AND OBJECT DESIGN REFERENCE ONLY. Match its dark slate-brown chunky faceted stone, orange amber rough wood, warm contrast, rough dark outline, detailed 32-bit chunky pixel art. Atlas contents EXACTLY four isolated sprites in a clean two by two arrangement with large completely transparent safety gutters in center, and margins on every tile. Top left tile: tall large rough mine LEFT-side timber support, heavy upright post with a diagonal brace reaching to upper RIGHT, offset iron straps with bolts and large hanging amber cage lantern on a tiny chain just inside its diagonal edge; sprite includes a few chunky small stones at its base. It must read clearly as the massive layered near-camera timber+lantern grouping in the storyboard. Top right tile: tall jagged RIGHT-side cave wall outcrop, large angular blocky strata with subtle varied desaturated brown, charcoal and warm edges, bottom grounded on a few big rocks, irregular contour instead of a rectangle. Bottom left tile: compact substantial stack of 3-4 cut logs at the side of the tunnel, warm textured bark, near cut ends facing the lower LEFT and toward the camera, growth rings, chipped wood and small stones. Bottom right tile: squat jagged LEFT-side rocks at base of wall, faceted large rubble, slate-brown with small warm highlights. Camera angles are from lowish level, three-quarter views from INSIDE the tunnel looking forward; no overhead / top-down. Saturated warm amber on the lamp, controlled glow mainly inside its cage; foreground light from above-left. This atlas will be sampled at 384x216 in a world-space runner, so big strong silhouettes and intentional clusters of crisp pixels. No main road, checkerboard, horizon, any character, weapons, gears, no text, panel dividers, no borders, no checkerboard field, no ground plane or solid background; true transparent alpha between and around all four sprites. Large transparent gutters. Pixel art with chunky dark border pixels, directional surface highlights, no 3D shiny realism.

</details>

## Ржавый страж

Оригинальные пиксельные детали шлема, брони, перчаток и молота рисуются в `guard-sprites.js` и кэшируются в прозрачных тайлах. Рука в сцене отрыва и молот в стене используют те же детали, что и спрайт Стража. Для фактуры и цвета использован кадр с рукавицей из листа 02. В сцене с катящимся бревном эти же детали Стража разлетаются как отдельные спрайты с собственной глубиной. Кора, обручи и спил бревна рисуются в `runner-view.js` и проецируются на объёмную сетку из `runner-world.js`. Огонь в арене собран из анимированных пиксельных текстур. Броня и скелет поднимают руки в общей позе. Горящие участки брони постепенно открывают скелет, а затем его собственные пиксели распадаются на осыпающиеся частицы. Сопло и его свет рисуются в `runner-world.js`, огонь и скелет в `guard-sprites.js`. Сторонних изображений для этих сцен нет.

## Поворот и платформы

Кладка тупика и стороны платформ используют камень из существующих атласов шахты. Шахматная плитка стен и пола, кромки трёх разнесённых площадок и продольная потолочная лампа рисуются в Canvas.
