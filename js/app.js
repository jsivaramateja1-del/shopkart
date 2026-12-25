/* =========================================================
   ShopKart — store logic
   Hash router (#/shop, #/cart, #/checkout, #/orders, #/order/<id>)
   Catalogue rendering, search, filters, cart (localStorage),
   checkout validation, order management.
   ========================================================= */
(function () {
  "use strict";

  var PRODUCTS = window.SHOP_PRODUCTS || [];
  var CART_KEY = "shopkart.cart.v1";
  var ORDERS_KEY = "shopkart.orders.v1";
  var FREE_SHIPPING_OVER = 999;
  var SHIPPING_FEE = 49;

  /* ---------------- State ---------------- */
  var filters = { category: "All", query: "", sort: "featured" };

  /* ---------------- Elements ---------------- */
  var el = {
    views: {
      shop: document.getElementById("viewShop"),
      cart: document.getElementById("viewCart"),
      checkout: document.getElementById("viewCheckout"),
      confirm: document.getElementById("viewConfirm"),
      orders: document.getElementById("viewOrders")
    },
    searchForm: document.getElementById("searchForm"),
    searchInput: document.getElementById("searchInput"),
    categoryChips: document.getElementById("categoryChips"),
    sortSelect: document.getElementById("sortSelect"),
    resultCount: document.getElementById("resultCount"),
    productGrid: document.getElementById("productGrid"),
    noProducts: document.getElementById("noProducts"),
    clearFilters: document.getElementById("clearFilters"),

    cartList: document.getElementById("cartList"),
    cartLayout: document.getElementById("cartLayout"),
    cartEmpty: document.getElementById("cartEmpty"),
    cartSubtotal: document.getElementById("cartSubtotal"),
    cartShipping: document.getElementById("cartShipping"),
    cartTotal: document.getElementById("cartTotal"),
    freeShipNote: document.getElementById("freeShipNote"),
    checkoutBtn: document.getElementById("checkoutBtn"),

    checkoutForm: document.getElementById("checkoutForm"),
    checkoutItems: document.getElementById("checkoutItems"),
    ckSubtotal: document.getElementById("ckSubtotal"),
    ckShipping: document.getElementById("ckShipping"),
    ckTotal: document.getElementById("ckTotal"),

    confirmSub: document.getElementById("confirmSub"),
    confirmBox: document.getElementById("confirmBox"),

    ordersList: document.getElementById("ordersList"),
    ordersEmpty: document.getElementById("ordersEmpty"),

    modal: document.getElementById("productModal"),
    modalBody: document.getElementById("modalBody"),
    toast: document.getElementById("toast"),
    cartBtn: document.getElementById("cartBtn"),
    cartCount: document.getElementById("cartCount"),
    navLinks: document.querySelectorAll(".nav-link")
  };

  /* ---------------- Helpers ---------------- */
  function money(n) { return "₹" + Number(n).toLocaleString("en-IN"); }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function getProduct(id) {
    for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === Number(id)) return PRODUCTS[i];
    return null;
  }

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }

  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }

  function discountPct(p) {
    if (!p.mrp || p.mrp <= p.price) return 0;
    return Math.round(((p.mrp - p.price) / p.mrp) * 100);
  }

  /* ---------------- Toast ---------------- */
  var toastTimer = null;
  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove("show"); }, 2400);
  }

  /* ---------------- Cart ---------------- */
  function readCart() {
    var cart = readJSON(CART_KEY, []);
    return Array.isArray(cart) ? cart.filter(function (i) { return getProduct(i.id) && i.qty > 0; }) : [];
  }

  function writeCart(cart) {
    writeJSON(CART_KEY, cart);
    updateCartBadge();
  }

  function cartCount() {
    return readCart().reduce(function (n, i) { return n + i.qty; }, 0);
  }

  function cartTotals() {
    var cart = readCart();
    var subtotal = cart.reduce(function (sum, i) {
      var p = getProduct(i.id);
      return sum + p.price * i.qty;
    }, 0);
    var shipping = subtotal === 0 ? 0 : (subtotal >= FREE_SHIPPING_OVER ? 0 : SHIPPING_FEE);
    return { subtotal: subtotal, shipping: shipping, total: subtotal + shipping, count: cartCount() };
  }

  function addToCart(id, qty) {
    var product = getProduct(id);
    if (!product) return;

    var cart = readCart();
    var line = cart.filter(function (i) { return i.id === product.id; })[0];

    var newQty = (line ? line.qty : 0) + (qty || 1);
    if (newQty > product.stock) newQty = product.stock;

    if (line) line.qty = newQty;
    else cart.push({ id: product.id, qty: newQty });

    writeCart(cart);
    showToast(product.name + " added to cart");
    if (!el.views.shop.hidden) renderProducts();
    if (!el.views.cart.hidden) renderCart();
  }

  function setQty(id, qty) {
    var product = getProduct(id);
    if (!product) return;

    var cart = readCart();
    var line = cart.filter(function (i) { return i.id === product.id; })[0];
    if (!line) return;

    var clamped = Math.max(1, Math.min(qty, product.stock));
    if (clamped === 0) {
      removeFromCart(id);
      return;
    }
    line.qty = clamped;
    writeCart(cart);
    renderCart();
  }

  function removeFromCart(id) {
    var cart = readCart().filter(function (i) { return i.id !== Number(id); });
    writeCart(cart);
    renderCart();
    if (!el.views.shop.hidden) renderProducts();
    showToast("Removed from cart");
  }

  function updateCartBadge() {
    var n = cartCount();
    el.cartCount.textContent = String(n);
    el.cartBtn.setAttribute("aria-label", "Open cart, " + n + (n === 1 ? " item" : " items"));
  }

  /* ---------------- Shop rendering ---------------- */
  function renderChips() {
    var cats = ["All"];
    PRODUCTS.forEach(function (p) {
      if (cats.indexOf(p.category) === -1) cats.push(p.category);
    });

    el.categoryChips.innerHTML = cats.map(function (c) {
      return '<button type="button" class="chip' + (filters.category === c ? " active" : "") +
        '" data-cat="' + escapeHtml(c) + '" aria-pressed="' + (filters.category === c) + '">' + escapeHtml(c) + "</button>";
    }).join("");
  }

  function visibleProducts() {
    var q = filters.query.trim().toLowerCase();

    var list = PRODUCTS.filter(function (p) {
      var inCat = filters.category === "All" || p.category === filters.category;
      var inQuery = !q ||
        p.name.toLowerCase().indexOf(q) !== -1 ||
        p.category.toLowerCase().indexOf(q) !== -1 ||
        p.description.toLowerCase().indexOf(q) !== -1;
      return inCat && inQuery;
    });

    if (filters.sort === "price-asc") list = list.slice().sort(function (a, b) { return a.price - b.price; });
    else if (filters.sort === "price-desc") list = list.slice().sort(function (a, b) { return b.price - a.price; });
    else if (filters.sort === "rating") list = list.slice().sort(function (a, b) { return b.rating - a.rating; });

    return list;
  }

  function productCard(p) {
    var off = discountPct(p);
    var badge = p.badge ? '<span class="badge' + (p.badge === "New" ? " new" : "") + '">' + escapeHtml(p.badge) + "</span>" : "";
    var soldOut = p.stock <= 0;

    return (
      '<article class="product-card">' +
        '<div class="product-media">' +
          '<img src="' + p.image + '" alt="' + escapeHtml(p.name) + '" loading="lazy" width="400" height="300" />' +
          badge +
        "</div>" +
        '<div class="product-body">' +
          '<span class="product-cat">' + escapeHtml(p.category) + "</span>" +
          '<h3 class="product-name">' + escapeHtml(p.name) + "</h3>" +
          '<p class="product-rating"><strong>' + p.rating.toFixed(1) + "</strong> ★ · " + p.reviews + " reviews</p>" +
          '<p class="product-price"><span class="price-now">' + money(p.price) + "</span>" +
            (off ? '<span class="price-mrp">' + money(p.mrp) + "</span><span class=\"price-off\">" + off + "% off</span>" : "") +
          "</p>" +
          (soldOut ? '<p class="stock-out">Out of stock</p>' : "") +
          '<div class="product-actions">' +
            '<button type="button" class="btn btn-primary btn-sm" data-add="' + p.id + '"' + (soldOut ? " disabled" : "") + ">Add to cart</button>" +
            '<button type="button" class="btn btn-ghost btn-sm" data-view="' + p.id + '">View</button>' +
          "</div>" +
        "</div>" +
      "</article>"
    );
  }

  function renderProducts() {
    var list = visibleProducts();

    el.productGrid.innerHTML = list.map(productCard).join("");
    el.noProducts.hidden = list.length !== 0;
    el.productGrid.hidden = list.length === 0;
    el.resultCount.textContent = list.length + (list.length === 1 ? " product" : " products");
  }

  /* ---------------- Product modal ---------------- */
  function openModal(id) {
    var p = getProduct(id);
    if (!p) return;
    var off = discountPct(p);

    el.modalBody.innerHTML =
      '<div class="modal-product">' +
        '<img src="' + p.image + '" alt="' + escapeHtml(p.name) + '" />' +
        '<h2 class="modal-name" id="modalName">' + escapeHtml(p.name) + "</h2>" +
        '<p class="product-cat">' + escapeHtml(p.category) + " · " + p.rating.toFixed(1) + " ★ (" + p.reviews + " reviews)</p>" +
        '<p class="modal-desc">' + escapeHtml(p.description) + "</p>" +
        '<div class="modal-row">' +
          '<p class="product-price"><span class="price-now">' + money(p.price) + "</span>" +
            (off ? '<span class="price-mrp">' + money(p.mrp) + '</span><span class="price-off">' + off + "% off</span>" : "") +
          "</p>" +
          '<span class="product-rating">' + (p.stock > 0 ? p.stock + " in stock" : '<span class="stock-out">Out of stock</span>') + "</span>" +
        "</div>" +
        '<div class="modal-actions">' +
          '<div class="qty" role="group" aria-label="Quantity">' +
            '<button type="button" data-modal-qty="-1" aria-label="Decrease quantity">−</button>' +
            '<span id="modalQty">1</span>' +
            '<button type="button" data-modal-qty="1" aria-label="Increase quantity">+</button>' +
          "</div>" +
          '<button type="button" class="btn btn-primary" data-modal-add="' + p.id + '"' + (p.stock <= 0 ? " disabled" : "") + ">Add to cart</button>" +
        "</div>" +
      "</div>";

    el.modal.hidden = false;
    document.body.classList.add("modal-open");

    var qtyEl = document.getElementById("modalQty");
    var qty = 1;

    el.modalBody.querySelectorAll("[data-modal-qty]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        qty = Math.max(1, Math.min(p.stock, qty + Number(btn.getAttribute("data-modal-qty"))));
        qtyEl.textContent = String(qty);
      });
    });

    var addBtn = el.modalBody.querySelector("[data-modal-add]");
    if (addBtn) {
      addBtn.addEventListener("click", function () {
        addToCart(p.id, qty);
        closeModal();
      });
    }

    var closeBtn = el.modal.querySelector(".modal-close");
    if (closeBtn) closeBtn.focus();
  }

  function closeModal() {
    el.modal.hidden = true;
    document.body.classList.remove("modal-open");
  }

  /* ---------------- Cart view ---------------- */
  function renderCart() {
    var cart = readCart();
    var totals = cartTotals();
    var isEmpty = cart.length === 0;

    el.cartLayout.hidden = isEmpty;
    el.cartEmpty.hidden = !isEmpty;

    if (isEmpty) return;

    el.cartList.innerHTML = cart.map(function (line) {
      var p = getProduct(line.id);
      return (
        '<li class="cart-item">' +
          '<img src="' + p.image + '" alt="" />' +
          "<div>" +
            '<p class="cart-item-name">' + escapeHtml(p.name) + "</p>" +
            '<p class="cart-item-meta">' + money(p.price) + " each</p>" +
            '<div class="qty" role="group" aria-label="Quantity for ' + escapeHtml(p.name) + '">' +
              '<button type="button" data-qty="-1" data-id="' + p.id + '" aria-label="Decrease quantity">−</button>' +
              "<span>" + line.qty + "</span>" +
              '<button type="button" data-qty="1" data-id="' + p.id + '" aria-label="Increase quantity">+</button>' +
            "</div>" +
          "</div>" +
          '<div class="cart-item-right">' +
            '<span class="cart-line-total">' + money(p.price * line.qty) + "</span>" +
            '<button type="button" class="link-btn" data-remove="' + p.id + '">Remove</button>' +
          "</div>" +
        "</li>"
      );
    }).join("");

    el.cartSubtotal.textContent = money(totals.subtotal);
    el.cartShipping.textContent = totals.shipping === 0 ? "Free" : money(totals.shipping);
    el.cartTotal.textContent = money(totals.total);
    el.freeShipNote.textContent = totals.subtotal >= FREE_SHIPPING_OVER
      ? "You have free delivery on this order."
      : "Add " + money(FREE_SHIPPING_OVER - totals.subtotal) + " more for free delivery.";
  }

  /* ---------------- Checkout ---------------- */
  function renderCheckout() {
    var cart = readCart();
    var totals = cartTotals();

    if (!cart.length) {
      location.hash = "#/cart";
      return;
    }

    el.checkoutItems.innerHTML = cart.map(function (line) {
      var p = getProduct(line.id);
      return "<li><span>" + escapeHtml(p.name) + " × " + line.qty + "</span><span>" + money(p.price * line.qty) + "</span></li>";
    }).join("");

    el.ckSubtotal.textContent = money(totals.subtotal);
    el.ckShipping.textContent = totals.shipping === 0 ? "Free" : money(totals.shipping);
    el.ckTotal.textContent = money(totals.total);
  }

  function setFieldError(input, errorId, message) {
    var errorEl = document.getElementById(errorId);
    if (errorEl) errorEl.textContent = message || "";
    input.classList.toggle("invalid", Boolean(message));
    input.setAttribute("aria-invalid", message ? "true" : "false");
  }

  function validateCheckout() {
    var f = {
      name: document.getElementById("ckName"),
      email: document.getElementById("ckEmail"),
      phone: document.getElementById("ckPhone"),
      address: document.getElementById("ckAddress"),
      city: document.getElementById("ckCity"),
      state: document.getElementById("ckState"),
      pincode: document.getElementById("ckPin")
    };
    var ok = true;

    if (f.name.value.trim().length < 2) { setFieldError(f.name, "ckNameError", "Please enter your full name."); ok = false; }
    else setFieldError(f.name, "ckNameError", "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim())) { setFieldError(f.email, "ckEmailError", "Enter a valid email address."); ok = false; }
    else setFieldError(f.email, "ckEmailError", "");

    if (!/^[6-9]\d{9}$/.test(f.phone.value.trim())) { setFieldError(f.phone, "ckPhoneError", "Enter a 10-digit mobile number."); ok = false; }
    else setFieldError(f.phone, "ckPhoneError", "");

    if (f.address.value.trim().length < 10) { setFieldError(f.address, "ckAddressError", "Please enter your full address."); ok = false; }
    else setFieldError(f.address, "ckAddressError", "");

    if (f.city.value.trim().length < 2) { setFieldError(f.city, "ckCityError", "Enter your city."); ok = false; }
    else setFieldError(f.city, "ckCityError", "");

    if (f.state.value.trim().length < 2) { setFieldError(f.state, "ckStateError", "Enter your state."); ok = false; }
    else setFieldError(f.state, "ckStateError", "");

    if (!/^\d{6}$/.test(f.pincode.value.trim())) { setFieldError(f.pincode, "ckPinError", "PIN code must be 6 digits."); ok = false; }
    else setFieldError(f.pincode, "ckPinError", "");

    return ok ? f : null;
  }

  function makeOrderId() {
    var d = new Date();
    var rand = Math.floor(1000 + Math.random() * 9000);
    return "SK-" + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0") + "-" + rand;
  }

  el.checkoutForm.addEventListener("submit", function (e) {
    e.preventDefault();

    var fields = validateCheckout();
    if (!fields) {
      var firstInvalid = el.checkoutForm.querySelector(".invalid");
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    var cart = readCart();
    var totals = cartTotals();
    if (!cart.length) return;

    var paymentInput = el.checkoutForm.querySelector('input[name="payment"]:checked');

    var order = {
      id: makeOrderId(),
      date: new Date().toISOString(),
      status: "Placed",
      items: cart.map(function (line) {
        var p = getProduct(line.id);
        return { id: p.id, name: p.name, price: p.price, qty: line.qty };
      }),
      subtotal: totals.subtotal,
      shipping: totals.shipping,
      total: totals.total,
      payment: paymentInput ? paymentInput.value : "Cash on delivery",
      customer: {
        name: fields.name.value.trim(),
        email: fields.email.value.trim(),
        phone: fields.phone.value.trim(),
        address: fields.address.value.trim(),
        city: fields.city.value.trim(),
        state: fields.state.value.trim(),
        pincode: fields.pincode.value.trim()
      }
    };

    var orders = readJSON(ORDERS_KEY, []);
    orders.unshift(order);
    writeJSON(ORDERS_KEY, orders);

    writeCart([]);
    el.checkoutForm.reset();

    location.hash = "#/order/" + order.id;
  });

  /* ---------------- Confirmation ---------------- */
  function renderConfirm(orderId) {
    var orders = readJSON(ORDERS_KEY, []);
    var order = orders.filter(function (o) { return o.id === orderId; })[0];
    if (!order) { location.hash = "#/orders"; return; }

    el.confirmSub.textContent = "Thank you, " + order.customer.name.split(" ")[0] + ". Your order has been received.";

    var itemsHtml = order.items.map(function (item) {
      return '<div class="row"><span>' + escapeHtml(item.name) + " × " + item.qty + "</span><span>" + money(item.price * item.qty) + "</span></div>";
    }).join("");

    el.confirmBox.innerHTML =
      '<div class="row"><span>Order ID</span><strong>' + escapeHtml(order.id) + "</strong></div>" +
      '<div class="row"><span>Placed on</span><span>' + new Date(order.date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) + "</span></div>" +
      '<div class="row"><span>Payment</span><span>' + escapeHtml(order.payment) + "</span></div>" +
      '<div class="row"><span>Deliver to</span><span>' + escapeHtml(order.customer.address + ", " + order.customer.city + ", " + order.customer.state + " " + order.customer.pincode) + "</span></div>" +
      itemsHtml +
      '<div class="row"><span>Subtotal</span><span>' + money(order.subtotal) + "</span></div>" +
      '<div class="row"><span>Delivery</span><span>' + (order.shipping === 0 ? "Free" : money(order.shipping)) + "</span></div>" +
      '<div class="row total"><span>Total</span><span>' + money(order.total) + "</span></div>";
  }

  /* ---------------- Orders ---------------- */
  function renderOrders() {
    var orders = readJSON(ORDERS_KEY, []);
    el.ordersEmpty.hidden = orders.length !== 0;

    if (!orders.length) { el.ordersList.innerHTML = ""; return; }

    el.ordersList.innerHTML = orders.map(function (o) {
      var count = o.items.reduce(function (n, i) { return n + i.qty; }, 0);
      var items = o.items.map(function (i) {
        return "<li><span>" + escapeHtml(i.name) + " × " + i.qty + "</span><span>" + money(i.price * i.qty) + "</span></li>";
      }).join("");

      return (
        '<article class="order-card">' +
          '<div class="order-head">' +
            '<span class="order-id">' + escapeHtml(o.id) + "</span>" +
            '<span class="order-status">' + escapeHtml(o.status) + "</span>" +
          "</div>" +
          '<p class="order-meta">' + new Date(o.date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) +
            " · " + count + (count === 1 ? " item" : " items") + " · " + escapeHtml(o.payment) + "</p>" +
          '<ul class="order-items">' + items + "</ul>" +
          '<p class="order-total"><span>Total</span><span>' + money(o.total) + "</span></p>" +
        "</article>"
      );
    }).join("");
  }

  /* ---------------- Router ---------------- */
  function showView(name) {
    Object.keys(el.views).forEach(function (key) {
      el.views[key].hidden = key !== name;
    });

    el.navLinks.forEach(function (link) {
      var isActive = (link.getAttribute("href") === "#/shop" && name === "shop") ||
                     (link.getAttribute("href") === "#/orders" && (name === "orders" || name === "confirm"));
      link.classList.toggle("active", isActive);
    });
  }

  function route() {
    var hash = location.hash || "#/shop";
    var parts = hash.replace(/^#\/?/, "").split("/");
    var page = parts[0] || "shop";

    if (page === "cart") {
      showView("cart");
      renderCart();
    } else if (page === "checkout") {
      showView("checkout");
      renderCheckout();
    } else if (page === "orders") {
      showView("orders");
      renderOrders();
    } else if (page === "order" && parts[1]) {
      showView("confirm");
      renderConfirm(parts[1]);
    } else {
      showView("shop");
      renderChips();
      renderProducts();
    }

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------- Events ---------------- */
  el.categoryChips.addEventListener("click", function (e) {
    var chip = e.target.closest(".chip");
    if (!chip) return;
    filters.category = chip.getAttribute("data-cat");
    renderChips();
    renderProducts();
  });

  el.sortSelect.addEventListener("change", function () {
    filters.sort = el.sortSelect.value;
    renderProducts();
  });

  el.searchInput.addEventListener("input", function () {
    filters.query = el.searchInput.value;
    if (el.views.shop.hidden) location.hash = "#/shop";
    else renderProducts();
  });

  el.searchForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (el.views.shop.hidden) location.hash = "#/shop";
    else renderProducts();
  });

  el.clearFilters.addEventListener("click", function () {
    filters.category = "All";
    filters.query = "";
    el.searchInput.value = "";
    renderChips();
    renderProducts();
  });

  el.productGrid.addEventListener("click", function (e) {
    var addBtn = e.target.closest("[data-add]");
    if (addBtn) { addToCart(Number(addBtn.getAttribute("data-add")), 1); return; }

    var viewBtn = e.target.closest("[data-view]");
    if (viewBtn) openModal(Number(viewBtn.getAttribute("data-view")));
  });

  el.cartList.addEventListener("click", function (e) {
    var qtyBtn = e.target.closest("[data-qty]");
    if (qtyBtn) {
      var id = Number(qtyBtn.getAttribute("data-id"));
      var line = readCart().filter(function (i) { return i.id === id; })[0];
      if (line) setQty(id, line.qty + Number(qtyBtn.getAttribute("data-qty")));
      return;
    }

    var removeBtn = e.target.closest("[data-remove]");
    if (removeBtn) removeFromCart(Number(removeBtn.getAttribute("data-remove")));
  });

  el.modal.addEventListener("click", function (e) {
    if (e.target.closest("[data-close-modal]")) closeModal();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !el.modal.hidden) closeModal();
  });

  window.addEventListener("hashchange", route);

  /* ---------------- Init ---------------- */
  updateCartBadge();
  route();
})();
