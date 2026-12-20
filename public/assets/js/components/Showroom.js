
import { getProducts } from "../api.js";
import { addItem } from "../cart.js";
import { imageForColour, isInStock } from "../product-model.js";
import { formatPrice, html, esc } from "../utils.js";
import { openCart } from "./CartDrawer.js";

export function Showroom() {
  const root = html(`
    <section class="sn-showroom">
      <header class="sn-showroom__header">
        <p class="eyebrow">THE SHA Z NEST EDIT</p>
        <h2>Discover your <em>signature.</em></h2>
        <p>Explore our thoughtfully curated collection.</p>
      </header>

      <nav class="sn-showroom__filters" aria-label="Collection">
        <button type="button" data-filter="all" aria-pressed="true">All</button>
        <button type="button" data-filter="hijabs" aria-pressed="false">Hijabs</button>
        <button type="button" data-filter="accessories" aria-pressed="false">Accessories</button>
      </nav>

      <div class="sn-showroom__collection">
        <div class="sn-showroom__rail">
          <div class="sn-showroom__rail-line"></div>
          <div class="sn-showroom__items" aria-label="Select a product"></div>
        </div>
        <p class="sn-showroom__hint">SELECT A PIECE TO EXPLORE</p>
      </div>

      <div class="sn-showroom__detail" hidden>
        <button type="button" class="sn-showroom__back">← BACK TO COLLECTION</button>
        <div class="sn-showroom__stage">
          <button type="button" class="sn-showroom__arrow" data-step="-1" aria-label="Previous product">←</button>
          <div class="sn-showroom__image-wrap">
            <img class="sn-showroom__main-image" alt="">
          </div>
          <button type="button" class="sn-showroom__arrow" data-step="1" aria-label="Next product">→</button>
        </div>
        <div class="sn-showroom__info">
          <p class="eyebrow sn-showroom__category"></p>
          <h3 class="sn-showroom__name"></h3>
          <p class="sn-showroom__price"></p>
          <p class="sn-showroom__description"></p>
          <div class="sn-showroom__colours"></div>
          <button type="button" class="btn btn--primary sn-showroom__add">
            ADD TO CART
          </button>
        </div>
      </div>
    </section>
  `);

  const itemsRoot = root.querySelector(".sn-showroom__items");
  const collection = root.querySelector(".sn-showroom__collection");
  const detail = root.querySelector(".sn-showroom__detail");
  const image = root.querySelector(".sn-showroom__main-image");
  const name = root.querySelector(".sn-showroom__name");
  const price = root.querySelector(".sn-showroom__price");
  const description = root.querySelector(".sn-showroom__description");
  const category = root.querySelector(".sn-showroom__category");
  const colours = root.querySelector(".sn-showroom__colours");
  const addButton = root.querySelector(".sn-showroom__add");

  let allProducts = [];
  let visibleProducts = [];
  let selectedProduct = null;
  let selectedColour = null;
  let activeFilter = "all";

  function productImage(product, colour) {
    return imageForColour(product, colour);
  }

  function renderRail() {
    visibleProducts = allProducts.filter((product) =>
      activeFilter === "all" || product.category === activeFilter
    );

    itemsRoot.replaceChildren();

    root.querySelectorAll("[data-filter]").forEach((button) => {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.filter === activeFilter)
      );
    });

    if (!visibleProducts.length) {
      itemsRoot.innerHTML = '<p class="sn-showroom__empty">New pieces are coming soon.</p>';
      return;
    }

    visibleProducts.forEach((product, index) => {
      const colour = product.availableColours[0]?.name || null;
      const media = productImage(product, colour);

      const button = html(`
        <button type="button" class="sn-showroom__hanger" aria-label="Explore ${esc(product.name)}">
          <span class="sn-showroom__hook"></span>
          <span class="sn-showroom__garment">
            ${media
              ? `<img src="${esc(media.src)}" alt="${esc(product.name)}" loading="lazy">`
              : `<span class="sn-showroom__placeholder">${esc(product.name)}</span>`}
          </span>
          <span class="sn-showroom__hanger-name">${esc(product.name)}</span>
        </button>
      `);

      button.addEventListener("click", () => openProduct(index));
      itemsRoot.append(button);
    });
  }

  function openProduct(index) {
    selectedProduct = visibleProducts[index];
    if (!selectedProduct) return;

    selectedColour = selectedProduct.availableColours[0]?.name || null;
    renderDetail();

    collection.hidden = true;
    detail.hidden = false;
    detail.classList.remove("is-entering");
    void detail.offsetWidth;
    detail.classList.add("is-entering");
  }

  function renderDetail() {
    const product = selectedProduct;
    const media = productImage(product, selectedColour);

    image.src = media?.src || "";
    image.alt = media?.alt || product.name;
    image.hidden = !media;

    name.textContent = product.name;
    price.textContent = formatPrice(product.price);
    description.textContent = product.description || "";
    category.textContent = product.category === "hijabs" ? "HIJABS" : "ACCESSORIES";

    colours.replaceChildren();

    if (product.availableColours.length) {
      const label = document.createElement("p");
      label.className = "sn-showroom__colour-label";
      label.textContent = "SELECT COLOUR";
      colours.append(label);

      product.availableColours.forEach((colour) => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "sn-showroom__swatch";
        button.textContent = colour.name;
        button.setAttribute("aria-pressed", String(colour.name === selectedColour));

        if (colour.hex) {
          button.style.setProperty("--swatch-colour", colour.hex);
        }

        button.addEventListener("click", () => {
          selectedColour = colour.name;
          renderDetail();
        });

        colours.append(button);
      });
    }

    const inStock = isInStock(product);
    addButton.disabled = !inStock;
    addButton.textContent = inStock ? "ADD TO CART" : "SOLD OUT";
  }

  function stepProduct(direction) {
    if (!visibleProducts.length) return;
    const current = visibleProducts.findIndex((p) => p.id === selectedProduct?.id);
    const next = (current + direction + visibleProducts.length) % visibleProducts.length;
    selectedProduct = visibleProducts[next];
    selectedColour = selectedProduct.availableColours[0]?.name || null;
    renderDetail();
  }

  root.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      collection.hidden = false;
      detail.hidden = true;
      renderRail();
    });
  });

  root.querySelector(".sn-showroom__back").addEventListener("click", () => {
    detail.hidden = true;
    collection.hidden = false;
  });

  root.querySelectorAll("[data-step]").forEach((button) => {
    button.addEventListener("click", () => stepProduct(Number(button.dataset.step)));
  });

  addButton.addEventListener("click", () => {
    if (!selectedProduct || !isInStock(selectedProduct)) return;
    const media = productImage(selectedProduct, selectedColour);
    addItem(selectedProduct, {
      colour: selectedColour,
      quantity: 1,
      image: media?.src || null
    });
    openCart();
  });

  getProducts()
    .then((products) => {
      allProducts = products;
      renderRail();
    })
    .catch(() => {
      itemsRoot.innerHTML = '<p class="sn-showroom__empty">We could not load the collection. Please refresh.</p>';
    });

  return root;
}
