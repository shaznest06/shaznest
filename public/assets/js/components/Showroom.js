
import { getProducts } from "../api.js";
import { addItem } from "../cart.js";
import { imageForColour, isInStock } from "../product-model.js";
import { formatPrice, html, esc } from "../utils.js";
import { openCart } from "./CartDrawer.js";

export function Showroom() {
  const root = html(`
    <section class="sn-rack">
      <header class="sn-rack__header">
        <p class="eyebrow">THE SHA Z NEST EDIT</p>
        <h2>Discover your <em>signature.</em></h2>
        <p>Explore our collection, one piece at a time.</p>
      </header>

      <nav class="sn-rack__filters" aria-label="Filter collection">
        <button type="button" data-filter="all" aria-pressed="true">All pieces</button>
        <button type="button" data-filter="hijabs" aria-pressed="false">Hijabs</button>
        <button type="button" data-filter="accessories" aria-pressed="false">Accessories</button>
      </nav>

      <div class="sn-rack__scene">
        <div class="sn-rack__rail-line"></div>
        <div class="sn-rack__viewport" tabindex="0"
          role="region" aria-label="Interactive product rack">
          <div class="sn-rack__track"></div>
        </div>
        <div class="sn-rack__floor"></div>
      </div>

      <div class="sn-rack__selected">
        <p class="sn-rack__selected-category">OUR COLLECTION</p>
        <h3 class="sn-rack__selected-name">Loading collection</h3>
        <p class="sn-rack__selected-price"></p>
        <button class="sn-rack__open" type="button">EXPLORE THIS PIECE</button>
      </div>

      <p class="sn-rack__hint">
        DRAG TO EXPLORE · SELECT A PIECE TO DISCOVER MORE
      </p>
      <p class="sn-rack__empty" hidden>New pieces are coming soon.</p>

      <div class="sn-rack__detail" hidden aria-hidden="true">
        <div class="sn-rack__detail-backdrop"></div>
        <section class="sn-rack__detail-panel"
          role="dialog" aria-modal="true" aria-label="Product details">
          <button class="sn-rack__close" type="button" aria-label="Close product details">×</button>

          <div class="sn-rack__detail-media">
            <button class="sn-rack__image-nav sn-rack__image-prev"
              type="button" aria-label="Previous image">‹</button>
            <img class="sn-rack__detail-image" alt="">
            <div class="sn-rack__detail-placeholder" hidden>Image coming soon</div>
            <button class="sn-rack__image-nav sn-rack__image-next"
              type="button" aria-label="Next image">›</button>
            <p class="sn-rack__detail-image-count"></p>
          </div>

          <div class="sn-rack__detail-info">
            <p class="sn-rack__detail-category eyebrow"></p>
            <h2 class="sn-rack__detail-name"></h2>
            <p class="sn-rack__detail-price"></p>
            <p class="sn-rack__detail-description"></p>
            <div class="sn-rack__detail-colours"></div>
            <button class="btn btn--primary sn-rack__add" type="button">ADD TO CART</button>
            <p class="sn-rack__stock"></p>
          </div>
        </section>
      </div>
    </section>
  `);

  const viewport = root.querySelector(".sn-rack__viewport");
  const track = root.querySelector(".sn-rack__track");
  const detail = root.querySelector(".sn-rack__detail");
  const detailPanel = root.querySelector(".sn-rack__detail-panel");

  const selectedName = root.querySelector(".sn-rack__selected-name");
  const selectedPrice = root.querySelector(".sn-rack__selected-price");
  const selectedCategory = root.querySelector(".sn-rack__selected-category");
  const openButton = root.querySelector(".sn-rack__open");
  const empty = root.querySelector(".sn-rack__empty");

  const detailImage = root.querySelector(".sn-rack__detail-image");
  const detailPlaceholder = root.querySelector(".sn-rack__detail-placeholder");
  const detailName = root.querySelector(".sn-rack__detail-name");
  const detailPrice = root.querySelector(".sn-rack__detail-price");
  const detailCategory = root.querySelector(".sn-rack__detail-category");
  const detailDescription = root.querySelector(".sn-rack__detail-description");
  const detailColours = root.querySelector(".sn-rack__detail-colours");
  const detailStock = root.querySelector(".sn-rack__stock");
  const addButton = root.querySelector(".sn-rack__add");
  const imageCount = root.querySelector(".sn-rack__detail-image-count");

  let allProducts = [];
  let visibleProducts = [];
  let selectedIndex = 0;
  let selectedColour = null;
  let imageIndex = 0;
  let activeFilter = "all";
  let detailOpen = false;
  let previousFocus = null;
  let suppressClick = false;
  let drag = null;

  const reducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const selectedProduct = () => visibleProducts[selectedIndex] || null;

  function productImages(product) {
    if (!product) return [];
    const preferred = imageForColour(product, selectedColour);
    if (!preferred) return [];
    return [
      preferred,
      ...product.images.filter(image => image.src !== preferred.src)
    ];
  }

  function setSelected(index, options = {}) {
    if (!visibleProducts.length) return;

    selectedIndex = Math.max(
      0,
      Math.min(visibleProducts.length - 1, index)
    );

    const product = selectedProduct();
    selectedColour = product.availableColours[0]?.name || null;
    imageIndex = 0;

    renderRackPosition();
    renderSelectedSummary();

    if (detailOpen) renderDetail();
  }

  function renderSelectedSummary() {
    const product = selectedProduct();
    if (!product) return;

    selectedName.textContent = product.name;
    selectedPrice.textContent = formatPrice(product.price);
    selectedCategory.textContent =
      product.category === "hijabs" ? "HIJABS" : "ACCESSORIES";

    openButton.textContent = "EXPLORE THIS PIECE";
  }

  function renderRackPosition(instant = false) {
    const cards = [...track.querySelectorAll(".sn-rack__hanger")];
    const viewportWidth = viewport.clientWidth;
    const cardWidth = cards[0]?.offsetWidth || 140;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 28;
    const step = cardWidth + gap;

    const offset = viewportWidth / 2 - cardWidth / 2 - selectedIndex * step;

    track.style.setProperty("--rack-offset", `${offset}px`);

    cards.forEach((card, index) => {
      const distance = index - selectedIndex;
      const absolute = Math.abs(distance);
      const focused = index === selectedIndex;

      card.classList.toggle("is-selected", focused);
      card.setAttribute("aria-pressed", String(focused));

      
card.style.setProperty("--rack-distance", distance);
card.style.setProperty("--rack-y", `${absolute * 7}px`);
      card.style.setProperty(
        "--rack-scale",
        String(Math.max(.68, 1 - absolute * .075))
      );
      card.style.setProperty(
        "--rack-depth",
        `${Math.max(-100, -absolute * 35)}px`
      );
      card.style.setProperty(
        "--rack-opacity",
        String(Math.max(.35, 1 - absolute * .17))
      );

      card.style.zIndex = String(100 - absolute);
    });

    track.classList.toggle("is-dragging", Boolean(drag));
    if (instant) track.classList.add("is-instant");
    else track.classList.remove("is-instant");
  }

  function buildRack() {
    visibleProducts = allProducts.filter(product =>
      activeFilter === "all" || product.category === activeFilter
    );

    root.querySelectorAll("[data-filter]").forEach(button => {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.filter === activeFilter)
      );
    });

    empty.hidden = visibleProducts.length > 0;
    viewport.hidden = visibleProducts.length === 0;
    root.querySelector(".sn-rack__scene").hidden = visibleProducts.length === 0;
    root.querySelector(".sn-rack__selected").hidden = visibleProducts.length === 0;
    root.querySelector(".sn-rack__hint").hidden = visibleProducts.length === 0;

    track.replaceChildren();

    if (!visibleProducts.length) return;

    selectedIndex = Math.min(selectedIndex, visibleProducts.length - 1);

    visibleProducts.forEach((product, index) => {
      const media = imageForColour(
        product,
        product.availableColours[0]?.name
      );

      const card = html(`
        <button class="sn-rack__hanger" type="button"
          data-index="${index}" aria-pressed="false"
          aria-label="Explore ${esc(product.name)}">
          <span class="sn-rack__hook" aria-hidden="true"></span>
          <span class="sn-rack__hanger-bar" aria-hidden="true"></span>
          <span class="sn-rack__garment">
            ${media
              ? `<img src="${esc(media.src)}" alt="${esc(media.alt || product.name)}" loading="lazy" draggable="false">`
              : `<span class="sn-rack__placeholder">SN</span>`}
          </span>
          <span class="sn-rack__hanger-name">${esc(product.name)}</span>
          <span class="sn-rack__hanger-price">${formatPrice(product.price)}</span>
        </button>
      `);

      card.addEventListener("pointerenter", event => {
        if (event.pointerType === "mouse" && !drag) {
          setSelected(index);
        }
      });

      card.addEventListener("focus", () => setSelected(index));

      card.addEventListener("click", () => {
        if (suppressClick) {
          suppressClick = false;
          return;
        }
        setSelected(index);
        openDetail();
      });

      track.append(card);
    });

    requestAnimationFrame(() => renderRackPosition(true));
    renderSelectedSummary();
  }

  function openDetail() {
    const product = selectedProduct();
    if (!product || detailOpen) return;

    previousFocus = document.activeElement;
    detailOpen = true;
    detail.hidden = false;
    detail.setAttribute("aria-hidden", "false");
    document.body.classList.add("no-scroll");

    renderDetail();

    requestAnimationFrame(() => {
      detail.classList.add("is-open");
      root.querySelector(".sn-rack__close").focus();
    });
  }

  function closeDetail() {
    if (!detailOpen) return;

    detailOpen = false;
    detail.classList.remove("is-open");
    detail.setAttribute("aria-hidden", "true");
    document.body.classList.remove("no-scroll");

    window.setTimeout(() => {
      if (!detailOpen) detail.hidden = true;
    }, reducedMotion() ? 0 : 360);

    previousFocus?.focus?.();
  }

  function renderDetail() {
    const product = selectedProduct();
    if (!product) return;

    const images = productImages(product);
    const media = images[imageIndex] || images[0] || null;

    detailImage.hidden = !media;
    detailPlaceholder.hidden = Boolean(media);

    if (media) {
      detailImage.src = media.src;
      detailImage.alt = media.alt || product.name;
    } else {
      detailImage.removeAttribute("src");
      detailImage.alt = "";
    }

    imageCount.textContent = images.length > 1
      ? `${imageIndex + 1} / ${images.length}`
      : "";

    root.querySelectorAll(".sn-rack__image-nav").forEach(button => {
      button.hidden = images.length < 2;
    });

    detailName.textContent = product.name;
    detailPrice.textContent = formatPrice(product.price);
    detailCategory.textContent =
      product.category === "hijabs" ? "HIJABS" : "ACCESSORIES";
    detailDescription.textContent = product.description || "";

    detailColours.replaceChildren();

    if (product.availableColours.length) {
      const label = document.createElement("p");
      label.className = "sn-rack__colour-label";
      label.textContent = "AVAILABLE COLOURS";
      detailColours.append(label);

      product.availableColours.forEach(colour => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "sn-rack__swatch";
        button.textContent = colour.name;
        button.setAttribute(
          "aria-pressed",
          String(colour.name === selectedColour)
        );

        if (colour.hex) {
          button.style.setProperty("--swatch-colour", colour.hex);
        }

        button.addEventListener("click", () => {
          selectedColour = colour.name;
          imageIndex = 0;
          renderDetail();
        });

        detailColours.append(button);
      });
    }

    const inStock = isInStock(product);
    addButton.disabled = !inStock;
    addButton.textContent = inStock ? "ADD TO CART" : "SOLD OUT";
    detailStock.textContent = inStock
      ? "Ready to make it yours?"
      : "Currently unavailable.";
  }

  function changeImage(direction) {
    const images = productImages(selectedProduct());
    if (images.length < 2) return;

    imageIndex = (imageIndex + direction + images.length) % images.length;
    renderDetail();
  }

  function moveRackBy(delta) {
    if (!visibleProducts.length) return;
    setSelected(selectedIndex + delta);
  }

  // Pointer interaction: mouse drag, mouse hover and touch gestures.
  viewport.addEventListener("pointerdown", event => {
    if (detailOpen || !visibleProducts.length) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;

    drag = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      startIndex: selectedIndex,
      moved: false
    };

    viewport.setPointerCapture(event.pointerId);
    track.classList.add("is-dragging");
  });

  viewport.addEventListener("pointermove", event => {
    if (!drag || drag.id !== event.pointerId) {
      if (event.pointerType === "mouse" && event.buttons === 0) {
        const card = event.target.closest?.("[data-index]");
        if (card && viewport.contains(card)) {
          const index = Number(card.dataset.index);
          if (Number.isInteger(index) && index !== selectedIndex) {
            setSelected(index);
          }
        }
      }
      return;
    }

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;

    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    if (Math.abs(dx) > 7 || Math.abs(dy) > 7) drag.moved = true;

    const cards = track.querySelectorAll(".sn-rack__hanger");
    const step = (cards[0]?.offsetWidth || 140) +
      (parseFloat(getComputedStyle(track).columnGap) || 28);

    track.style.setProperty(
      "--rack-offset",
      `${viewport.clientWidth / 2 - (cards[0]?.offsetWidth || 140) / 2 -
        drag.startIndex * step + dx}px`
    );
  });

  function finishDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const moved = drag.moved;

    if (moved) suppressClick = true;

    if (event.pointerType !== "mouse" && dy < -75 &&
        Math.abs(dy) > Math.abs(dx) * 1.15) {
      drag = null;
      renderRackPosition();
      openDetail();
      return;
    }

    const cards = track.querySelectorAll(".sn-rack__hanger");
    const step = (cards[0]?.offsetWidth || 140) +
      (parseFloat(getComputedStyle(track).columnGap) || 28);

    const distance = Math.round(-dx / step);
    const extra = Math.abs(dx) > 35 && distance === 0
      ? (dx < 0 ? 1 : -1)
      : 0;

    drag = null;
    setSelected(dragIndexClamp(
      selectedIndex + distance + extra,
      visibleProducts.length
    ));

    renderRackPosition();

    if (moved) {
      window.setTimeout(() => { suppressClick = false; }, 120);
    }
  }

  function dragIndexClamp(index, length) {
    return Math.max(0, Math.min(length - 1, index));
  }

  viewport.addEventListener("pointerup", finishDrag);
  viewport.addEventListener("pointercancel", event => {
    if (!drag || drag.id !== event.pointerId) return;
    drag = null;
    renderRackPosition();
  });

  viewport.addEventListener("keydown", event => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      moveRackBy(1);
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveRackBy(-1);
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openDetail();
    }
  });

  root.querySelectorAll("[data-filter]").forEach(button => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      selectedIndex = 0;
      selectedColour = null;
      imageIndex = 0;
      buildRack();
    });
  });

  openButton.addEventListener("click", openDetail);
  root.querySelector(".sn-rack__close").addEventListener("click", closeDetail);
  root.querySelector(".sn-rack__detail-backdrop").addEventListener("click", closeDetail);

  root.querySelector(".sn-rack__image-prev").addEventListener("click", () => changeImage(-1));
  root.querySelector(".sn-rack__image-next").addEventListener("click", () => changeImage(1));

  root.querySelector(".sn-rack__detail").addEventListener("keydown", event => {
    if (event.key === "Escape") closeDetail();
    if (event.key === "ArrowLeft") changeImage(-1);
    if (event.key === "ArrowRight") changeImage(1);
  });

  addButton.addEventListener("click", () => {
    const product = selectedProduct();
    if (!product || !isInStock(product)) return;

    const media = productImages(product)[imageIndex] || null;

    addItem(product, {
      colour: selectedColour,
      quantity: 1,
      image: media?.src || null
    });

    closeDetail();
    openCart();
  });

  window.addEventListener("resize", () => {
    if (!drag && !detailOpen) renderRackPosition(true);
  });

  getProducts()
    .then(products => {
      allProducts = (products || []).filter(product => product.active !== false);
      buildRack();
    })
    .catch(() => {
      empty.hidden = false;
      empty.textContent = "We couldn't load the collection. Please refresh.";
      root.querySelector(".sn-rack__scene").hidden = true;
      root.querySelector(".sn-rack__selected").hidden = true;
      root.querySelector(".sn-rack__hint").hidden = true;
    });

  return root;
}
