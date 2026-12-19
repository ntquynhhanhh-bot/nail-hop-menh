# Nail hợp mệnh (bản web riêng)

Web gợi ý mẫu nail theo mệnh (năm sinh âm lịch), 8 tone da, dáng móng. Ai có link cũng tải ảnh mẫu lên được, không cần tài khoản. Ảnh lưu ở Supabase (miễn phí), web chạy trên GitHub Pages (miễn phí).

## Các file

- `index.html`: toàn bộ trang web.
- `config.js`: nơi điền địa chỉ và khóa Supabase.
- `supabase.sql`: lệnh tạo bảng và kho ảnh, chạy 1 lần trong Supabase.

## Cài đặt (làm 1 lần, khoảng 10 phút)

### 1. Tạo kho ảnh Supabase
1. Vào https://supabase.com, bấm **Start your project**, đăng nhập bằng GitHub.
2. Bấm **New project**, đặt tên `nail`, đặt mật khẩu database (tự giữ), Region chọn **Southeast Asia (Singapore)**, bấm **Create**.
3. Chờ khoảng 1 phút, vào **SQL Editor** ở thanh bên trái, bấm **New query**.
4. Mở file `supabase.sql`, copy toàn bộ, dán vào, bấm **Run**. Thấy chữ "Success" là xong.

### 2. Nối web với Supabase
1. Trong Supabase vào **Project Settings** > **API** (có bản ghi là **Data API**).
2. Copy **Project URL** và khóa **anon public** (có bản ghi là **publishable key**).
3. Trên GitHub, mở file `config.js`, bấm biểu tượng cây bút, dán 2 giá trị vào giữa hai dấu ngoặc kép, bấm **Commit changes**.

Không dán khóa **service_role** hay **secret** vào đây, vì ai cũng đọc được file này.

### 3. Bật web
Repo phải để **Public**. Vào **Settings** > **Pages**, mục Source chọn **Deploy from a branch**, nhánh `main`, thư mục `/ (root)`, bấm **Save**. Khoảng 1 đến 2 phút sau web chạy ở:
`https://<tên-github>.github.io/nail-hop-menh/`

## Quản lý ảnh

Ai cũng tải ảnh lên được, nên thỉnh thoảng bạn nên xem lại. Để xóa một ảnh:
1. Supabase > **Table Editor** > bảng `nails`: xóa dòng của ảnh đó (cột `path` cho biết tên file).
2. Supabase > **Storage** > `nails` > thư mục `u`: xóa file có cùng tên.

Mỗi ảnh tối đa 5 MB và chỉ nhận JPEG, PNG, WebP. Trang tự nén ảnh trước khi tải lên. Gói miễn phí của Supabase có 1 GB lưu trữ, đủ cho vài nghìn ảnh.

## Khác với bản trên Claude

- Phân loại ảnh và phân tích tay dùng AI Gemini của Google thay cho Claude. Khi Gemini lỗi hoặc hết lượt, trang tự đoán hành theo màu ảnh, phần còn lại người dùng chọn tay.
- Người xem không xóa được ảnh trên web, chỉ chủ trang xóa trong Supabase.

## Tự phân loại ảnh bằng AI Gemini (miễn phí)

1. Vào https://aistudio.google.com/apikey, đăng nhập Google, bấm **Create API key**, sao chép khóa.
2. Supabase > Edge Functions > **Secrets** > Add new secret: tên `GEMINI_API_KEY`, giá trị là khóa vừa chép. (Không dán khóa này vào config.js hay gửi cho ai.)
3. Supabase > Edge Functions > **Deploy a new function** > Via Editor, đặt tên `classify`, dán toàn bộ `supabase/functions/classify/index.ts`, bấm Deploy.
4. Trong Settings của hàm `classify`, tắt **Verify JWT** rồi lưu.
5. Mở web, chọn thử 1 ảnh: tên, kiểu, dáng, hành sẽ tự điền. Nếu lỗi, trang vẫn đoán hành theo màu.

Gói miễn phí của Gemini có giới hạn lượt mỗi ngày. Hàm cũng chặn mỗi máy khoảng 20 lượt/phút. Ảnh người dùng chọn được gửi tới Google để phân tích.
