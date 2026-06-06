# VietFood AI Web Demo

Web demo nhận dạng món ăn Việt Nam bằng YOLO. Người dùng upload ảnh món ăn, backend nhận dạng class bằng model `best.pt`, sau đó tra dữ liệu calories trong CSV và hiển thị kết quả trên giao diện.

## Cấu trúc chính

```text
vietfood_web_demo/
├── backend/
│   ├── app.py
│   ├── requirements.txt
│   ├── run_backend.bat
│   ├── models/best.pt
│   ├── data/data.yaml
│   ├── data/dataset_calories_v0_34.csv
│   ├── data/class_calorie_mapping.json
│   └── utils/
├── frontend/
│   ├── index.html
│   ├── script.js
│   ├── style.css
│   └── assets/
└── test_images/
```

## Cài thư viện backend

```bat
cd D:\CoSoTriTueNhanTao\vietfood_web_demo\backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

Nếu thư mục `.venv` đã tồn tại thì không cần chạy lại `python -m venv .venv`. Chỉ cần activate rồi cài hoặc chạy backend.

## Chạy backend

```bat
cd D:\CoSoTriTueNhanTao\vietfood_web_demo\backend
uvicorn app:app --reload --host 127.0.0.1 --port 8000
```

Hoặc chạy nhanh bằng:

```bat
.\run_backend.bat
```

Trong PowerShell, file `.bat` ở thư mục hiện tại phải chạy bằng `.\run_backend.bat`, không phải `run_backend.bat`.

Nếu báo cổng `8000` đang được dùng, backend có thể đã chạy sẵn. Mở `http://127.0.0.1:8000/health` để kiểm tra. Nếu muốn tắt tiến trình cũ, dùng PID được in ra bởi script:

```bat
taskkill /PID <PID> /F
```

Kiểm tra backend:

- API docs: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/health
- Danh sách class: http://127.0.0.1:8000/classes

## Mở frontend

Mở file:

```text
D:\CoSoTriTueNhanTao\vietfood_web_demo\frontend\index.html
```

Frontend sẽ gọi API:

```text
http://127.0.0.1:8000/predict
```

## Cách test

Dùng các ảnh có sẵn:

```text
D:\CoSoTriTueNhanTao\vietfood_web_demo\test_images\test_pho.jfif
D:\CoSoTriTueNhanTao\vietfood_web_demo\test_images\test_bunbo.jfif
D:\CoSoTriTueNhanTao\vietfood_web_demo\test_images\test_banhmi.jfif
```

Kết quả mong đợi:

- Nếu model nhận dạng `Pho`, frontend hiển thị calories Phở bò.
- Nếu model nhận dạng `Bun bo Hue`, frontend hiển thị calories Bún bò Huế.
- Nếu model nhận dạng `Banh mi`, frontend hiển thị calories Bánh mì thịt.
- Nếu class YOLO chưa có mapping calories, frontend vẫn hiển thị class và độ tin cậy, kèm thông báo chưa có dữ liệu calories.
- Nếu không có detection, frontend hiển thị thông báo thử ảnh khác.

## Lưu ý

Calories chỉ là ước lượng theo khẩu phần chuẩn trong dataset, không phải kết quả đo chính xác từ ảnh. Demo không train lại model, không dùng database, không có đăng nhập và chỉ phục vụ chạy local.
