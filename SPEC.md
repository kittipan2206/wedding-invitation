# App Specification — Wedding Invitation (นนท์ & เมย์)

> Behavior spec for AI test generation.
> Tests should verify WHAT the app does for each user, not HOW the code works.
> All tests must be written from the user's perspective.

---

## Personas

| Persona     | Description                                                                      |
| ----------- | -------------------------------------------------------------------------------- |
| **Guest**   | Receives a link, views the invitation, RSVPs, writes a guestbook message         |
| **Admin**   | The couple or their helper — manages content, monitors RSVPs via the admin panel |
| **Display** | A screen at the venue showing a live photo slideshow (no interaction)            |

---

## Pages

| Page            | URL             | Who uses it              |
| --------------- | --------------- | ------------------------ |
| Main invitation | `/`             | Guest                    |
| Send invites    | `/card.html`    | Admin (couple)           |
| Venue display   | `/display.html` | Display screen at venue  |
| Photo gallery   | `/gallery.html` | Guest                    |
| Admin panel     | `/admin.html`   | Admin                    |

---

## Two Invitations, One Site

The wedding is two days. Each has its own link; a guest sees only the day they
are invited to. Photos, blessings, hearts and music are shared.

| Link | Day | Names | Garden |
|------|-----|-------|--------|
| `/` | the walimah at the bride's home | bride first ("May & Non") | pastel, rose ink |
| `/non` | the party at the groom's home | groom first ("Non & May") | the same flowers in blue, navy ink |

- Everything that names the couple or the event follows the link: envelope,
  letter, hero, form, page title, calendar entry
- The day at the groom's home is a set of values of its own; the sheet can change
  any of them with the same key behind `non_` (`non_event_date_iso`, …)
- Opening one envelope, or replying to one day, leaves the other untouched
- **Bismillah** heads both cards, as one composed piece of thuluth; the ayah is in
  nastaliq, which leans like the names. When the letter closes it is written first,
  from right to left, before the names. Nothing stands over it; it is never on
  the envelope, never scattered into petals
- **Ayah** (Ar-Rum 30:21, with its meaning in Thai) on plain paper after the hero
  of both cards: ink runs along it from right to left with the scroll
- With reduced motion both are simply there
- `/non` works on the dev server only, until its date and place are known

## Persona: Guest — Main Page (`/`)

### Page Load

- The page shows a loading screen while fetching config from the server
- After loading, the couple's names and event details are displayed correctly
- If the server is unreachable, the page still loads using default values (no crash)
- The page title reads "{Host} & {Partner} — ขอเรียนเชิญร่วม{event}"

### URL Parameters

- `?to=NAME` — the guest's name ("คุณ NAME") appears in the invitation header
- `?to=` (empty) — no name shown, invitation shows generic greeting
- `?goto=rsvp` — envelope animation is skipped; page scrolls directly to RSVP section
- `?goto=guestbook` — page scrolls directly to guestbook section

### Loading Screen

- The couple's names stand on the garden's paper colour with their mark, an "&" in
  a thin ring, between them ("May & Non", on the groom's page "Non & May" in blue).
  They are drawn, not typed: right from the first moment, no font to wait for
- It is the first thing on the screen: it waits for no style sheet, no font and
  not for the couple's settings
- The ring closes as the page really arrives, one step each for the settings, the
  fonts, the 3D envelope's code and the envelope itself
- Whoever is still waiting after three seconds reads "กำลังเตรียมการ์ดเชิญ…"
- Then the names step aside, and the "&" goes to where the wax lies and becomes the
  seal as the envelope comes up under it. Without an envelope (returning visitor,
  `?goto=`) the loader simply fades. Either way it leaves the page for good
- That moment plays without a stutter, also on an iPhone: the envelope is drawn once
  behind the loader, and everything that can wait starts when the wax is in place
- The photo gallery loads with the same mark in its ring

### Envelope Animation

- A sealed envelope with a wax seal is shown on each new browser session
  (sessionStorage — closing the browser and returning replays the experience)
- The couple's names are printed on the envelope front. With `?to=NAME` it
  carries only the guest's name instead: "ถึง คุณNAME", large, in the same
  Thai handwriting as the letter (no doubled "คุณ" when the name already
  includes it)
- The envelope is rendered in real 3D (WebGL) when the device supports it:
  one ivory cotton-paper stock with rounded die-cut corners, soft shadows
  between the layers, the couple's "&" pressed into an uneven puddle of pearl
  rose-gold wax (blue on the groom's page), a small posy held down by it, and
  the couple's names in rose-gold foil. No heart anywhere on it. On a desktop
  screen the envelope and the letter are drawn larger
- While idle, the envelope floats gently and tilts toward the pointer
  (desktop) — it faces the pointer: pointer up-right tips it up and to the
  right — or follows a finger drag (touch); light sweeps across the foil
  names and the wax as it tilts
- **Tilting the phone** tilts the envelope too:
  - Android (and any browser that allows it without asking) follows the
    phone's tilt automatically — including browsers such as Brave that
    expose a permission call but grant it silently
  - iPhone/iPad: a small pill under "แตะเพื่อเปิดซอง" reads
    "เอียงมือถือดูซอง"; tapping it asks iOS for motion access (system
    prompt). Granted → the pill fades, the envelope gives a small wiggle and
    follows the phone. Denied (or no prompt, e.g. an in-app browser that
    blocks it) → the pill quietly disappears and finger-drag still works
  - The pill never shows on Android/desktop, with reduced motion, after
    it was declined this session, or once tilt readings are already
    arriving (permission remembered)
  - Holding the phone still at a new angle drifts back to level within
    ~2–3 s, so any grip reads as "flat"
- Dragging the envelope does not open it — only a tap does
- The 3D envelope loads in the background while the page loader is showing;
  if WebGL is unavailable or the 3D module hasn't loaded within 4 seconds,
  the same envelope is shown as the classic CSS version (identical story)
- Returning visitors (same session) and `?goto=` links never download the
  3D module
- Tapping plays one continuous sequence of about 2.8 seconds:
  - the wax gives a little under the thumb (and a haptic pulse on supported
    devices), lets go of the pocket and goes up with the flap, posy and all. The
    seal never breaks: it carries the "&" between the couple's names
  - the flap bends like paper: its tip trails, runs on and settles; inside it is
    lined with printed flowers, and a few petals come out
  - the letter slides out folded in half, the couple's names in foil on its front;
    light runs across them and turns the pale foil to metal. The envelope sinks to
    make room, so the letter is whole on the shortest phone
  - it comes forward, its front half falls open, and it lies exactly where the
    guest then reads it, with no visible jump
- The CSS version tells the same story more simply: the letter is one card, which
  grows into the readable sheet
- The envelope stands in the same garden as the page behind it: the flowers
  round it lean aside while the letter is read, come back as it closes and
  stay in place while the letter melts away. The envelope is drawn as large as
  a phone allows
- The envelope has no sound effects. The tap itself starts the background
  music, which swells in over three seconds while the envelope opens — unless the guest muted the music on a previous visit
- The envelope can also be opened with Enter or Space when focused (keyboard)
- A "ข้ามไปที่การ์ด" skip button appears after a moment; skipping goes straight
  to the invitation without the letter interstitial
- With reduced-motion preference, tapping jumps straight to the readable
  letter with no animation
- A "เปิดซองอีกครั้ง" button in the footer replays the envelope from the top
  (preserves `?to=`, drops `?goto=`)

### Personal Letter (part of the envelope sequence)

- The expanded letter shows a short personal note before the invitation
- The letter is a smooth ivory sheet with square-cut corners, the couple's "&" in a
  ring pressed in rose-gold foil at the top centre, and a faint crease where it was
  folded; it casts a soft shadow
- With `?to=NAME` the salutation "ถึง คุณNAME" is handwritten onto the
  paper stroke by stroke in a Thai script hand (no doubled "คุณ" when the
  name already includes it); otherwise "ถึงคนสำคัญของเรา"
- The letter mentions the event date (once) and is signed with the couple's names,
  handwritten the same way, on the right
- While reading, the sheet leans toward the pointer (desktop) or a finger
  drag (touch) with a light sheen and shadow that move with it; it also
  follows the phone's tilt whenever the envelope does (see above)
- The message is readable, and the "เปิดการ์ดเชิญ" button works on the first
  tap, about a second after the sheet lies open — the pen may still be signing
- Tapping anywhere on the paper completes all text instantly — the reveal
  never holds the guest hostage
- With reduced-motion preference all text is simply shown at once
- The "เปิดการ์ดเชิญ" button (or tapping outside / Enter / Escape) dissolves
  the letter into the invitation page: the paper melts away outward from
  the point that was tapped (from the button for keyboard), its edge
  bleeding pastel watercolour (pink → lilac → blue), in about 1.2 seconds
- Without WebGL the letter melts into the page as a simple fade;
  with reduced-motion preference there is no dissolve and no pen
- Returning visitors (same session), the skip button, and `?goto=` links
  never see the letter
- A music button is visible on the envelope screen, bottom right, in front of the
  flowers, and looks like the one on the page: it is the same button to the guest,
  which stays put when the page takes over
- A fullscreen button is visible at the bottom left, except where the browser has no
  full screen (iPhone)
- The envelope keeps its proportions, and nothing jumps when the letter lands or
  closes, whatever bars the browser shows. The bouquets at the bottom make one
  move, down to where the page's own stand
- In Safari on iOS 26 and later, upright, the page fills the whole screen: flowers
  and paper show through behind the clock and the address bar, on the envelope, the
  page and every pop-up. Buttons and text stay clear of the bars, and the page is
  back in place after the keyboard closes. Every other browser keeps its bars
- Within the same browser session (sessionStorage), the envelope is already
  open on reload

### Hero Section

- Couple names are one drawn piece: "May" / "& Non" (whoever hosts first) in
  copperplate on two stepped lines, with the Thai names, the event and the home
  small beneath. No ornament. As the letter
  melts away a pen writes them, one name after the other, in about two seconds
  (reduced motion, and returning visitors: already written). The footer closes
  with the same piece, without the Thai line
- The English spelling lives in `config.js` (`groom_name_en`, `bride_name_en`);
  the Thai names come from the config sheet
- Under the names the date in figures, "14 . 03 . 2027" (from
  `event_date_iso`): the same to every guest. The full Thai date is in the
  letter, past the arches and on the details card
- Tapping the names scatters them into petals that swirl and reassemble
  into the names (repeatable; ignored while already animating; disabled
  under reduced-motion preference)
- The first screen holds a small Bismillah, the couple's photo, the names, the
  event, the date and two links. All of it is in view without scrolling on any
  phone, also an old short one with the browser's bars showing (from 320 × 470
  up); lettering, bouquets and gaps shrink with the height that is left
- Where less than 640 px of height is left, the photo would crowd the rest: there
  it waits below, larger, between the ayah and the countdown. This is decided
  once, when the page opens
- The photo stands in an arch grown with leaves behind and flowers in front; any
  portrait photo fits. It shows config `hero_photo_url`; until that is set, a
  temporary photo chosen by the couple (`TEMP` in `hero-photo.js`). Without a
  gallery, or when the photo cannot load, there is no frame
- With `?to=NAME` the envelope and the letter are addressed to "ถึง คุณNAME"
- As the letter melts away the garden opens, in about six seconds: petals blow
  from the guest's finger, the bouquets sway, the long stems grow up, then the names are written, the
  date comes up like ink through paper and one last petal settles beside it.
  Nothing waits for it: the guest can scroll or tap at any time (reduced-motion,
  returning visitors and the skip button: the finished page is simply there)
- When the photo is first in view, leaves climb its arch and the flowers open
  one by one (reduced motion, returning visitors: already open)
- Under the date two small links, "แผนที่" and "ตอบรับ", glide to the map and to
  the RSVP form without changing the address (gone after the wedding day)
- The whole page is a walk through a pastel flower garden: the names stand
  inside a frame of roses, cosmos and hydrangeas; scrolling away parts and
  enlarges the bouquets, as if walking in between them
- Scrolling is free — the page never snaps to or holds on a section — and
  flower layers glide at their own pace, coming to rest just after the finger
- The garden is the backdrop of the hero and of the arches only. Every other
  section is a sheet of plain paper laid over it, ivory and blush only; the
  hero's stems disappear behind the first sheet. Every sheet is cut with the
  same long shallow curve
- A sheet moves a little slower than the one sliding over it, so the paper
  really overlaps (browsers with scroll-driven animation; elsewhere, and with
  reduced motion, the sheets simply follow one another). Loose petals fall in the garden, so never over information or forms
- Between the countdown and the details the guest walks through flower
  arches: each grows toward them as they scroll until they pass under it. The
  wedding date is in sight through the arches from the first step, small and
  hazy, and grows until the day number is nearly as wide as the phone, flowers
  behind and in front of it, while petals drift in and settle round it.
  "เชิญเข้ามาในวันของเรา" hangs over the first arch and is gone once the guest
  walks in. It follows the scroll both ways and never holds the page
- The arches stand in a garden: a pale lawn to the horizon, a white runner
  strewn with petals leading to the date, and beds of grass and flowers on both
  sides that pass the guest as they walk. No arch hangs in the air
- The arches are green from afar and break into flower as the guest comes near;
  petals fall from each one as they pass under it. Two butterflies fly ahead and
  come to rest on the flowers of the date. Hazy hills stand on the horizon
- A few very large blooms, out of focus, slide past close to the lens
- Scrolling has weight: flowers and loose petals lag behind a fast scroll,
  swing once and settle. Cards, forms and text stay still, and text is fully
  there within half a second of coming into view. A mouse wheel or trackpad glides; touch
  scrolling is the phone's own, untouched
- Flowers keep to a few places: the four corners of the hero, the photo arch,
  the arches, one bouquet at the top of the details and of the guestbook, one
  vine up the details card and one up the reply form. None float on their own
- On a phone the music button tucks to the side from the details to the gallery
- Reduced-motion: flowers stay in place, no falling petals, the date already
  standing in its flowers, native wheel scrolling

### Countdown

- The heading counts the days; under the rose the hours, minutes and seconds
  that are left stand on one quiet line, updated every second. No boxes: the
  rose is the one thing to look at, and no flower touches the words. Its stem
  fades out bare: no leaf is cut in half above the numbers
- The rose opens with the calendar: a bud 150 days out, in
  full bloom on the wedding day. Scrolling to it opens it from bud to today's
  stage (reduced-motion: shown at today's stage straight away)
- The heading reads "อีก N วัน เราจะได้เจอกัน" (or "อีกไม่กี่ชั่วโมงแล้ว!" under one day)
- On the wedding day itself (Asia/Bangkok), the countdown is replaced by a
  "วันนี้แล้ว!" banner with the ceremony time and a navigate-to-venue button
- After the wedding day has passed, the countdown is replaced by a thank-you message

### Event Details

- The date row shows the full Thai date format
- Under it the one time there is: "เริ่มงาน 09:00 น. เป็นต้นไป". No meal time is
  given anywhere, on the page or on a picture card; one that is still in the
  sheet is ignored
- Venue card shows the location name
- Dress code card shows the required attire
- The way to the venue is a layered-paper model of the real Satun: true
  coast, hills and roads, with the town ("ตัวเมืองสตูล", 34 กม.) and Hat Yai
  airport (86 กม.) marked with their driving distance. Every name stands on a
  small paper tag; the venue's is the dark one, so it is read first. Scrolling
  draws both
  drives; flowers open where they pass, and a flower arch grows on the venue
  where they meet (reduced-motion: already drawn). Map data is credited below.
  Tapping the
  model opens the venue in Google Maps, same as "นำทางเลย"
- The buttons stand right under the card, before the map: nobody has to scroll
  past the travel notes to find them. The map's credits close the section
- A "Navigate" button opens Google Maps with the venue coordinates
- A single smart "บันทึกปฏิทิน" button adapts to the guest's device:
  - Apple devices (iPhone/iPad, incl. iPadOS reporting as Mac) open the
    wedding event via `/api/ics` — a real URL, so it also works inside
    LINE/Facebook in-app browsers where blob downloads fail silently; inside
    LINE the URL carries `openExternalBrowser=1` so it opens in Safari
  - Other devices open Google Calendar pre-filled with event details
- The non-default calendar option demotes to a small text link in an alt row
  under the buttons ("Google Calendar" / "ไฟล์ปฏิทิน (.ics)");
  on desktop/Android the .ics link downloads the file built client-side
- The alt row also offers "Apple Maps" (Apple devices only) and a
  "คัดลอกที่อยู่" link that copies the venue name with a "คัดลอกแล้ว ✓" flash
  ("คัดลอกไม่สำเร็จ" when the browser blocks clipboard access — never silent)
- Calendar controls flash a "เปิดให้แล้ว ✓" confirmation (with a light
  haptic tick) after use
- `/api/ics` builds the .ics server-side from query params (validated, capped;
  falls back to config defaults), serves `text/calendar` — inline preview on
  iOS, attachment download elsewhere; event times are stored in UTC (Bangkok
  has no DST)

### RSVP Section

- The form reads as a reply letter: the paper carries the same pastel top
  wash as the personal letter and is headed "ถึง {groom} & {bride}"
- Guests can confirm attendance by filling out the RSVP form
- It asks one thing at a time: the name and "มาร่วมงานได้ไหม" first; the rest
  of the letter unfolds with the answer. Guests who are coming are asked how
  many they are (themselves included) and, if they like, for a contact; guests
  who cannot come are left with just the message (their reply is stored with 0
  guests). Changing the answer folds and unfolds the questions again and keeps
  what was typed (reduced-motion: they simply appear)
- An invite link (`?to=NAME`) fills in the guest's name; it can be changed
- Required fields: name, attendance, and the number of guests when attending
- The whole form can be filled in with the keyboard, and a field with a mistake
  is announced to screen readers with what is wrong
- Choosing attendance presses a rubber stamp onto the corner of the reply
  paper — rose ink "ยินดี ♡" for attending, faded ink "เสียดายจัง" for not —
  with patchy real-stamp ink; changing the choice re-stamps
  (reduced-motion: it simply appears)
- Optional fields: contact info, message (max 300 characters)
- A character counter updates as the guest types in the message field
- On submit, the reply is "mailed": the form paper shrinks away, a small
  envelope appears, the letter slides inside, the flap folds shut, a wax
  seal stamps it closed, and the envelope flies off — then the thank-you
  screen appears (reduced-motion users skip straight to the thank-you)
- The thank-you screen addresses the guest by name; when attending it says
  "แล้วพบกันวันที่ {event date}" and offers the same smart calendar pairing
  right there (platform-matched primary button + the other option as a small
  text link); when declining it shows a warm message without calendar buttons
- After submitting, reloading the page still shows the personalized
  thank-you screen (localStorage persistence, including attendance)
- The form cannot be submitted with required fields empty
- After the RSVP deadline, the form is hidden entirely; a "closed" card shows the deadline date and a hint to contact the couple directly
- Thai characters and special characters in all fields are handled correctly
- The submit button is disabled after the first click to prevent double submission
- If sending fails (no connection, or no answer within 20 seconds), the guest
  sees "ส่งไม่สำเร็จ" with a hint to check the connection, the button comes
  back with everything they typed still filled in, and nothing is remembered
  as submitted — they just tap send again (never a thank-you for a reply the
  couple didn't receive)

### Guestbook Section

- Each blessing renders as a mini letter: paper card with a pastel top wash
  and the envelope's own wax seal, small, in the corner; cards tilt
  alternately like pinned notes
- Under the heading the heart comes straight away: no second line repeats what
  the heading and the card already say
- The always-open form is gone: a blank paper card addressed "ถึง" the couple
  (names in this page's order) has "เขียนคำอวยพรถึงเรา" handwritten on its one
  ruled line
- Tapping the card expands it (hero transition) into a letter paper —
  centered overlay with a dim backdrop — headed "ถึง {groom} & {bride}",
  with the message field first and the name field as "จาก — ชื่อของท่าน";
  the message field is focused automatically
- The composer closes via the × button, tapping the backdrop, or Escape
- On send, the paper flies down onto the board and becomes the guest's own
  mini-letter card at the top of the feed, then the wax seal presses
  onto it; the blank card is replaced by a thank-you card
- With reduced-motion preference the composer opens/closes with no
  animation and the card simply appears in the feed
- Guests can write a congratulatory message with their name
- Both name and message are required
- Submitting a blessing triggers a flower-bloom burst animation
- The heart is layered paper in the names' muted rose (blue on the groom's
  page), sealed with a rose, inside one unbroken garland: two leafy branches that
  start together at the tip and meet again at the top
- Each tap on the heart opens one more real flower on the garland, with a
  few petals tossed up; 12 taps close a heart-shaped wreath, which
  ripples as petals burst out. The line beneath says how many are left
- The wreath is still there on the guest's next visit; taps after it is full
  still count and spin a flower
- The heart POST and global count activate ONLY after `?type=hearts` returns
  `{count: N}` — until then the button is strictly visual (the GAS doPost
  treats unknown POSTs as RSVPs, so an unguarded send creates junk RSVP rows
  and Telegram notifications)
- Submitting immediately shows the new message at the top of the feed (optimistic UI)
- The thank-you state appears after submission, with a button that goes to
  the guest's own flower in the garden
- Existing messages from other guests are loaded and displayed
- HTML special characters in messages are escaped (no XSS)
- Thai characters render correctly in the feed
- The submit button is disabled after the first click to prevent double submission

### Guests' Garden (the ending)

- The couple planted the first two flowers, side by side in the middle and
  leaning towards each other: a pink rose from the bride, a blue hydrangea from
  the groom. No guest ever finds the garden empty
- Every blessing is one more tall flower around them; they grow out of the
  grass when the ending arrives. Nothing else in the scene is in bloom
- Tapping a flower, the couple's too, opens a small paper note with the message
  and the name; tapping elsewhere, the same flower, or Escape closes it
- The line under the date says how many blessings there are, or that the
  couple have planted two and the next one is the guest's
- The oldest flowers stand in the middle and new ones join at the edges, so
  no flower moves when another is planted; when there are more than fit, the
  garden scrolls sideways
- A guest who just sent a blessing sees their flower at once, labelled
  "ของคุณ" (remembered on that device)
- "ปลูกดอกไม้ของคุณ" goes to the blessing section
- `/?goto=garden` opens straight on the garden and reloads the blessings
  every minute, for the venue screen
- With reduced motion the flowers simply stand there

### Photo Gallery (on main page)

- The peak of the page's second half: one polaroid of the couple lies under the
  heading; as the guest scrolls it opens up until it fills the phone, edge to
  edge, then settles back as the first polaroid of the strip while the others
  slide in beside it. It follows the scroll both ways and never holds the page.
  On a wide screen a tall photo opens to one large print instead, so nobody is
  cut out of it; a wide photo fills the screen there too
- That photo is config `moment_photo_url`; until it is set, a temporary photo
  (`TEMP_MOMENT` in `gallery.js`), or the album's first photo if that one is
  gone. It also comes first in the album opened from this page
- Tapping the photo while it is open shows it in the photo viewer
- With reduced motion, on a phone lying on its side, or when the photos arrive
  after the guest is already past, there is only the strip
- A preview of up to 6 photos is shown as a horizontal polaroid strip with the
  admin-written captions under each photo, laid on the same linen surface as
  the envelope
- As the section scrolls in, the polaroids stand up one after another from
  lying flat on the table (reduced-motion: they are simply there, slightly
  tilted)
- Each is blank film until it is looked at, then its picture comes up over
  about two seconds (reduced-motion: already developed)
- The photos on this page (in the flower arch, full screen and in the strip) share
  one soft tone, so that snapshots from a phone sit with the garden's pastels.
  The full album and the photo viewer show true colours: the tone lifts as a
  polaroid opens and comes back as it closes. Photos that a photographer has
  graded need none of it: set `--photo-tone` in `garden.css` to `none`
- A photo that fails to load is tried once more, then its polaroid is removed
- Clicking a photo opens a fullscreen photo viewer (PhotoSwipe)
- The viewer supports pinch / double-tap / wheel zoom, drag-to-close, momentum
  swipe, arrow buttons, a photo counter, and the admin caption
- Pressing Escape, the close button, or swiping down closes the viewer
- While the full image loads, the already-cached thumbnail is shown immediately
- If no photos exist, the section is hidden or shows a placeholder
- A "View All" button appears when there are more than 6 photos
- The footer note matches reality: placeholders → "photos coming after the wedding"; real photos before the event → "wedding-day photos will be added"; after the event → note hidden

### Music Player

- A floating music button is visible on all sections
- Clicking it plays background music
- Clicking again pauses it
- The button visually indicates playing vs paused state
- On iOS/Safari, music does not auto-play without a user gesture — the button prompts the user instead of crashing
- Play and pause fade smoothly on every device, including iPhone (where the
  plain audio volume cannot be changed)
- Pausing the music is remembered (localStorage): on later visits the
  envelope tap no longer starts it; pressing play clears that choice

### Travel Info Section

- Airport distance/info text is displayed
- Hotel recommendations text is displayed
- Parking information text is displayed
- Their lines break between phrases, never inside a word or "1-2 ชั่วโมง"

### Footer

- Couple names are displayed, and the date in figures, as in the hero
- Plain cream paper with a strip of green grass; the only flowers are the
  couple's two and the guests' own (see Guests' Garden). No sunset, glow,
  fireflies or falling petals here
- Social share buttons work (if present)

---

## Persona: Guest — Gallery Page (`/gallery.html`)

- All photos load and display in a grid (each with a blurred LQIP placeholder
  while it loads)
- Clicking a photo opens the fullscreen PhotoSwipe viewer (zoom, swipe, counter)
- Photos show captions if available
- Filtering by category works (pre-wedding, wedding day)
- Page works with zero photos (no crash, empty state shown)
- Page works on mobile (375px wide, touch swipe + pinch zoom in the viewer)

---

## Persona: Admin — Send Invites (`/card.html`)

The couple's tool for sending invitations one guest at a time (or one
generic link for a group chat). Styled like the rest of the site: warm paper,
paper flowers, the couple's drawn names, Charm handwriting. Opens at `/card`
as well as `/card.html` (same for gallery, display and admin).

- A single field "ชื่อแขก"; everything below updates as the couple types
- **Chat preview**: shows what the chat message will look like — the garden
  cover addressed to the guest (`/api/og-image?to=`, same image LINE will
  show) with the preview title "ถึง คุณNAME — {groom} & {bride}
  ขอเรียนเชิญร่วมงานแต่งงาน" and the site's domain. With no name it shows the
  plain cover and the generic title (for group chats)
- The invite link is shown (`{site}/?to=NAME`, or the bare site link with no
  name) with two actions:
  - **"ส่งทาง LINE"** (primary) opens LINE's share sheet with the link, so
    the couple picks the friend and sends
  - **"คัดลอกลิงก์"** copies it with a "คัดลอกแล้ว ✓" flash
    ("คัดลอกไม่สำเร็จ" when the browser blocks the clipboard — never silent)
- **Image card** (secondary, for printing or elders who prefer a picture): a
  5 × 7 in card, sharp enough for a print shop, in the look the couple picks.
  - Under the large preview the couple picks the language of the card (ภาษาไทย /
    English) and then its look from small pictures, all in sight: eight in Thai,
    six in English. The choice redraws the preview at once and is remembered for
    the next guest
  - Every Thai card says the same in short lines: Bismillah, the couple's names,
    "เมย์ & นนท์ ขอเรียนเชิญ", the guest's name, "ร่วมงานวาลีมะห์", the date,
    "เริ่มงาน 09.00 น." with "เป็นต้นไป" under it, "บ้านเจ้าสาว",
    the place without the words ตำบล อำเภอ จังหวัด, and one QR code
    "แผนที่และตอบรับ". Date, time, place and event follow the admin page
  - The date is set, not just written: three columns of figures with their words
    below (14 วันอาทิตย์ | 03 มีนาคม | 70 2570), or 14 with the month in handwriting
    beside it; on "ทะเลสตูล" the 14 stands in the rising sun. Its figures are about
    half as tall as the names, never the first thing seen
  - The English cards use few words: "invite NAME to their walimah" ("invite you…"
    without a name), the date as 14.03.2027, the hour in words ("Sunday morning",
    "from nine o'clock"), "The Bride's Home, Satun, Thailand" and "Map & RSVP". The
    place is part of the picture; date and hour follow the admin page. The look
    that has the date in its picture is not offered once the date has changed.
    A guest's name is written as typed, without an added "คุณ"
  - Sizes tell what matters, in clear steps: the names (or the date, on
    "วันของเรา"), then the date, the guest, time and place; the asking words, the
    small capitals and Bismillah stay quiet
  - Nothing covers or touches the Bismillah. A long name shrinks to fit
  - The card looks the same whichever device draws it: the words written on top
    are as heavy as the ones in the picture
  - The code opens the guest's own link in a short form, `/?g=…`, because a code
    with a Thai name spelled out is too dense for a phone camera. `/?g=` greets
    the guest exactly as `/?to=NAME` does; a damaged one opens the plain invitation
  - "ดาวน์โหลดการ์ดรูปภาพ" shares it (iPhone share sheet) or downloads it. The
    button is off while a card is being drawn, so it can never hand out the
    previous guest's card or the previous look; if drawing fails it says so and a
    tap tries again
- Nothing on the page is fetched from a third party (no html2canvas CDN, QR
  generated locally), so it works inside LINE's in-app browser
- The page is not indexed by search engines

---

## Persona: Display — Venue Screen (`/display.html`)

- Photos cycle automatically, one printed photo at a time (beside the blessings
  on a landscape screen, above them on an upright one). A photo that
  cannot be loaded is skipped, never shown as an empty frame
- The couple's names and the event date (live config) stay at the top
- Every blessing is a paper card with the flower it planted in the guests'
  garden; the newest is the large one, the rest turn page by page. A blessing
  that arrives while the screen is on rises in, marked "ใหม่" for a minute
- No user interaction is required — it runs autonomously
- If no photos are available, the blessings use the full width
- The page does not require the user to click anything to start
- A themed QR code invites guests to scan and write a guestbook message
  (`?goto=guestbook`); it is generated locally so the venue screen works even
  if third-party QR services are unreachable

---

## Persona: Admin — Admin Panel (`/admin.html`)

### Authentication

- The page shows a login screen on first visit
- Entering the wrong password shows an error and clears the input
- Entering the correct password shows the admin panel
- The session persists on page reload (sessionStorage)
- Logging out returns to the login screen

### Event Info Tab

- All event fields are pre-filled with current values from the server
- Admin can edit: groom name, bride name, date, time, venue, dress code, RSVP deadline, map URLs
- Unsaved changes show a warning badge
- Saving sends all changed fields to the server and shows a success toast
- Switching tabs with unsaved changes prompts a confirmation dialog
- If the server is slow or unreachable, an appropriate error is shown

### Gallery Tab

- Existing photos are listed with thumbnail, caption, category, and order number
- Admin can add a new photo by entering a URL
- Admin can edit a photo's caption inline (click to edit, Enter/blur to save, Escape to cancel)
- Admin can toggle photo visibility (show/hide)
- Admin can reorder photos using up/down buttons
- Admin can delete a photo (with confirmation dialog)
- A refresh button reloads the photo list from the server
- Adding/editing/deleting shows a success toast

### RSVP Tab

- All RSVP submissions are listed in a table
- Summary stats show: total confirmed, total declined, total expected guests
- Admin can search by guest name
- Admin can filter by attendance status (coming / not coming)
- Admin can export the list as a CSV file
- The list updates when refreshed

### Guestbook Tab

- All guestbook messages are listed with name, message, and timestamp
- Admin can hide/show individual messages
- Admin can delete a message (with confirmation dialog)
- A toggle shows/hides already-hidden messages
- Actions show a success toast

### Music & Travel Tab

- Admin can select a song from local library (dropdown)
- Admin can enter a custom URL for a song
- Admin can upload an MP3 file (auto-uploads, shows progress bar)
- After upload, the new file appears in the dropdown automatically
- A preview button plays the selected/uploaded song
- Saving stores the music URL to the server
- Travel info fields (airport, hotel, parking) can be edited and saved
- Unsaved changes in music and travel each have their own warning badge

---

## Post-Event Memory Mode (`/` — automatic)

After the wedding day ends (event_date_iso + 1 day, Asia/Bangkok), the main page
flips to a keepsake album with no redeploy:

- Hero badge reads "Our Wedding Memory" instead of "Wedding Invitation"
- Countdown section shows the thank-you message; its label reads "ขอบคุณจากใจ"
- The RSVP section is hidden
- Travel info, "Navigate", and all calendar controls (buttons + alt-link row) are hidden
- The gallery section moves up to appear right after the countdown/thank-you
- Page title and shared-link OG tags read as a thank-you/memory, not an invite

---

## Config Validation (client-side guard for hand-edited sheet data)

- Display strings are trimmed of trailing punctuation (e.g. "31 พฤษภาคม 2569." → "…2569")
- If the Thai weekday in `event_date_display` does not match `event_date_iso`,
  the weekday is auto-corrected on render and a console warning is logged
- If the RSVP deadline has passed while the event is still upcoming, a console
  warning is logged (likely a stale deadline after a date change)

---

## Cross-Cutting Behaviors (all pages)

### Network Resilience

- Pages load using cached/default data if the server is slow or unreachable:
  a first visit waits at most 2.5 s for the config, then renders the
  built-in defaults and swaps in the real config the moment it arrives
- In production the page normally arrives with the live config already embedded by
  the server (`api/og.js`, see Speed), so the first visit doesn't wait on GAS at all;
  the config is requested once per load, never twice in parallel
- Built-in default data can never switch the main page into post-event
  memory mode — only real (server or cached) config can prove the wedding
  is over, so an outage never hides RSVP from invited guests
- Error states are shown with a retry option where appropriate
- No page crashes or shows a blank screen due to a network failure

### Visual Polish (motion & loading)

- **One hand throughout**: every main button is the same plum with round ends, and
  the "&" between the names is the same letter on the first page, at the ending and
  on the venue screen
- **RSVP success confetti**: submitting the RSVP fires a celebratory confetti
  burst (center pop + two side cannons + heart accents) in the wedding palette.
  Backed by `canvas-confetti`; respects `prefers-reduced-motion`
- **Gallery LQIP**: each photo shows a blurred 32px thumbnail (served by the
  image host) behind it while the full image lazy-loads or after its bitmap is
  released from RAM — no blank boxes while scrolling a photo-heavy gallery
- **Hero scroll parallax**: on the main page, the couple photo drifts up and
  zooms slightly slower than the page as you scroll away from the first screen,
  with the florals drifting the opposite way for depth. Backed by GSAP
  ScrollTrigger (scoped to the `.snap-wrap` scroller); skipped for reduced motion

### Speed

- A guest never waits for the settings sheet (about two seconds) before the page
  appears. The server puts the sheet's last known answer into the page
  (`/api/config`, kept by Vercel's cache and renewed in the background); if that
  isn't there within 0.8 s the page goes out without it and asks for the settings
  itself while the loader is up. Either way the page checks with the sheet
  afterwards and corrects itself. Only the robots that make link previews wait
- The server runs in Singapore, close to the guests
- The 3D envelope starts downloading together with the page, not after it
- Phones get phone-sized garden pictures (`public/garden/m/`)
- Pictures and music are kept by the browser for a day, code files for good
- Heavy preparation (sound, pen strokes, opening flowers) is done while nothing
  moves: before the tap, or while the guest reads the letter

### Shared-Link Previews (Open Graph / `api/og.js`)

- `og:title` and `og:description` are server-rendered from live config, so the
  date/venue/RSVP-deadline in the link preview text always reflect the latest
  admin edits (no redeploy needed)
- The `og:image` is the site's garden cover: the couple's drawn names, large
  enough to read at chat-thumbnail size, "ขอเรียนเชิญร่วมงานแต่งงาน", and paper
  flowers in the corners. Everything that must be read sits inside the middle
  square, because some apps crop the picture to one. It is **evergreen** (no
  date) — it never goes stale when shared details change
- With `?to=NAME`, the preview image is that cover addressed to the guest
  ("ถึง คุณNAME" handwritten at the top, same rule as the envelope) and the preview
  title reads "ถึง คุณNAME — {groom} & {bride} ขอเรียนเชิญร่วมงานแต่งงาน"
  (the date moves to the description). Any name works — no guest list needed;
  long names shrink to fit, over-long ones are cut with "…"
- After the wedding the preview shows the album cover ("ช่วงเวลาพิเศษของเรา")
- The `og:image` URL carries a `?v=<hash>` derived from the shared details
  (names, date, venue, deadline, pre/post-event). When any of these change the
  hash changes, so Facebook/LINE/Twitter treat it as a new image and drop their
  cached preview instead of serving the old one
- The preview text gets the same clean-up as the page (wrong weekday fixed,
  trailing punctuation dropped), and the image declares its 1200×630 size so
  Facebook shows it on the very first share
- Links to `/gallery.html` always show the album cover
- A host that serves the static page without `api/og.js` (Cloudflare Pages)
  still shows a real title, description and image, built from the default
  config at build time — never raw `{{og_*}}` placeholders
- Every page's icon is the couple's "&", ivory on a disc in the ink of their names,
  readable at 16 px (`favicon.svg`; `favicon.ico` for Safari before 26). Saved to a
  phone's home screen it is a photograph of the wax seal on ivory paper
  (`apple-touch-icon.png`)

### Mobile / Responsive

- All pages are usable on iPhone 14 (390×844) without horizontal scrolling
- Touch targets (buttons, links) are at least 44×44px
- Lightbox/gallery supports swipe gestures on mobile
- The RSVP and guestbook forms are usable on mobile keyboard

### Accessibility (basic)

- All images have alt text or are decorative (aria-hidden)
- Forms have visible labels
- Interactive elements are focusable and keyboard-navigable

### Data Integrity

- All user-submitted text is HTML-escaped before rendering (no XSS)
- Thai characters, emoji, and special characters (& < > " ') do not break the UI
- Long names or messages do not overflow their containers

---

## Out of Scope for Testing

| Feature                     | Reason                            |
| --------------------------- | --------------------------------- |
| Telegram bot notifications  | External system, tested manually  |
| Google Apps Script logic    | Server-side, not in browser       |
| Actual payment flow         | No payment features in this app   |
| Email delivery              | Not implemented                   |
| Confetti / petal animations | Visual-only, no testable behavior |
