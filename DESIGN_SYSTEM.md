# Design System

## Visual direction

Arabic premium floral identity for a Dubai-market concept. The design combines warm cream surfaces, deep botanical green, muted rose, ivory, and natural gold tones. Product prices use AED formatting; sample products, prices, service ideas, and Dubai areas are explicitly illustrative.

## Typography

- Arabic interface and headings: Alexandria (self-hosted)
- Editorial accents: Georgia

## Tokens

- Ink: `#25251f`
- Paper: `#f7f2e8`
- Botanical: `#40513b`
- Rose: `#cb714d`
- Landscape: `#dfe3ce`

## Layout

- Desktop content gutter: 48px
- Tablet content gutter: 28px
- Mobile content gutter: 20px
- Main desktop canvas: 1440px

## Interaction

Transitions are limited to 200–350ms. Motion respects `prefers-reduced-motion`, and navigation, links, controls, and forms maintain keyboard focus states. Occasion shortcuts preselect the inquiry type; all forms remain local-only demo interactions.

Scroll reveals use `IntersectionObserver`; products include search, category filtering, favorites, quick view, and a prototype cart. The cart and forms are explicitly demo-only until a real commerce backend is integrated.
