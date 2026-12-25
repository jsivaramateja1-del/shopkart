# ShopKart — E-Commerce Website

**Task 5 (Advanced) · Web Development Internship**

An e-commerce front end built with plain HTML, CSS and JavaScript: a product catalogue with
search and filters, a shopping cart, a checkout with validation, and order management.
Cart and orders are stored in `localStorage` — there is no server.

## What it does

- **Product catalogue** — 12 products in 4 categories (Electronics, Accessories, Fashion, Home),
  each with a local SVG illustration, price, MRP, discount, rating, reviews and stock.
- **Product search** — the header search filters the grid as you type (name, category or description).
- **Category filter and sorting** — chips for All / Electronics / Accessories / Fashion / Home,
  and sort by Featured, Price low→high, Price high→low or Top rated.
- **Product quick view** — a modal with the full description, stock, a quantity stepper and Add to cart.
- **Shopping cart** — quantity +/− (capped at stock), remove item, subtotal, delivery
  (free over ₹999, otherwise ₹49), total, and an empty-cart state. Saved in `localStorage`.
- **Checkout** — delivery form with validation (name, email, 10-digit Indian mobile number,
  address, city, state, 6-digit PIN code), payment method choice, and an order summary.
- **Order management** — placing an order generates an order ID, shows a confirmation page and
  saves the order; the Orders page lists all past orders with their items and totals.
- **Routing** — hash routes: `#/shop`, `#/cart`, `#/checkout`, `#/orders`, `#/order/<id>`.
- **UX details** — toast messages, cart badge, keyboard Escape closes the modal, focus styles,
  responsive layout from 320px up.

## Files

```
index.html              all views (shop, cart, checkout, confirmation, orders) + product modal
css/style.css           all styles (mobile-first)
js/products.js          product catalogue (12 products)
js/app.js               router, catalogue rendering, search/filter/sort, cart, checkout, orders
assets/products/*.svg   12 local product illustrations
screenshots/            shop, quick view, cart, checkout, confirmation, orders, mobile
```

## How to run

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Deployed

GitHub Pages: https://jsivaramateja1-del.github.io/shopkart/

## Notes

- Products, prices and images are demo content; prices are in ₹ (INR).
- The cart (`shopkart.cart.v1`) and orders (`shopkart.orders.v1`) live in the browser only.
- Payment is not real — the "Card (demo)" option is a placeholder.

## Tested

Headless Chrome at 1280×900 (desktop) and 360×800 (mobile):

- Catalogue: 12 cards, 5 chips, all images load; search "watch" → 1 result (Smart Watch);
  Fashion chip → 3 products; price low→high → ₹349, ₹499, ₹599.
- Cart: Add to cart updates the badge (1); quick view + qty 2 → badge 3; reload keeps the cart;
  cart totals (₹7,497, free delivery); +/− updates the quantity and totals; remove works.
- Checkout: empty submit shows 5 field errors; bad email/phone/PIN rejected; valid details place
  the order → confirmation with order ID, items, total; cart cleared and badge back to 0.
- Orders: the order appears in the Orders view with its total.
- Empty cart shows the empty state; no horizontal overflow at 320–1440px; no console errors.

## Status

Complete — v1.0, 25 Dec 2026
