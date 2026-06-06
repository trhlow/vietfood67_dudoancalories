const API_BASE = "http://127.0.0.1:8000";
const MISSING_TEXT = "Chưa có dữ liệu";

const elements = {
  imageInput: document.getElementById("image-input"),
  chooseButton: document.getElementById("choose-button"),
  predictButton: document.getElementById("predict-button"),
  dropZone: document.getElementById("drop-zone"),
  selectedFile: document.getElementById("selected-file"),
  previewImage: document.getElementById("preview-image"),
  scanOverlay: document.getElementById("scan-overlay"),
  scanLabel: document.getElementById("scan-label"),
  errorAlert: document.getElementById("error-alert"),
  emptyState: document.getElementById("empty-state"),
  resultGrid: document.getElementById("result-grid"),
  topFoodName: document.getElementById("top-food-name"),
  topClassName: document.getElementById("top-class-name"),
  topConfidence: document.getElementById("top-confidence"),
  topCalories: document.getElementById("top-calories"),
  topCalorieUnit: document.getElementById("top-calorie-unit"),
  servingSize: document.getElementById("serving-size"),
  servingWeight: document.getElementById("serving-weight"),
  calories100g: document.getElementById("calories-100g"),
  caloriesRange: document.getElementById("calories-range"),
  nutritionConfidence: document.getElementById("nutrition-confidence"),
  sourceUsed: document.getElementById("source-used"),
  nutritionNote: document.getElementById("nutrition-note"),
  detectionsList: document.getElementById("detections-list"),
};

let selectedFile = null;
let previewUrl = null;

elements.chooseButton.addEventListener("click", () => elements.imageInput.click());
elements.dropZone.addEventListener("click", () => elements.imageInput.click());
elements.imageInput.addEventListener("change", (event) => {
  const [file] = event.target.files;
  if (file) {
    selectFile(file);
  }
});

elements.predictButton.addEventListener("click", predictSelectedImage);

["dragenter", "dragover"].forEach((eventName) => {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.add("dragging");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.remove("dragging");
  });
});

elements.dropZone.addEventListener("drop", (event) => {
  const [file] = event.dataTransfer.files;
  if (file) {
    selectFile(file);
  }
});

function selectFile(file) {
  if (!file.type.startsWith("image/") && !/\.(jpg|jpeg|png|jfif|webp)$/i.test(file.name)) {
    showError("File không phải ảnh hợp lệ. Hãy chọn jpg, jpeg, png, jfif hoặc webp.");
    return;
  }

  selectedFile = file;
  elements.predictButton.disabled = false;
  elements.selectedFile.textContent = `Đã chọn: ${file.name}`;
  hideError();
  setScanLabel("Ảnh đã sẵn sàng");

  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
  }
  previewUrl = URL.createObjectURL(file);
  elements.previewImage.src = previewUrl;
}

async function predictSelectedImage() {
  if (!selectedFile) {
    showError("Vui lòng chọn ảnh trước khi nhận dạng.");
    return;
  }

  setLoading(true);
  hideError();

  const formData = new FormData();
  formData.append("file", selectedFile);

  try {
    const response = await fetch(`${API_BASE}/predict`, {
      method: "POST",
      body: formData,
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload.detail || "Backend trả về lỗi khi xử lý ảnh.");
    }

    renderPrediction(payload);
  } catch (error) {
    showError(error.message || "Không gọi được backend. Hãy kiểm tra server FastAPI ở cổng 8000.");
  } finally {
    setLoading(false);
  }
}

function renderPrediction(payload) {
  if (payload.annotated_image_base64) {
    elements.previewImage.src = payload.annotated_image_base64;
  }

  const detections = Array.isArray(payload.detections) ? payload.detections : [];
  if (detections.length === 0) {
    elements.resultGrid.classList.add("hidden");
    elements.emptyState.classList.remove("hidden");
    elements.emptyState.querySelector("h3").textContent = "Không nhận dạng được món ăn nào";
    elements.emptyState.querySelector("p").textContent =
      "Không nhận dạng được món ăn nào. Vui lòng thử ảnh khác.";
    setScanLabel("Không có detection");
    return;
  }

  const topDetection = detections.find((item) => item.class_name !== "Con nguoi") || detections[0];
  const nutrition = topDetection.nutrition || {};
  const foodName = nutrition.matched
    ? valueOrMissing(nutrition.food_name_vi)
    : valueOrMissing(nutrition.food_name_vi || topDetection.class_name);

  elements.emptyState.classList.add("hidden");
  elements.resultGrid.classList.remove("hidden");
  elements.topFoodName.textContent = foodName;
  elements.topClassName.textContent = topDetection.class_name;
  elements.topConfidence.textContent = `Độ tin cậy: ${formatPercent(topDetection.confidence)}`;
  elements.topCalories.textContent = formatCaloriesValue(nutrition.calories_per_serving_selected);
  elements.topCalorieUnit.textContent = nutrition.matched ? "kcal / khẩu phần" : "chưa có calories";
  elements.servingSize.textContent = valueOrMissing(nutrition.serving_size);
  elements.servingWeight.textContent = formatWeight(nutrition.serving_weight_g);
  elements.calories100g.textContent = formatCalories(nutrition.calories_per_100g);
  elements.caloriesRange.textContent = formatRange(nutrition.calories_min_final, nutrition.calories_max_final);
  elements.nutritionConfidence.textContent = valueOrMissing(nutrition.confidence);
  elements.sourceUsed.textContent = valueOrMissing(nutrition.source_used);
  elements.nutritionNote.textContent = nutrition.matched
    ? valueOrMissing(nutrition.note)
    : nutrition.message || "AI nhận dạng được món này nhưng chưa có dữ liệu calories trong bộ dữ liệu.";

  setScanLabel(`${foodName} - ${formatPercent(topDetection.confidence)}`);
  renderDetections(detections, topDetection);
}

function renderDetections(detections, topDetection) {
  elements.detectionsList.innerHTML = "";
  detections.forEach((detection, index) => {
    const nutrition = detection.nutrition || {};
    const row = document.createElement("div");
    row.className = "detection-row";

    const detail = document.createElement("div");
    const title = document.createElement("strong");
    const meta = document.createElement("span");
    const score = document.createElement("div");

    title.textContent = `${index + 1}. ${detection.class_name}`;
    meta.textContent = nutrition.matched
      ? `Calories: ${formatCalories(nutrition.calories_per_serving_selected)} | ${valueOrMissing(nutrition.food_name_vi)}`
      : nutrition.message || "Chưa có dữ liệu calories cho món này.";
    score.className = "detection-score";
    score.textContent = formatPercent(detection.confidence);

    if (detection === topDetection) {
      score.textContent = `Top 1 - ${score.textContent}`;
    }

    detail.append(title, meta);
    row.append(detail, score);
    elements.detectionsList.appendChild(row);
  });
}

function setLoading(isLoading) {
  elements.predictButton.disabled = isLoading || !selectedFile;
  elements.chooseButton.disabled = isLoading;
  elements.dropZone.disabled = isLoading;
  elements.predictButton.innerHTML = isLoading
    ? `<span class="loader"></span> Đang xử lý...`
    : `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3v3m0 12v3m9-9h-3M6 12H3m15.36-6.36-2.12 2.12M7.76 16.24l-2.12 2.12m12.72 0-2.12-2.12M7.76 7.76 5.64 5.64"/><circle cx="12" cy="12" r="4"/></svg>Nhận dạng ngay`;
  if (isLoading) {
    setScanLabel("AI đang phân tích ảnh...");
  }
}

function showError(message) {
  elements.errorAlert.textContent = message;
  elements.errorAlert.classList.remove("hidden");
}

function hideError() {
  elements.errorAlert.classList.add("hidden");
  elements.errorAlert.textContent = "";
}

function setScanLabel(text) {
  elements.scanOverlay.classList.remove("hidden");
  elements.scanLabel.textContent = text;
}

function valueOrMissing(value) {
  if (value === null || value === undefined) {
    return MISSING_TEXT;
  }
  const text = String(value).trim();
  if (!text || ["missing", "nan", "null", "none"].includes(text.toLowerCase())) {
    return MISSING_TEXT;
  }
  return text;
}

function formatPercent(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return "0%";
  }
  return `${(number * 100).toFixed(2)}%`;
}

function formatCalories(value) {
  const clean = formatCaloriesValue(value);
  if (clean === MISSING_TEXT) {
    return clean;
  }
  return `${clean} kcal`;
}

function formatCaloriesValue(value) {
  const clean = valueOrMissing(value);
  if (clean === MISSING_TEXT) {
    return clean;
  }
  return clean;
}

function formatWeight(value) {
  const clean = valueOrMissing(value);
  if (clean === MISSING_TEXT) {
    return clean;
  }
  return `${clean} g`;
}

function formatRange(min, max) {
  const cleanMin = valueOrMissing(min);
  const cleanMax = valueOrMissing(max);
  if (cleanMin === MISSING_TEXT && cleanMax === MISSING_TEXT) {
    return MISSING_TEXT;
  }
  if (cleanMin === MISSING_TEXT) {
    return `Đến ${cleanMax} kcal`;
  }
  if (cleanMax === MISSING_TEXT) {
    return `Từ ${cleanMin} kcal`;
  }
  return `${cleanMin} - ${cleanMax} kcal`;
}
