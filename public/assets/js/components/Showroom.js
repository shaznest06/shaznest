import { getProducts } from "../api.js";
import { addItem } from "../cart.js";
import { imageForColour, isInStock } from "../product-model.js";
import { formatPrice, html, esc } from "../utils.js";
import { openCart } from "./CartDrawer.js";

const STYLE_ID = "sn-future-showroom-css";
const STYLE_HREF = "/assets/css/showroom-futuristic.css";

function ensureStyles() {
  document.body.classList.add("sn-future-theme");
  if (!document.getElementById(STYLE_ID)) {
    const link = document.createElement("link");
    link.id = STYLE_ID;
    link.rel = "stylesheet";
    link.href = STYLE_HREF;
    document.head.append(link);
  }
}

export function Showroom() {
  ensureStyles();

  const root = html(`
    <section class="sn-future" aria-label="ShaZ Nest interactive collection">
      <header class="sn-future__intro">
        <p class="sn-future__eyebrow">THE SHA Z NEST COLLECTION</p>
        <h2>Discover your <em>signature.</em></h2>
        <p class="sn-future__sub">A new way to explore pieces chosen with love.</p>
      </header>

      <nav class="sn-future__filters" aria-label="Choose collection">
        <button type="button" data-filter="all" aria-pressed="true">All pieces</button>
        <button type="button" data-filter="hijabs" aria-pressed="false">Hijabs</button>
        <button type="button" data-filter="accessories" aria-pressed="false">Accessories</button>
      </nav>

      <div class="sn-future__stage">
        <div class="sn-future__glow" aria-hidden="true"></div>
        <div class="sn-future__orbit sn-future__orbit--one" aria-hidden="true"></div>
        <div class="sn-future__orbit sn-future__orbit--two" aria-hidden="true"></div>
        <div class="sn-future__cylinder" tabindex="0" role="region"
          aria-label="Interactive circular product rack. Drag horizontally to rotate.">
          <div class="sn-future__ring"></div>
        </div>
        <div class="sn-future__floor" aria-hidden="true"></div>
        <div class="sn-future__stage-label"><span></span> IMMERSIVE SHOWROOM <span></span></div>
      </div>

      <div class="sn-future__selection" aria-live="polite">
        <p class="sn-future__selection-type">OUR COLLECTION</p>
        <h3 class="sn-future__selection-name">Loading collection</h3>
        <p class="sn-future__selection-price"></p>
        <button type="button" class="sn-future__discover">DISCOVER THIS PIECE <span>↗</span></button>
      </div>

      <p class="sn-future__hint">DRAG TO ROTATE · HOVER TO FOCUS · SELECT TO EXPLORE</p>
      <p class="sn-future__empty" hidden>New pieces are coming soon.</p>

      <div class="sn-future__detail" hidden aria-hidden="true">
        <button type="button" class="sn-future__backdrop" aria-label="Close product details"></button>
        <section class="sn-future__panel" role="dialog" aria-modal="true" aria-label="Product details">
          <button type="button" class="sn-future__close" aria-label="Close product details">×</button>
          <div class="sn-future__detail-media">
            <button type="button" class="sn-future__image-arrow sn-future__image-arrow--prev" aria-label="Previous image">‹</button>
            <img class="sn-future__detail-image" alt="">
            <div class="sn-future__image-empty" hidden>Image coming soon</div>
            <button type="button" class="sn-future__image-arrow sn-future__image-arrow--next" aria-label="Next image">›</button>
            <p class="sn-future__image-count"></p>
          </div>
          <div class="sn-future__detail-copy">
            <p class="sn-future__detail-type"></p>
            <h2 class="sn-future__detail-name"></h2>
            <p class="sn-future__detail-price"></p>
            <p class="sn-future__detail-description"></p>
            <div class="sn-future__colours"></div>
            <p class="sn-future__stock"></p>
            <button type="button" class="sn-future__add">ADD TO CART</button>
          </div>
        </section>
      </div>
    </section>
  `);

  const $ = (selector) => root.querySelector(selector);
  const cylinder = $(".sn-future__cylinder");
  const ring = $(".sn-future__ring");
  const detail = $(".sn-future__detail");
  const panel = $(".sn-future__panel");
  const closeButton = detail.querySelector(".sn-future__close");
  const backdrop = detail.querySelector(".sn-future__backdrop");
  const previousImageButton = detail.querySelector(".sn-future__image-arrow--prev");
  const nextImageButton = detail.querySelector(".sn-future__image-arrow--next");
  // Keep the fixed dialog outside animated route containers; transformed ancestors
  // otherwise make "fixed" position relative to the page section, not the viewport.
  document.body.append(detail);
  const empty = $(".sn-future__empty");
  const discover = $(".sn-future__discover");
  const detailImage = $(".sn-future__detail-image");
  const imageEmpty = $(".sn-future__image-empty");
  const detailName = $(".sn-future__detail-name");
  const detailPrice = $(".sn-future__detail-price");
  const detailType = $(".sn-future__detail-type");
  const detailDescription = $(".sn-future__detail-description");
  const coloursNode = $(".sn-future__colours");
  const stockNode = $(".sn-future__stock");
  const addButton = $(".sn-future__add");
  const imageCount = $(".sn-future__image-count");

  let products = [];
  let visible = [];
  let selected = 0;
  let selectedColour = null;
  let imageIndex = 0;
  let filter = "all";
  let rotation = 0;
  let radius = 260;
  let stepAngle = 0;
  let pointer = null;
  let detailOpen = false;
  let previousFocus = null;
  let suppressClick = false;
  let settleTimer = 0;

  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const current = () => visible[selected] || null;
  const productImages = (product) => {
    if (!product) return [];
    const preferred = imageForColour(product, selectedColour);
    return preferred ? [preferred, ...product.images.filter((img) => img.src !== preferred.src)] : [];
  };

  function calculateGeometry() {
    const count = Math.max(visible.length, 1);
    stepAngle = 360 / count;
    radius = count <= 1 ? 0 : Math.max(245, Math.min(440, count * 34));
    root.style.setProperty("--sn-ring-radius", `${radius}px`);
    root.style.setProperty("--sn-ring-angle", `${stepAngle}deg`);
  }

  function normaliseRotation(value) {
    return ((value % 360) + 360) % 360;
  }

  function nearestIndex(angle) {
    if (!visible.length) return 0;
    const positive = normaliseRotation(-angle);
    return Math.round(positive / stepAngle) % visible.length;
  }

  function applyRotation(animate = true) {
    if (!visible.length) return;
    ring.style.transition = animate && !reducedMotion()
      ? "transform 850ms cubic-bezier(.16, 1, .3, 1)"
      : "none";
    ring.style.transform = `translateZ(${-radius}px) rotateY(${rotation}deg)`;
    const cards = [...ring.children];
    cards.forEach((card, index) => {
      card.classList.toggle("is-front", index === selected);
      card.setAttribute("aria-pressed", String(index === selected));
      card.style.zIndex = String(100 + Math.round(Math.cos((index * stepAngle + rotation) * Math.PI / 180) * 50));
    });
  }

  function setSelected(index, animate = true) {
    if (!visible.length) return;
    selected = ((index % visible.length) + visible.length) % visible.length;
    selectedColour = visible[selected].availableColours[0]?.name || null;
    imageIndex = 0;
    rotation = -selected * stepAngle;
    applyRotation(animate);
    renderSelection();
    if (detailOpen) renderDetail();
  }

  function renderSelection() {
    const product = current();
    if (!product) return;
    $(".sn-future__selection-name").textContent = product.name;
    $(".sn-future__selection-price").textContent = formatPrice(product.price);
    $(".sn-future__selection-type").textContent = product.category === "hijabs" ? "HIJABS" : "ACCESSORIES";
    cylinder.setAttribute("aria-label", `${product.name}. ${selected + 1} of ${visible.length}. Drag horizontally to rotate.`);
  }

  function buildRing() {
    visible = products.filter((product) => filter === "all" || product.category === filter);
    root.querySelectorAll("[data-filter]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
    });
    empty.hidden = visible.length > 0;
    cylinder.hidden = visible.length === 0;
    $(".sn-future__stage").hidden = visible.length === 0;
    $(".sn-future__selection").hidden = visible.length === 0;
    $(".sn-future__hint").hidden = visible.length === 0;
    ring.replaceChildren();
    if (!visible.length) return;

    selected = Math.min(selected, visible.length - 1);
    calculateGeometry();

    visible.forEach((product, index) => {
      const media = imageForColour(product, product.availableColours?.[0]?.name);
      const card = html(`
        <button class="sn-future__item" type="button" data-index="${index}"
          aria-pressed="false" aria-label="View ${esc(product.name)}">
          <span class="sn-future__item-frame">
            ${media
              ? `<img src="${esc(media.src)}" alt="${esc(media.alt || product.name)}" draggable="false" loading="${index < 8 ? "eager" : "lazy"}">`
              : `<span class="sn-future__item-placeholder">ShaZ Nest</span>`}
          </span>
          <span class="sn-future__item-name">${esc(product.name)}</span>
          <span class="sn-future__item-price">${formatPrice(product.price)}</span>
        </button>
      `);
      card.style.transform = `rotateY(${index * stepAngle}deg) translateZ(${radius}px)`;
      card.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "mouse" && !pointer && !detailOpen) setSelected(index);
      });
      card.addEventListener("focus", () => setSelected(index));
      card.addEventListener("click", () => {
        if (suppressClick) { suppressClick = false; return; }
        setSelected(index);
        openDetail();
      });
      ring.append(card);
    });

    rotation = -selected * stepAngle;
    applyRotation(false);
    renderSelection();
  }

  function renderDetail() {
    const product = current();
    if (!product) return;
    const images = productImages(product);
    const media = images[imageIndex] || images[0] || null;
    detailImage.hidden = !media;
    imageEmpty.hidden = Boolean(media);
    if (media) {
      detailImage.src = media.src;
      detailImage.alt = media.alt || product.name;
    } else {
      detailImage.removeAttribute("src");
      detailImage.alt = "";
    }
    imageCount.textContent = images.length > 1 ? `${imageIndex + 1} / ${images.length}` : "";
    detail.querySelectorAll(".sn-future__image-arrow").forEach((button) => {
      button.hidden = images.length < 2;
    });
    detailName.textContent = product.name;
    detailPrice.textContent = formatPrice(product.price);
    detailType.textContent = product.category === "hijabs" ? "HIJABS" : "ACCESSORIES";
    detailDescription.textContent = product.description || "";
    coloursNode.replaceChildren();

    if (product.availableColours?.length) {
      const label = document.createElement("p");
      label.className = "sn-future__colour-label";
      label.textContent = "AVAILABLE COLOURS";
      coloursNode.append(label);
      product.availableColours.forEach((colour) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "sn-future__colour";
        button.textContent = colour.name;
        button.setAttribute("aria-pressed", String(colour.name === selectedColour));
        if (colour.hex) button.style.setProperty("--sn-swatch", colour.hex);
        button.addEventListener("click", () => {
          selectedColour = colour.name;
          imageIndex = 0;
          renderDetail();
        });
        coloursNode.append(button);
      });
    }

    const available = isInStock(product);
    addButton.disabled = !available;
    addButton.textContent = available ? "ADD TO CART" : "SOLD OUT";
    stockNode.textContent = available ? "Ready to make it yours?" : "Currently unavailable.";
  }

  function openDetail() {
    if (!current() || detailOpen) return;
    previousFocus = document.activeElement;
    detailOpen = true;
    renderDetail();
    detail.hidden = false;
    detail.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("sn-dialog-open");\n    document.body.classList.add("no-scroll");
    requestAnimationFrame(() => {
      detail.classList.add("is-open");
      closeButton.focus({ preventScroll: true });
    });
  }

  function closeDetail() {
    if (!detailOpen) return;
    detailOpen = false;
    detail.classList.remove("is-open");
    detail.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("sn-dialog-open");\n    document.body.classList.remove("no-scroll");
    window.setTimeout(() => {
      if (!detailOpen) detail.hidden = true;
    }, reducedMotion() ? 0 : 520);
    previousFocus?.focus?.();
  }

  function changeImage(direction) {
    const images = productImages(current());
    if (images.length < 2) return;
    imageIndex = (imageIndex + direction + images.length) % images.length;
    renderDetail();
  }

  function snapToNearest() {
    if (!visible.length) return;
    const index = nearestIndex(rotation);
    setSelected(index, true);
  }

  cylinder.addEventListener("pointerdown", (event) => {
    if (detailOpen || !visible.length || (event.pointerType === "mouse" && event.button !== 0)) return;
    pointer = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      startRotation: rotation,
      lastX: event.clientX,
      lastTime: performance.now(),
      velocity: 0,
      moved: false
    };
    cylinder.setPointerCapture(event.pointerId);
    ring.style.transition = "none";
  });

  cylinder.addEventListener("pointermove", (event) => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) pointer.moved = true;
    const now = performance.now();
    const dt = Math.max(1, now - pointer.lastTime);
    pointer.velocity = (event.clientX - pointer.lastX) / dt;
    pointer.lastX = event.clientX;
    pointer.lastTime = now;

    if (Math.abs(dy) > Math.abs(dx) * 1.2 && Math.abs(dy) > 65) return;
    rotation = pointer.startRotation + dx / Math.max(radius, 220) * (180 / Math.PI);
    ring.style.transform = `translateZ(${-radius}px) rotateY(${rotation}deg)`;
  });

  function finishPointer(event) {
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    const wasMoved = pointer.moved;
    const velocity = pointer.velocity;
    pointer = null;

    if (wasMoved) suppressClick = true;

    if (event.pointerType !== "mouse" && dy < -70 && Math.abs(dy) > Math.abs(dx) * 1.15) {
      openDetail();
    } else {
      const momentum = Math.max(-32, Math.min(32, velocity * 520));
      rotation += momentum;
      snapToNearest();
    }

    if (wasMoved) window.setTimeout(() => { suppressClick = false; }, 220);
  }

  cylinder.addEventListener("pointerup", finishPointer);
  cylinder.addEventListener("pointercancel", (event) => {
    if (!pointer || pointer.id !== event.pointerId) return;
    pointer = null;
    snapToNearest();
  });

  cylinder.addEventListener("keydown", (event) => {
    if (event.key === "ArrowRight") { event.preventDefault(); setSelected(selected + 1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); setSelected(selected - 1); }
    if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openDetail(); }
  });

  root.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      filter = button.dataset.filter;
      selected = 0;
      selectedColour = null;
      imageIndex = 0;
      buildRing();
    });
  });

  discover.addEventListener("click", openDetail);
  closeButton.addEventListener("click", closeDetail);
  backdrop.addEventListener("click", closeDetail);
  previousImageButton.addEventListener("click", () => changeImage(-1));
  nextImageButton.addEventListener("click", () => changeImage(1));
  detail.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeDetail();
    if (event.key === "ArrowLeft") changeImage(-1);
    if (event.key === "ArrowRight") changeImage(1);
  });

  addButton.addEventListener("click", () => {
    const product = current();
    if (!product || !isInStock(product)) return;
    const media = productImages(product)[imageIndex] || null;
    addItem(product, { colour: selectedColour, quantity: 1, image: media?.src || null });
    closeDetail();
    openCart();
  });

  window.addEventListener("resize", () => {
    if (!visible.length || pointer || detailOpen) return;
    calculateGeometry();
    visible.forEach((_, index) => {
      const card = ring.children[index];
      if (card) card.style.transform = `rotateY(${index * stepAngle}deg) translateZ(${radius}px)`;
    });
    applyRotation(false);
  });

  getProducts()
    .then((list) => {
      products = (list || []).filter((product) =>
        product.active !== false && ["hijabs", "accessories"].includes(product.category)
      );
      buildRing();
    })
    .catch(() => {
      empty.hidden = false;
      empty.textContent = "We couldn't load the collection. Please refresh.";
      $(".sn-future__stage").hidden = true;
      $(".sn-future__selection").hidden = true;
      $(".sn-future__hint").hidden = true;
    });

  return root;
}
