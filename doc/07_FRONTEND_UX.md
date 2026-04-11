# Frontend & UX

Animations, feedback, dopamine loop.

---

## Composable box visual identity (spec)

**Principle:** Box appearance is **generated** from orthogonal layers. We do **not** author ~200 (or any N×M) static “looks.” Each layer owns a **narrow set of visual channels**; layers **blend** via parameterized rules, not by one layer replacing another.

**Layers (in compositing order, conceptually):**

1. **Element (Ngũ hành)** — body: silhouette, surface, primary motion tied to “matter.”
2. **Force (Tứ đại)** — world/field: ambient motion, particles, mild distortion **around** the box.
3. **Emotion** — read: **core visual anchor** (central motif) + time-based cues (pulse, glow rhythm, micro-glitch, sparkles). The anchor is **emotion-primary**, element-secondary.
4. **Rarity** — **intensity & budget**, not a fifth art style: amplifies/dampens layer parameters within safe ranges.

**Player goal:** *“This box behaves differently — it might be better or worse”* is conveyed by **motion + rhythm + ambient context**, not by a unique static texture per row in a spreadsheet.

---

### 1. Element layer (Ngũ hành)

Each element is a **physical metaphor** encoded as **three trait axes** (all are scalar enums or normalized floats in data, not bespoke shaders per combo).

| Axis | Role | Example discrete values (data tokens) |
|------|------|--------------------------------------|
| **Shape language** | Silhouette & edge vocabulary | `sharp`, `rounded`, `organic`, `heavy` |
| **Motion style** | How the mesh/surface moves | `rigid`, `flowing`, `flickering`, `growing` |
| **Material feel** | BRDF + secondary cues (not a single texture) | `metallic`, `liquid`, `matte`, `emissive`, `grainy` |

**Canonical physical reads (design intent, implemented as parameter presets):**

| Element | Shape | Motion | Material | Felt physics |
|---------|-------|--------|----------|--------------|
| **Metal (Kim)** | Sharp, faceted | Rigid, small high-frequency | Metallic, reflective | Hard, cold, precise |
| **Water (Thủy)** | Soft, rounded | Flowing, wavy | Liquid, translucent | Fluid, continuous |
| **Fire (Hỏa)** | Jagged / thin | Flickering, erratic | Emissive + hot core | Unstable, energetic |
| **Wood (Mộc)** | Organic, branching hints | Growing, slow bend | Matte + subtle grain | Alive, flexible |
| **Earth (Thổ)** | Thick, blocky | Slow, weighty | Dense matte / grainy | Heavy, stable |

**Implementation rule:** Element defines **base mesh variant or morph weights**, **material graph inputs** (roughness, IOR, subsurface, emissive curve), and **vertex/wobble masks** — never a final “skin” that already includes force or emotion.

---

### 2. Force layer (Tứ đại)

Force adds **ambient behavior** that is **visually independent** of the element’s base material:

- **Particles** (density, drift field, lifetime, color linked to force token, not element albedo).
- **Screen- or object-space distortion** (subtle refraction, heat haze, ripple) scoped to a **hull offset** so it reads as “environment around the box.”
- **Background motion** (slow scroll, turbulence) that does **not** replace element motion.

**Channel ownership:** Force **must not** override element roughness/metalness as the primary read; it adds **field effects** (particles, distortion, wind lines). If a force needs color, it uses **tint overlays** with blend modes that preserve element hue identity (e.g. additive for energy, multiply for shadow/mass).

---

### 3. Emotion layer

Emotion is the **read layer**: what the player *feels* before reading text.

#### Core visual anchor (mandatory)

Every box has a **single focal motif** — central icon, emblem, or negative-space shape — that the eye locks onto in under a second.

| Rule | Spec |
|------|------|
| **Ownership** | **Emotion** chooses the anchor’s **archetype** (geometry class, silhouette grammar, motion of the core itself). |
| **Element** | **Slight modulation** only: edge vocabulary, facet count bias, wobble mask, material accent on the core (e.g. shard reads sharper under Metal, softer under Water) — **not** a different core archetype per element. |
| **Force / Rarity** | Force may **frame** the core (particles, halo); Rarity scales **size prominence, glow, layer count** — not swap the emotion’s motif family. |

**Data, not bespoke combos:** Each `emotion_id` references a **core preset** (mesh/SVG/procedural params + animation rig). Elements apply **weighted modifiers** from shared tables (same modifier keys for all emotions).

**Example anchor archetypes (emotion-driven):**

| Emotion | Core motif (read) | Notes |
|---------|-------------------|--------|
| **GREED** | Golden **shard** / **coin-like** core | Flat specular reads, tight silhouette, “value” focal point |
| **MYSTERY** | **Shifting orb** / **fog** core | Soft boundary, opacity breathe, silhouette slightly unstable |
| **RISK** | **Unstable fractured** core | Cracks / segments, jitter or separation, reads dangerous |
| **JACKPOT** | **Multi-layer gem** core | Nested facets or shells, stacked refraction/emissive lanes |

| Responsibility | Implementation (composable cues) |
|----------------|----------------------------------|
| **Player-facing signal** | Rhythm of emphasis: anticipation, calm, menace, curiosity, etc. |
| **Core + visual cues** | Core preset **plus** parameterized: `pulse` (scale/bloom cadence), `glow` (emissive envelope), `flicker` (noise-driven intensity), `sparkle` (specular glints), `glitch` (UV/time discontinuity), each with **amplitude + frequency + duty cycle**. |

**Rule:** Every emotion token maps to a **signature**: **anchor archetype** + **small cue set** (e.g. *Greed* → shard/coin core + slow pulse + sharp specular glints). Signatures are **data**, swappable without new shaders per combination.

**Recognizability:** Test without labels — emotions must differ by **core silhouette and motion grammar**, not only hue or timing.

---

### 4. Combination system

**Final appearance** = compose:

`Element (material + motion)` **+** `Force (ambient overlay)` **+** `Emotion (signal)` **×** `Rarity (intensity envelope)`

- **Element** sets *what it is made of* and *how the body moves*.
- **Force** sets *what the space around it does*.
- **Emotion** sets the **central motif** and *how attention is modulated over time* (rhythm, glow, glitch, etc.).
- **Rarity** scales: particle count caps, glow peak, motion amplitude, chroma, post strength — **not** a different identity.

**Example mappings (outcomes of rules, not hardcoded assets):**

| Element | Force | Emotion | Resulting read |
|---------|-------|---------|----------------|
| Metal | Void | Greed | Sharp silhouette, dark metallic base, **pulsing** specular/reflection intensity |
| Water | Air | Mystery | **Flowing** surface gradients, **drifting** soft particles, **slow glow breathe** |
| Fire | Storm | Risk | **Aggressive flicker**, **unstable** emissive envelope, occasional **glitch** spikes |

---

### 5. Avoiding visual collision (blending, not overriding)

Use **strict channel separation** and **blend curves**:

| Channel | Primary owner | Others may only… |
|---------|---------------|------------------|
| Box hull silhouette / surface detail | Element | Force: micro-distortion only |
| **Core focal motif** (central icon shape) | **Emotion** | Element: **modulate** edge/segment/facet/grain; Force: halo only |
| Base albedo / metal/rough | Element | Emotion: tint **envelope**, not permanent recolor |
| Emissive “story” peaks | Emotion + Rarity | Element: baseline emissive for Fire only |
| Particles | Force | Emotion: trigger density spikes on beats |
| Post (bloom, CA, vignette) | Rarity (global) + Emotion (local) | Capped so element contrast remains |

**Composition order (recommended):** render element body → composite **emotion core anchor** (center, emotion mesh/proc + element modifiers) → apply force field (particles, distortion) in shared space → apply emotion **time-varying modifiers** to emissive, UV offset, and post → apply rarity as **global multipliers** with per-channel clamps.

**Uniqueness vs repetition:**

- **Orthogonality:** If two combos share element+emotion but differ in force, the **particle field and distortion** must diverge clearly.
- **Controlled entropy:** Each instance seeds **phase offset** and **subtle frequency jitter** within bounds so identical combos don’t look cloned.
- **No “winner takes all”:** If two layers both want high emissive, use **softmax-like caps** so one layer dominating is a data bug, not a default.

---

### 6. Data model sketch (no hardcoded styles)

Represent each box instance as:

```text
element_id   → preset: { shape, motion, material } + core_modifiers (facet bias, edge sharpness, wobble, accent on core only)
force_id     → preset: { particle_profile, distortion_profile, ambient_motion }
emotion_id   → preset: { core_anchor: archetype + params, cue_weights: pulse, glow, flicker, sparkle, glitch }
rarity_tier  → scalar: intensity_budget, applied as multipliers + caps per channel
seed         → instance entropy (phase, jitter)
```

Rendering code **evaluates** these into shader uniforms and VFX spawn rates. New content is **new rows in presets**, not new composite textures per combination.

---

### 7. Acceptance criteria

- Same **emotion** with two different **elements** keeps the **same core archetype** (e.g. greed shard/coin reads as greed), with **element-appropriate** edge/material modulation only.
- Same **element** with two different **forces** is obvious at a glance (ambient grammar changes).
- Same **element+force** with two different **emotions** differs in **core anchor silhouette** and **rhythm**, not only color.
- **Rarity** changes **punch** without turning the box into a different archetype.
- Artists/designers can add a new emotion or force by **extending the rule tables**, without touching unrelated layers.
