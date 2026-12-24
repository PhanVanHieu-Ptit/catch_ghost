# Lỗi ghi trace khi hai suite chạy đồng thời

Ngày 24/12/2026. Ca quota trên Lite đã tới bước đóng browser context nhưng
không ghi được trace vì lượt full suite dọn thư mục kết quả cha.

```text
Error: browserContext.close: ENOENT: no such file or directory, open
test-results/lite/.playwright-artifacts-0/traces/cde5dd961c5aa61a0d31-1c89d5e0355c6379092f-recording12.trace
```

Giữ log lần chạy bị ngắt ở `logs/lite-e2e-interrupted.txt`. Sửa harness bằng
cách đặt output full ở `test-results/full`, Lite ở `test-results/lite`; chạy
nghiệm thu lại tuần tự. Lượt bị ngắt không được tính pass.
