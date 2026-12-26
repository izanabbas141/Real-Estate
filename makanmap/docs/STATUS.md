# Status

## Stage 1: built and tested

- Home, Buy, Rent, Commercial, listing, projects, project details, compare, wishlist, calculators, assistant, sign-in, visitor dashboard, agent desk, agent directory, Help Centre, About
- One filter schema for the URL, form, map, saved searches and chat
- Rental yield, ROI, mortgage, maximum offer, construction, area conversion, value range from confirmed sales
- 3D viewer with floor, room, layout, view and feature controls, and a floor-plan fallback without WebGL
- Assistant with 32 tools, server-held confirmations, conversation history, English, Urdu and Roman Urdu
- Inquiry, callback and visit requests, with agent confirmation

## Stage 2: not built

- List Your Property wizard, uploads, listing drafts
- Moderation screens (the permission check and approve/reject action exist)
- Blog and Insights, testimonials, statistics, newsletter
- Dedicated city and neighbourhood pages (city links open filtered results)
- Urdu version of the whole interface (only chat is multilingual now)
- Image mega menus, 360° tours, video player, nearby amenities on the map
- GLB models (the viewer draws models from a room manifest)
- Email verification and password reset
- Review pages (reviews can be stored but are not shown)

## Needs an account or key

| Item | State |
|---|---|
| Claude | Adapter written and type-checked, and the tool loop tested with a scripted model. **Not tested against the live API.** |
| Street map tiles | Not seen loading in the build environment, which blocks the tile server. Markers, clusters and the failure notice were tested. |
| Email and SMS | Not connected. Requests and alerts appear only inside MakanMap. |
| Voice input | Uses the browser's own speech service where available. Not tested. |

## Choices that differ from the brief

- CSS handles motion in place of Framer Motion, GSAP, Lenis and Swiper, which keeps pages lighter.
- Forms use native validation plus Zod on the server in place of React Hook Form.
- The built-in PGlite database replaces a PostgreSQL install for development. The same SQL runs on both.
- Help search matches keywords. It does not use embeddings.
- All images are original 3D renders labelled illustrative. Replace them with licensed or supplied photos.
