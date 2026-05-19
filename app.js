const state = {
  images: [],
  activeImageId: null,
  accentColor: "#ff6b2c",
  selectedCaptionId: null,
  captionLayouts: [],
  dragging: null,
  imageCache: new Map()
};

let imageCounter = 1;
let captionCounter = 100;

const templateGallery = document.getElementById("templateGallery");
const templateCount = document.getElementById("templateCount");

// Template images — add your image filenames here
const TEMPLATE_IMAGES = [
  "mochi1.png",
  "mochi2.png",
  "mochi3.png",
  "mochi4.png",
  "mochi5.png",
  "mochi6.png",
];

const selectedImageLabel = document.getElementById("selectedImageLabel");
const captionInputs = document.getElementById("captionInputs");
const addCaptionBtn = document.getElementById("addCaptionBtn");
const accentColorInput = document.getElementById("accentColor");
const downloadBtn = document.getElementById("downloadBtn");
const shareBtn = document.getElementById("shareBtn");
const shareHint = document.getElementById("shareHint");
const canvasHint = document.getElementById("canvasHint");
const canvas = document.getElementById("memeCanvas");
const captionOverlay = document.getElementById("captionOverlay");
const context = canvas.getContext("2d");

function initialize() {
  loadTemplateImages();
  renderCaptionInputs();
  renderEmptyCanvas();
  addCaptionBtn.addEventListener("click", addCaption);
  accentColorInput.addEventListener("input", handleAccentChange);
  downloadBtn.addEventListener("click", downloadCurrentMeme);
  shareBtn.addEventListener("click", shareCurrentMeme);
  window.addEventListener("mousemove", handleOverlayMouseMove);
  window.addEventListener("mouseup", endOverlayDrag);
}

function loadTemplateImages() {
  for (const filename of TEMPLATE_IMAGES) {
    const src = `images/${encodeURIComponent(filename)}`;
    const name = filename
      .replace(/\.(jpe?g|png|webp|gif|svg)$/i, "")
      .replace(/^\d+\s+/, "")
      .trim();
    state.images.push({
      id: `template-${imageCounter++}`,
      name: name || filename,
      src,
      captions: [buildCaption(1)]
    });
  }
  renderTemplateGallery();
}

function renderTemplateGallery() {
  templateGallery.innerHTML = "";
  const templates = state.images.filter((img) => img.id.startsWith("template-"));
  templateCount.textContent = `${templates.length} available`;

  for (const image of templates) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "template-card";
    button.dataset.imageId = image.id;
    button.classList.toggle("is-active", image.id === state.activeImageId);
    button.innerHTML = `
      <img src="${image.src}" alt="${image.name} preview" />
      <div>
        <strong>${image.name}</strong>
        <p class="template-copy">Click to start editing</p>
      </div>
    `;
    button.addEventListener("click", () => selectImage(image.id));
    templateGallery.appendChild(button);
  }
}

function getActiveImage() {
  return state.images.find((item) => item.id === state.activeImageId) || null;
}

function selectImage(imageId) {
  const nextImage = state.images.find((item) => item.id === imageId);
  if (!nextImage) {
    return;
  }

  state.activeImageId = nextImage.id;
  state.selectedCaptionId = nextImage.captions[0]?.id ?? null;
  selectedImageLabel.textContent = nextImage.name;
  renderTemplateGallery();
  renderCaptionInputs();
  renderCanvas();
}

function renderCaptionInputs() {
  captionInputs.innerHTML = "";
  const activeImage = getActiveImage();
  if (!activeImage) {
    return;
  }

  for (const caption of activeImage.captions) {
    const card = document.createElement("div");
    card.className = "caption-card";
    card.classList.toggle("is-active", caption.id === state.selectedCaptionId);
    card.addEventListener("click", () => setActiveCaption(caption.id));

    const header = document.createElement("div");
    header.className = "caption-card-header";
    const title = document.createElement("strong");
    title.textContent = caption.label;
    const helper = document.createElement("small");
    helper.textContent = "Edit here or drag it on the preview.";
    header.append(title, helper);

    const textField = document.createElement("label");
    textField.className = "field-group";
    const textLabel = document.createElement("span");
    textLabel.textContent = "Caption text";
    const textInput = document.createElement("input");
    textInput.type = "text";
    textInput.maxLength = 140;
    textInput.value = caption.text;
    textInput.addEventListener("click", (event) => event.stopPropagation());
    textInput.addEventListener("focus", () => setActiveCaption(caption.id, false));
    textInput.addEventListener("input", (event) => {
      caption.text = event.target.value;
      renderCanvas();
    });
    textField.append(textLabel, textInput);

    const meta = document.createElement("div");
    meta.className = "caption-meta";
    meta.append(
      buildNumberField("Size", caption.fontSize, 24, 140, (value) => {
        caption.fontSize = value;
        renderCanvas();
      })
    );

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "inline-action";
    removeButton.textContent = "Remove";
    removeButton.disabled = activeImage.captions.length === 1;
    removeButton.addEventListener("click", (event) => {
      event.stopPropagation();
      removeCaption(caption.id);
    });
    meta.appendChild(removeButton);

    card.append(header, textField, meta);
    captionInputs.appendChild(card);
  }
}

function buildNumberField(label, value, min, max, onChange) {
  const field = document.createElement("label");
  field.className = "mini-field";
  const title = document.createElement("span");
  title.textContent = label;
  const input = document.createElement("input");
  input.type = "number";
  input.min = String(min);
  input.max = String(max);
  input.value = String(Math.round(value));
  input.addEventListener("click", (event) => event.stopPropagation());
  input.addEventListener("input", (event) => {
    const nextValue = Number(event.target.value);
    if (!Number.isFinite(nextValue)) {
      return;
    }
    onChange(clamp(nextValue, min, max));
  });
  field.append(title, input);
  return field;
}

function addCaption() {
  const activeImage = getActiveImage();
  if (!activeImage) {
    return;
  }

  const nextCaption = buildCaption(activeImage.captions.length + 1);
  activeImage.captions.push(nextCaption);
  state.selectedCaptionId = nextCaption.id;
  renderCaptionInputs();
  renderCanvas();
}

function removeCaption(captionId) {
  const activeImage = getActiveImage();
  if (!activeImage || activeImage.captions.length === 1) {
    return;
  }

  activeImage.captions = activeImage.captions.filter((caption) => caption.id !== captionId);
  relabelCaptions(activeImage.captions);
  state.selectedCaptionId = activeImage.captions[0]?.id ?? null;
  renderCaptionInputs();
  renderCanvas();
}

function setActiveCaption(captionId, rerenderInputs = true) {
  state.selectedCaptionId = captionId;
  if (rerenderInputs) {
    renderCaptionInputs();
  }
  renderCanvas();
}

function handleAccentChange(event) {
  state.accentColor = event.target.value;
  document.documentElement.style.setProperty("--accent", state.accentColor);
  renderCanvas();
}

async function renderCanvas() {
  const activeImage = getActiveImage();
  if (!activeImage) {
    renderEmptyCanvas();
    return;
  }

  const image = await loadImage(activeImage.src);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  state.captionLayouts = [];

  for (const caption of activeImage.captions) {
    const layout = drawCaption(caption);
    if (layout) {
      state.captionLayouts.push(layout);
    }
  }

  renderCaptionOverlay();
}

function drawCaption(caption) {
  const content = caption.text.trim();
  if (!content) {
    return null;
  }

  const lines = wrapText(content.toUpperCase(), caption.maxWidth, caption.fontSize);
  const lineHeight = caption.fontSize * 1.04;
  const totalHeight = lineHeight * (lines.length - 1);
  let currentY = caption.y - totalHeight / 2;

  context.font = `700 ${caption.fontSize}px "Bebas Neue", "Impact", sans-serif`;
  context.textAlign = caption.align;
  context.lineJoin = "round";
  context.lineWidth = Math.max(6, caption.fontSize * 0.12);
  context.strokeStyle = "rgba(16, 10, 7, 0.92)";
  context.fillStyle = "#fff7ef";

  context.fillStyle = state.accentColor;

  const measuredWidths = lines.map((line) => context.measureText(line).width);
  const widestLine = Math.min(caption.maxWidth, Math.max(...measuredWidths));
  const left = caption.align === "center" ? caption.x - widestLine / 2 : caption.x;
  const top = caption.y - caption.fontSize * 0.9 - totalHeight / 2;
  const height = caption.fontSize + totalHeight + lineHeight * 0.35;

  for (const line of lines) {
    context.strokeText(line, caption.x, currentY, caption.maxWidth);
    context.fillText(line, caption.x, currentY, caption.maxWidth);
    currentY += lineHeight;
  }

  if (caption.id === state.selectedCaptionId) {
    // no selection frame
  }

  return {
    id: caption.id,
    left: left - 16,
    top: top - 12,
    width: widestLine + 32,
    height: height + 20
  };
}

function wrapText(text, maxWidth, fontSize) {
  context.font = `700 ${fontSize}px "Bebas Neue", "Impact", sans-serif`;
  const words = text.split(/\s+/);
  const lines = [];
  let currentLine = words.shift() || "";

  for (const word of words) {
    const testLine = `${currentLine} ${word}`;
    if (context.measureText(testLine).width <= maxWidth) {
      currentLine = testLine;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }

  lines.push(currentLine);
  return lines;
}

function renderCaptionOverlay() {
  captionOverlay.innerHTML = "";
  const activeImage = getActiveImage();
  if (!activeImage) {
    return;
  }

  for (const layout of state.captionLayouts) {
    const hitbox = document.createElement("button");
    hitbox.type = "button";
    hitbox.className = "caption-hitbox";
    hitbox.classList.toggle("is-active", layout.id === state.selectedCaptionId);
    hitbox.classList.toggle("is-dragging", state.dragging?.captionId === layout.id);
    hitbox.dataset.captionId = layout.id;
    hitbox.style.left = `${(layout.left / canvas.width) * 100}%`;
    hitbox.style.top = `${(layout.top / canvas.height) * 100}%`;
    hitbox.style.width = `${(layout.width / canvas.width) * 100}%`;
    hitbox.style.height = `${(layout.height / canvas.height) * 100}%`;
    hitbox.textContent = "";
    hitbox.addEventListener("mousedown", handleOverlayMouseDown);
    captionOverlay.appendChild(hitbox);
  }
}

function handleOverlayMouseDown(event) {
  const activeImage = getActiveImage();
  if (!activeImage) {
    return;
  }

  const captionId = event.currentTarget.dataset.captionId;
  const caption = activeImage.captions.find((item) => item.id === captionId);
  if (!caption) {
    return;
  }

  state.selectedCaptionId = captionId;
  state.dragging = {
    captionId,
    startClientX: event.clientX,
    startClientY: event.clientY,
    startX: caption.x,
    startY: caption.y
  };
  canvasHint.textContent = `Dragging ${caption.label}. Release to drop it.`;
  event.preventDefault();
  renderCaptionInputs();
  renderCaptionOverlay();
}

function handleOverlayMouseMove(event) {
  if (!state.dragging) {
    return;
  }

  const activeImage = getActiveImage();
  if (!activeImage) {
    return;
  }

  const caption = activeImage.captions.find((item) => item.id === state.dragging.captionId);
  if (!caption) {
    return;
  }

  const rect = captionOverlay.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const deltaX = (event.clientX - state.dragging.startClientX) * scaleX;
  const deltaY = (event.clientY - state.dragging.startClientY) * scaleY;
  caption.x = clamp(state.dragging.startX + deltaX, 40, canvas.width - 40);
  caption.y = clamp(state.dragging.startY + deltaY, 60, canvas.height - 40);
  renderCaptionInputs();
  renderCanvas();
}

function endOverlayDrag() {
  if (!state.dragging) {
    return;
  }

  state.dragging = null;
  canvasHint.textContent = "Tip: click a caption in the preview and drag it to move.";
  renderCaptionOverlay();
}

async function downloadCurrentMeme() {
  if (!getActiveImage()) {
    return;
  }

  await renderCanvas();
  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `${getActiveImage().name || "meme"}.png`;
  link.click();
}

async function shareCurrentMeme() {
  if (!getActiveImage()) {
    return;
  }

  await renderCanvas();

  if (!("share" in navigator) || !("canShare" in navigator)) {
    shareHint.textContent = "Web Share is not available here, so the meme was downloaded instead.";
    await downloadCurrentMeme();
    return;
  }

  const file = await canvasToFile();

  try {
    if (!navigator.canShare({ files: [file] })) {
      shareHint.textContent = "This browser cannot share image files, so the meme was downloaded instead.";
      await downloadCurrentMeme();
      return;
    }

    await navigator.share({
      title: "GenLayer meme",
      text: "Freshly generated on the GenLayer meme board.",
      files: [file]
    });
    shareHint.textContent = "Share sheet opened successfully.";
  } catch (error) {
    if (error && error.name !== "AbortError") {
      shareHint.textContent = "Share failed on this device, so the meme was downloaded instead.";
      await downloadCurrentMeme();
    }
  }
}

function canvasToFile() {
  const activeImage = getActiveImage();
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Could not create image blob."));
        return;
      }
      resolve(new File([blob], `${activeImage?.name || "meme"}.png`, { type: "image/png" }));
    }, "image/png");
  });
}

function renderEmptyCanvas() {
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#efe8da";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#74675d";
  context.textAlign = "center";
  context.font = '700 54px "Space Grotesk", sans-serif';
  context.fillText("Pick a template to start", canvas.width / 2, canvas.height / 2 - 10);
  context.font = '400 28px "Space Grotesk", sans-serif';
  context.fillText("Select one from the gallery to edit.", canvas.width / 2, canvas.height / 2 + 46);
  state.captionLayouts = [];
  captionOverlay.innerHTML = "";
  selectedImageLabel.textContent = "No image selected";
}

function buildCaption(index) {
  return {
    id: `caption-${captionCounter++}`,
    label: `Caption ${index}`,
    text: "NEW CAPTION",
    x: 540,
    y: 540,
    maxWidth: 860,
    fontSize: 64,
    align: "center"
  };
}

function loadImage(src) {
  if (state.imageCache.has(src)) {
    return Promise.resolve(state.imageCache.get(src));
  }

  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      state.imageCache.set(src, image);
      resolve(image);
    };
    image.onerror = () => reject(new Error(`Unable to load image: ${src}`));
    image.src = src;
  });
}

function relabelCaptions(captions) {
  captions.forEach((caption, index) => {
    caption.label = `Caption ${index + 1}`;
  });
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

initialize();
