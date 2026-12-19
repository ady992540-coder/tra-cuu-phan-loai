# Website tra cứu phân loại chức năng

Trang web tĩnh (HTML/CSS/JS thuần) giúp tra cứu nhanh **12 nhóm chức năng** và **10 từ khóa** của dự án Quản lý GitHub.

## Nguồn dữ liệu

- `data.json` được sinh tự động từ `chuc_nang.json` và danh sách 10 từ khóa trong `tu_khoa_nhanh`.
- Không chứa mật khẩu, token hay Service Account.
- Khi `chuc_nang.json` thay đổi, chạy lại script triển khai để cập nhật website:
  `python trien_khai_website_tra_cuu.py --dry-run` (xem trước) hoặc `python trien_khai_website_tra_cuu.py` (cập nhật GitHub + Render).

## Chạy thử local

```bash
python -m http.server 8080 --directory deploy_website_tra_cuu
# Mở http://127.0.0.1:8080/
```

## Tính năng

- Tìm kiếm theo tên nhóm, mã R, tên nhiệm vụ, tên file; hỗ trợ gõ có dấu hoặc không dấu.
- 10 nút từ khóa tra cứu nhanh.
- Cây phân loại thập phân nhiều cấp, bấm để mở/đóng từng nhóm.
- Nút in trang và liên kết tới Google Sheet Checklist.
- Static Site miễn phí trên Render: không ngủ, tra cứu 24/24.
