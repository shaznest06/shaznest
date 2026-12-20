
import { getProducts } from "../api.js";
import { addItem } from "../cart.js";
import { imageForColour, isInStock } from "../product-model.js";
import { formatPrice, html, esc } from "../utils.js";
import { openCart } from "./CartDrawer.js";

export function Showroom() {
  const root = html(`
    <section class="sn-showroom-v2">
      <header class="sn-v2__header">
        <p class="eyebrow">THE SHA Z NEST EDIT</p>
        <h2>Discover your <em>signature.</em></h2>
        <p>Explore pieces, find your favourites.</p>
      </header>

      <nav class="sn-v2__filters" aria-label="Filter collection">
        <button type="button" data-filter="all" aria-pressed="true">All pieces</button>
        <button type="button" data-filter="hijabs" aria-pressed="false">Hijabs</button>
        <button type="button" data-filter="accessories" aria-pressed="false">Accessories</button>
      </nav>

      <div class="sn-v2__stage" aria-live="polite">
        <div class="sn-v2__visual">
          <span class="sn-v2__visual-label">SELECTED PIECE</span>
          <button class="sn-v2__stage-arrow sn-v2__stage-arrow--prev"
            type="button" data-step="-1" aria-label="Previous product">←</button>
          <div class="sn-v2__image-frame">
            <img class="sn-v2__hero-image" alt="">
            <div class="sn-v2__image-empty" hidden>Image coming soon</div>
          </div>
          <button class="sn-v2__stage-arrow sn-v2__stage-arrow--next"
            type="button" data-step="1" aria-label="Next product">→</button>
          <div class="sn-v2__image-count"></div>
        </div>

        <div class="sn-v2__details">
          <p class="sn-v2__category eyebrow"></p>
          <h3 class="sn-v2__name">Explore our collection</h3>
          <p class="sn-v2__price"></p>
          <p class="sn-v2__description"></p>
          <div class="sn-v2__colours"></div>
          <button class="btn btn--primary sn-v2__add" type="button">
            ADD TO CART
          </button>
          <p class="sn-v2__stock-note"></p>
        </div>
      </div>

      <div class="sn-v2__rail-heading">
        <span>THE COLLECTION</span>
        <span class="sn-v2__rail-count"></span>
      </div>

      <div class="sn-v2__rail-window">
        <div class="sn-v2__rail"></div>
      </div>
      <p class="sn-v2__hint">SELECT A PIECE TO VIEW DETAILS</p>
      <p class="sn-v2__empty" hidden>New pieces are coming soon.</p>
    </section>
  `);

  const rail = root.querySelector(".sn-v2__rail");
  const stage = root.querySelector(".sn-v2__stage");
  const heroImage = root.querySelector(".sn-v2__hero-image");
  const imageEmpty = root.querySelector(".sn-v2__image-empty");
  const imageCount = root.querySelector(".sn-v2__image-count");
  const name = root.querySelector(".sn-v2__name");
  const price = root.querySelector(".sn-v2__price");
  const description = root.querySelector(".sn-v2__description");
  const category = root.querySelector(".sn-v2__category");
  const colours = root.querySelector(".sn-v2__colours");
  const addButton = root.querySelector(".sn-v2__add");
  const stockNote = root.querySelector(".sn-v2__stock-note");
  const empty = root.querySelector(".sn-v2__empty");

  let allProducts = [];
  let visibleProducts = [];
  let selectedIndex = 0;
  let selectedColour = null;
  let imageIndex = 0;
  let activeFilter = "all";

  const selectedProduct = () => visibleProducts[selectedIndex] || null;

  function getProductImages(product) {
    if (!product) return [];
    const preferred = imageForColour(product, selectedColour);
    if (!preferred) return [];
    const rest = product.images.filter((item) => item.src !== preferred.src);
    return [preferred, ...rest];
  }

  function animateImageChange() {
    heroImage.classList.remove("is-changing");
    void heroImage.offsetWidth;
    heroImage.classList.add("is-changing");
  }

  function renderRail() {
    visibleProducts = allProducts.filter((product) =>
      activeFilter === "all" || product.category === activeFilter
    );

    rail.replaceChildren();
    root.querySelectorAll("[data-filter]").forEach((button) => {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.filter === activeFilter)
      );
    });

    root.querySelector(".sn-v2__rail-count").textContent =
      `${visibleProducts.length} PIECES`;

    empty.hidden = visibleProducts.length > 0;
    stage.hidden = visibleProducts.length === 0;
    root.querySelector(".sn-v2__rail-heading").hidden = visibleProducts.length === 0;
    root.querySelector(".sn-v2__rail-window").hidden = visibleProducts.length === 0;
    root.querySelector(".sn-v2__hint").hidden = visibleProducts.length === 0;

    if (!visibleProducts.length) return;

    if (selectedIndex >= visibleProducts.length) selectedIndex = 0;

    visibleProducts.forEach((product, index) => {
      const media = imageForColour(product, product.availableColours[0]?.name);
      const item = html(`
        <button type="button"
          class="sn-v2__rail-item"
          data-index="${index}"
          aria-pressed="${index === selectedIndex}"
          aria-label="View ${esc(product.name)}">
          <span class="sn-v2__rail-image">
            ${media
              ? `<img src="${esc(media.src)}" alt="" loading="lazy">`
              : `<span class="sn-v2__rail-placeholder">SN</span>`}
          </span>
          <span class="sn-v2__rail-name">${esc(product.name)}</span>
          <span class="sn-v2__rail-price">${formatPrice(product.price)}</span>
        </button>
      `);

      item.addEventListener("click", () => selectProduct(index));
      rail.append(item);
    });

    renderStage(false);
  }

  function selectProduct(index) {
    if (!visibleProducts.length) return;
    selectedIndex = (index + visibleProducts.length) % visibleProducts.length;
    selectedColour = selectedProduct().availableColours[0]?.name || null;
    imageIndex = 0;

    renderRailSelection();
    renderStage(true);
  }

  function renderRailSelection() {
    rail.querySelectorAll("[data-index]").forEach((button) => {
      const active = Number(button.dataset.index) === selectedIndex;
      button.setAttribute("aria-pressed", String(active));
      button.classList.toggle("is-active", active);
    });

    const activeItem = rail.querySelector(`[data-index="${selectedIndex}"]`);
    activeItem?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto" : "smooth",
      block: "nearest",
      inline: "center"
    });
  }

  function renderStage(animate) {
    const product = selectedProduct();
    if (!product) return;

    const images = getProductImages(product);
    const media = images[imageIndex] || images[0] || null;

    if (animate) animateImageChange();

    heroImage.hidden = !media;
    imageEmpty.hidden = Boolean(media);
    if (media) {
      heroImage.src = media.src;
      heroImage.alt = media.alt || product.name;
    } else {
      heroImage.removeAttribute("src");
      heroImage.alt = "";
    }

    imageCount.textContent = images.length > 1
      ? `${imageIndex + 1} / ${images.length}`
      : "";

    name.textContent = product.name;
    price.textContent = formatPrice(product.price);
    description.textContent = product.description || "";
    category.textContent =
      product.category === "hijabs" ? "HIJABS" : "ACCESSORIES";

    colours.replaceChildren();

    if (product.availableColours.length) {
      const label = document.createElement("p");
      label.className = "sn-v2__colour-label";
      label.textContent = "AVAILABLE COLOURS";
      colours.append(label);

      product.availableColours.forEach((colour) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "sn-v2__swatch";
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
          renderStage(true);
        });

        colours.append(button);
      });
    }

    const inStock = isInStock(product);
    addButton.disabled = !inStock;
    addButton.textContent = inStock ? "ADD TO CART" : "SOLD OUT";
    stockNote.textContent = inStock ? "Ready to make it yours?" : "Currently unavailable.";

    root.querySelectorAll("[data-step]").forEach((button) => {
      button.hidden = visibleProducts.length < 2;
    });

    root.querySelector(".sn-v2__image-frame").classList.toggle(
      "has-multiple-images", images.length > 1
    );

    root.querySelector(".sn-v2__image-frame").onclick = null;
    if (images.length > 1) {
      root.querySelector(".sn-v2__image-frame").onclick = () => {
        imageIndex = (imageIndex + 1) % images.length;
        renderStage(true);
      };
    }
  }

  function stepProduct(direction) {
    selectProduct(selectedIndex + direction);
  }

  root.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      selectedIndex = 0;
      selectedColour = null;
      imageIndex = 0;
      renderRail();
    });
  });

  root.querySelectorAll("[data-step]").forEach((button) => {
    button.addEventListener("click", () => {
      stepProduct(Number(button.dataset.step));
    });
  });

  addButton.addEventListener("click", () => {
    const product = selectedProduct();
    if (!product || !isInStock(product)) return;

    const media = getProductImages(product)[imageIndex] || null;
    addItem(product, {
      colour: selectedColour,
      quantity: 1,
      image: media?.src || null
    });
    openCart();
  });

  getProducts()
    .then((products) => {
      allProducts = products || [];
      renderRail();
    })
    .catch(() => {
      empty.hidden = false;
      empty.textContent = "We couldn't load the collection. Please refresh.";
      stage.hidden = true;
      root.querySelector(".sn-v2__rail-heading").hidden = true;
      root.querySelector(".sn-v2__rail-window").hidden = true;
    });

  return root;
}
