import { getProducts } from "../api.js";
import { addItem } from "../cart.js";
import { imageForColour, isInStock } from "../product-model.js";
import { formatPrice, html, esc } from "../utils.js";
import { openCart } from "./CartDrawer.js";

const STYLE_ID = "sn-editorial-showroom-styles";

function ensureStylesheet() {
  if (document.getElementById(STYLE_ID)) return;
  const link = document.createElement("link");
  link.id = STYLE_ID;
  link.rel = "stylesheet";
  link.href = "/assets/css/editorial-showroom.css";
  document.head.append(link);
}

export function Showroom() {
  ensureStylesheet();
  document.body.classList.add("sn-editorial-theme");

  const root = html(`
    <section class="sn-editorial" aria-label="ShaZ Nest collection">
      <header class="sn-editorial__intro">
        <p class="sn-editorial__eyebrow">THE SHA Z NEST EDIT</p>
        <h1 class="sn-editorial__headline">Considered pieces.<br><em>Everyday elegance.</em></h1>
        <p class="sn-editorial__subhead">Discover the pieces chosen to make everyday feel a little more special.</p>
      </header>

      <div class="sn-editorial__toolbar">
        <div class="sn-editorial__filters" role="group" aria-label="Filter collection">
          <button type="button" data-filter="all" aria-pressed="true">All pieces</button>
          <button type="button" data-filter="hijabs" aria-pressed="false">Hijabs</button>
          <button type="button" data-filter="accessories" aria-pressed="false">Accessories</button>
        </div>
        <p class="sn-editorial__count" aria-live="polite"></p>
      </div>

      <div class="sn-editorial__feature" aria-live="polite">
        <div class="sn-editorial__gallery">
          <div class="sn-editorial__thumbs" aria-label="Product images"></div>
          <div class="sn-editorial__hero-media">
            <span class="sn-editorial__image-placeholder" hidden>ShaZ Nest</span>
            <img class="sn-editorial__hero-image" alt="" fetchpriority="high">
            <span class="sn-editorial__image-index"></span>
          </div>
        </div>
        <div class="sn-editorial__details">
          <p class="sn-editorial__category"></p>
          <h2 class="sn-editorial__product-name">Loading collection</h2>
          <p class="sn-editorial__price"></p>
          <p class="sn-editorial__description"></p>
          <div class="sn-editorial__colour-block" hidden>
            <p class="sn-editorial__field-label">SELECT COLOUR</p>
            <div class="sn-editorial__colours"></div>
          </div>
          <p class="sn-editorial__stock"></p>
          <button class="sn-editorial__add" type="button" disabled>ADD TO BAG</button>
          <p class="sn-editorial__note">A thoughtful find, from our nest to yours.</p>
          <div class="sn-editorial__product-nav">
            <button type="button" class="sn-editorial__previous" aria-label="Previous product">← <span>PREVIOUS</span></button>
            <button type="button" class="sn-editorial__next" aria-label="Next product"><span>NEXT</span> →</button>
          </div>
        </div>
      </div>

      <div class="sn-editorial__more-head">
        <div><p class="sn-editorial__eyebrow">A CLOSER LOOK</p><h2>Explore the collection</h2></div>
        <p>Select a piece to view its details.</p>
      </div>
      <div class="sn-editorial__products" role="group" aria-label="Products in this collection"></div>
      <p class="sn-editorial__empty" hidden>New pieces are coming soon. Please check back shortly.</p>
      <p class="sn-editorial__error" hidden>We couldn't load the collection. Please refresh the page to try again.</p>
    </section>
  `);

  const $ = (selector) => root.querySelector(selector);
  const heroImage = $(".sn-editorial__hero-image");
  const placeholder = $(".sn-editorial__image-placeholder");
  const thumbs = $(".sn-editorial__thumbs");
  const productsEl = $(".sn-editorial__products");
  const coloursEl = $(".sn-editorial__colours");
  const colourBlock = $(".sn-editorial__colour-block");
  const addButton = $(".sn-editorial__add");

  let allProducts = [];
  let visibleProducts = [];
  let selectedIndex = 0;
  let selectedColour = null;
  let imageIndex = 0;
  let activeFilter = "all";

  const currentProduct = () => visibleProducts[selectedIndex] || null;
  const categoryLabel = (product) => product?.category === "hijabs" ? "HIJABS" : "ACCESSORIES";

  function currentImages(product) {
    if (!product) return [];
    const preferred = imageForColour(product, selectedColour);
    return preferred
      ? [preferred, ...product.images.filter((image) => image.src !== preferred.src)]
      : [];
  }

  function renderProducts() {
    productsEl.replaceChildren();
    visibleProducts.forEach((product, index) => {
      const image = imageForColour(product, product.availableColours[0]?.name);
      const button = html(`
        <button type="button" class="sn-editorial__product-tile" data-product-index="${index}" aria-pressed="${index === selectedIndex}">
          <span class="sn-editorial__tile-image">${image ? `<img src="${esc(image.src)}" alt="${esc(image.alt || product.name)}" loading="lazy" decoding="async">` : '<span class="sn-editorial__tile-placeholder">SN</span>'}</span>
          <span class="sn-editorial__tile-category">${esc(categoryLabel(product))}</span>
          <span class="sn-editorial__tile-name">${esc(product.name)}</span>
          <span class="sn-editorial__tile-price">${formatPrice(product.price)}</span>
        </button>
      `);
      button.addEventListener("click", () => selectProduct(index, true));
      productsEl.append(button);
    });
    $(".sn-editorial__count").textContent = `${visibleProducts.length} ${visibleProducts.length === 1 ? "PIECE" : "PIECES"}`;
  }

  function renderGallery() {
    const images = currentImages(currentProduct());
    const media = images[imageIndex] || images[0] || null;
    heroImage.hidden = !media;
    placeholder.hidden = Boolean(media);
    if (media) {
      heroImage.src = media.src;
      heroImage.alt = media.alt || currentProduct()?.name || "ShaZ Nest product";
    } else {
      heroImage.removeAttribute("src");
      heroImage.alt = "";
    }
    $(".sn-editorial__image-index").textContent = images.length > 1 ? `${imageIndex + 1} / ${images.length}` : "";
    thumbs.replaceChildren();
    images.forEach((image, index) => {
      const button = html(`<button type="button" class="sn-editorial__thumb" aria-label="View image ${index + 1}" aria-pressed="${index === imageIndex}"><img src="${esc(image.src)}" alt="" loading="lazy"></button>`);
      button.addEventListener("click", () => {
        imageIndex = index;
        renderGallery();
      });
      thumbs.append(button);
    });
  }

  function renderColours(product) {
    coloursEl.replaceChildren();
    colourBlock.hidden = !product.availableColours.length;
    product.availableColours.forEach((colour) => {
      const button = html(`<button type="button" class="sn-editorial__swatch" aria-pressed="${colour.name === selectedColour}" title="${esc(colour.name)}"><span></span><small>${esc(colour.name)}</small></button>`);
      if (colour.hex) button.querySelector("span").style.backgroundColor = colour.hex;
      else button.querySelector("span").classList.add("is-unavailable");
      button.addEventListener("click", () => {
        selectedColour = colour.name;
        imageIndex = 0;
        renderGallery();
        renderColours(product);
      });
      coloursEl.append(button);
    });
  }

  function renderFeature() {
    const product = currentProduct();
    if (!product) return;
    $(".sn-editorial__category").textContent = categoryLabel(product);
    $(".sn-editorial__product-name").textContent = product.name;
    $(".sn-editorial__price").textContent = formatPrice(product.price);
    $(".sn-editorial__description").textContent = product.description || "A considered addition to your everyday collection.";
    const inStock = isInStock(product);
    $(".sn-editorial__stock").textContent = inStock ? "AVAILABLE NOW" : "CURRENTLY SOLD OUT";
    addButton.disabled = !inStock;
    addButton.textContent = inStock ? "ADD TO BAG" : "SOLD OUT";
    $(".sn-editorial__previous").disabled = selectedIndex <= 0;
    $(".sn-editorial__next").disabled = selectedIndex >= visibleProducts.length - 1;
    renderGallery();
    renderColours(product);
    productsEl.querySelectorAll("[data-product-index]").forEach((tile, index) => {
      tile.setAttribute("aria-pressed", String(index === selectedIndex));
    });
  }

  function selectProduct(index, scrollIntoView = false) {
    if (!visibleProducts.length) return;
    selectedIndex = Math.max(0, Math.min(visibleProducts.length - 1, index));
    const product = currentProduct();
    selectedColour = product.availableColours[0]?.name || null;
    imageIndex = 0;
    renderFeature();
    if (scrollIntoView && window.matchMedia("(max-width: 760px)").matches) {
      root.querySelector(".sn-editorial__feature").scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    }
  }

  function buildCollection() {
    visibleProducts = allProducts.filter((product) => activeFilter === "all" || product.category === activeFilter);
    root.querySelectorAll("[data-filter]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.filter === activeFilter)));
    $(".sn-editorial__empty").hidden = visibleProducts.length > 0;
    $(".sn-editorial__feature").hidden = visibleProducts.length === 0;
    $(".sn-editorial__more-head").hidden = visibleProducts.length === 0;
    productsEl.hidden = visibleProducts.length === 0;
    if (!visibleProducts.length) {
      productsEl.replaceChildren();
      $(".sn-editorial__count").textContent = "0 PIECES";
      return;
    }
    selectedIndex = Math.min(selectedIndex, visibleProducts.length - 1);
    renderProducts();
    renderFeature();
  }

  root.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      selectedIndex = 0;
      buildCollection();
    });
  });

  $(".sn-editorial__previous").addEventListener("click", () => selectProduct(selectedIndex - 1));
  $(".sn-editorial__next").addEventListener("click", () => selectProduct(selectedIndex + 1));

  addButton.addEventListener("click", () => {
    const product = currentProduct();
    if (!product || !isInStock(product)) return;
    const image = currentImages(product)[imageIndex] || null;
    addItem(product, { colour: selectedColour, quantity: 1, image: image?.src || null });
    openCart();
  });

  getProducts()
    .then((products) => {
      allProducts = (products || []).filter((product) => product.active !== false);
      buildCollection();
    })
    .catch(() => {
      $(".sn-editorial__error").hidden = false;
      $(".sn-editorial__feature").hidden = true;
      $(".sn-editorial__toolbar").hidden = true;
      $(".sn-editorial__more-head").hidden = true;
    });

  return root;
}
