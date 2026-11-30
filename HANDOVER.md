# Bàn giao bố cục Use Case AquaSense — bản chỉnh theo yêu cầu extend

Đã sửa **cùng Diagram “Use Case tổng quát - AquaSense”** trong [shimrp.vpp](<D:/Khóa Luận/shimrp.vpp>). Không tạo thêm Diagram.

Bản hiện tại có **6 Actor, 62 Use Case trên canvas, 47 quan hệ Extend và 38 Association**. Số lượng Use Case tăng do tách các thao tác gộp thành nhánh con; không thêm nghiệp vụ hệ thống. Phần tử chính màu xanh rất nhạt, các thao tác con nền trắng, bố trí 4 cột × 3 hàng. Association từ Actor giảm từ 86 xuống 38; các nhánh Extend nằm trong nhóm riêng, không dùng đường dài để nối từng Actor tới mọi thao tác con.

- Quản lý trang trại: Thêm, Cập nhật, Xóa, Phân công/thu hồi Manager; chỉ Admin nối với nhóm quản lý này. Manager và Admin có use case Xem trang trại riêng.
- Các nhóm khác cũng tách thao tác con: Quản lý vuông tôm, thiết bị, nhân viên, vụ nuôi; Theo dõi thiết bị, thu hoạch, cảnh báo, thông báo, tài khoản và dự báo.
- Mũi tên nét đứt hướng từ thao tác mở rộng về chức năng chính. Mỗi nhánh có điều kiện khi người dùng chọn thao tác tương ứng trong phần Documentation/Condition. Việc phân nhóm không mở rộng quyền Actor.
- 6 Actor giữ nguyên. Không dùng Generalization giữa vai trò. Vẫn giữ chú thích API chưa E2E đầy đủ và AI/heuristic.

Các quan hệ là Extend UML thật. Nhãn ASCII <<extend>> dùng TextBox chỉnh sửa được đặt cạnh quan hệ để khắc phục hiển thị caption của VP 10.0 khi nhập XML; không thay thế quan hệ bằng đường vẽ hoặc ảnh. Cách mã hóa From/To của API VP được đối chiếu với [ví dụ chính thức](https://knowhow.visual-paradigm.com/openapi/use-case-diagram/): API lưu base→extension, còn đầu mũi tên hiển thị tại base.

Ảnh mới: [AquaSense_UseCase_TongQuat.png](artifacts/aquasense-usecase/AquaSense_UseCase_TongQuat.png). [Screenshot](artifacts/aquasense-usecase/AquaSense_VisualParadigm_Screenshot.png). [Backup trước thay bố cục](artifacts/aquasense-usecase/shimrp-before-layout.vpp), bao gồm thay đổi của người dùng đã được lưu trước khi thay. [XML kiểm chứng](artifacts/aquasense-usecase/verified-layout-project.xml).

Chỉ xóa các view của sơ đồ tổng quát cũ bằng Delete View Only rồi dựng lại trong cùng Diagram; mô hình cũ không bị xóa khỏi project, các Diagram khác không đổi. Vì giữ lại model cũ chưa dùng trên canvas, số model toàn project có thể lớn hơn 62. Không sửa source frontend/backend.

## Ma trận của bố cục hiện tại

Trạng thái triển khai/kiểm thử kế thừa từ bản audit phía dưới: đã có code không đồng nghĩa E2E production. Các nhánh tác vụ mới chỉ tách từ mục gộp đã đối chiếu.

| Use Case | Actor được phép trong phạm vi | Bằng chứng |
|---|---|---|
| Quản lý nhân viên | Manager, Admin | [src/modules/users/users.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.controller.ts>); [src/modules/users/users.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.service.ts>) |
| Thêm nhân viên | Manager, Admin | [src/modules/users/users.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.controller.ts>); [src/modules/users/users.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.service.ts>) |
| Cập nhật nhân viên | Manager, Admin | [src/modules/users/users.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.controller.ts>); [src/modules/users/users.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.service.ts>) |
| Xóa nhân viên | Manager, Admin | [src/modules/users/users.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.controller.ts>); [src/modules/users/users.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.service.ts>) |
| Khóa / mở khóa tài khoản | Manager, Admin | [src/modules/users/users.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.controller.ts>); [src/modules/users/users.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.service.ts>) |
| Thay đổi vai trò trong phạm vi cho phép | Manager, Admin | [src/modules/users/users.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.controller.ts>); [src/modules/users/users.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.service.ts>) |
| Quản lý trang trại | Admin | [src/modules/farms/farms.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/farms/farms.controller.ts>) |
| Thêm trang trại | Admin | [src/modules/farms/farms.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/farms/farms.controller.ts>) |
| Cập nhật trang trại | Admin | [src/modules/farms/farms.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/farms/farms.controller.ts>) |
| Xóa trang trại | Admin | [src/modules/farms/farms.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/farms/farms.controller.ts>) |
| Phân công / thu hồi Manager | Admin | [src/modules/farms/farms.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/farms/farms.controller.ts>) |
| Giám sát chất lượng nước | Farmer, Manager, Admin | [src/modules/telemetry/telemetry.gateway.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/telemetry/telemetry.gateway.ts>); [web/src/hooks/useTelemetryRealtime.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/hooks/useTelemetryRealtime.ts>) |
| Xem dashboard & vuông tôm | Farmer, Manager, Admin | [src/modules/telemetry/telemetry.gateway.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/telemetry/telemetry.gateway.ts>); [web/src/hooks/useTelemetryRealtime.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/hooks/useTelemetryRealtime.ts>) |
| Xem chỉ số thời gian thực | Farmer, Manager, Admin | [src/modules/telemetry/telemetry.gateway.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/telemetry/telemetry.gateway.ts>); [web/src/hooks/useTelemetryRealtime.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/hooks/useTelemetryRealtime.ts>) |
| Xem lịch sử & biểu đồ | Farmer, Manager, Admin | [src/modules/telemetry/telemetry.gateway.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/telemetry/telemetry.gateway.ts>); [web/src/hooks/useTelemetryRealtime.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/hooks/useTelemetryRealtime.ts>) |
| Quản lý nhật ký NH3 / NO2 | Farmer, Manager, Admin | [src/modules/telemetry/telemetry.gateway.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/telemetry/telemetry.gateway.ts>); [web/src/hooks/useTelemetryRealtime.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/hooks/useTelemetryRealtime.ts>) |
| Truy cập & quản lý tài khoản cá nhân | Farmer, Manager, Admin | [src/modules/auth/auth.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/auth/auth.controller.ts>); [web/src/pages/Login/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Login/index.tsx>) |
| Đăng nhập bằng mật khẩu | Farmer, Manager, Admin | [src/modules/auth/auth.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/auth/auth.controller.ts>); [web/src/pages/Login/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Login/index.tsx>) |
| Đăng nhập bằng OTP | Farmer, Manager, Admin | [src/modules/auth/auth.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/auth/auth.controller.ts>); [web/src/pages/Login/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Login/index.tsx>) |
| Khôi phục mật khẩu | Farmer, Manager, Admin | [src/modules/auth/auth.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/auth/auth.controller.ts>); [web/src/pages/Login/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Login/index.tsx>) |
| Cập nhật hồ sơ / đổi mật khẩu | Farmer, Manager, Admin | [src/modules/auth/auth.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/auth/auth.controller.ts>); [web/src/pages/Login/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Login/index.tsx>) |
| Đăng xuất / đăng xuất tất cả | Farmer, Manager, Admin | [src/modules/auth/auth.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/auth/auth.controller.ts>); [web/src/pages/Login/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Login/index.tsx>) |
| Quản lý vuông tôm | Manager, Admin | [src/modules/ponds/ponds.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/ponds/ponds.controller.ts>) |
| Thêm vuông tôm | Manager, Admin | [src/modules/ponds/ponds.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/ponds/ponds.controller.ts>) |
| Cập nhật thông tin / trạng thái | Manager, Admin | [src/modules/ponds/ponds.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/ponds/ponds.controller.ts>) |
| Xóa vuông tôm | Manager, Admin | [src/modules/ponds/ponds.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/ponds/ponds.controller.ts>) |
| Gán / bỏ gán nhân viên | Manager, Admin | [src/modules/ponds/ponds.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/ponds/ponds.controller.ts>) |
| Cấu hình ngưỡng cảnh báo | Manager, Admin | [src/modules/ponds/ponds.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/ponds/ponds.controller.ts>) |
| Quản lý thiết bị | Manager, Admin | [src/modules/devices/devices.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.controller.ts>) |
| Đăng ký thiết bị | Manager, Admin | [src/modules/devices/devices.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.controller.ts>) |
| Cập nhật thông tin thiết bị | Manager, Admin | [src/modules/devices/devices.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.controller.ts>) |
| Xóa thiết bị | Manager, Admin | [src/modules/devices/devices.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.controller.ts>) |
| Gán / tháo thiết bị khỏi ao | Manager, Admin | [src/modules/devices/devices.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.controller.ts>) |
| Cập nhật trạng thái hoạt động | Manager, Admin | [src/modules/devices/devices.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.controller.ts>) |
| Theo dõi thiết bị | Farmer, Manager, Admin | [src/modules/devices/devices.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.service.ts>) |
| Xem danh sách / chi tiết | Farmer, Manager, Admin | [src/modules/devices/devices.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.service.ts>) |
| Xem trạng thái kết nối | Farmer, Manager, Admin | [src/modules/devices/devices.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.service.ts>) |
| Báo hỏng thiết bị | Farmer, Manager, Admin | [src/modules/devices/devices.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.service.ts>) |
| Tra cứu dự báo chất lượng nước | Farmer, Manager, Admin | [src/modules/predictions/predictions.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/predictions/predictions.service.ts>); [web/src/services/aiApi.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/services/aiApi.ts>) |
| Xem dự báo DO / pH 2 giờ | Farmer, Manager, Admin | [src/modules/predictions/predictions.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/predictions/predictions.service.ts>); [web/src/services/aiApi.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/services/aiApi.ts>) |
| Xem lịch sử & nguồn dự báo | Farmer, Manager, Admin | [src/modules/predictions/predictions.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/predictions/predictions.service.ts>); [web/src/services/aiApi.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/services/aiApi.ts>) |
| Quản lý vụ nuôi [*] | Manager, Admin | [src/modules/crops/crops.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.service.ts>); [src/modules/crops/crops.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.controller.ts>) |
| Tạo vụ nuôi | Manager, Admin | [src/modules/crops/crops.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.service.ts>); [src/modules/crops/crops.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.controller.ts>) |
| Cập nhật vụ nuôi | Manager, Admin | [src/modules/crops/crops.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.service.ts>); [src/modules/crops/crops.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.controller.ts>) |
| Chuyển trạng thái vụ nuôi | Manager, Admin | [src/modules/crops/crops.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.service.ts>); [src/modules/crops/crops.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.controller.ts>) |
| Xóa vụ nuôi | Manager, Admin | [src/modules/crops/crops.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.service.ts>); [src/modules/crops/crops.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.controller.ts>) |
| Theo dõi vụ nuôi & thu hoạch [*] | Farmer, Manager, Admin | [src/modules/crops/crops.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.controller.ts>); [src/services/cropApi.ts](<D:/Khóa Luận/Project/shrimp-mobile-app/src/services/cropApi.ts>) |
| Xem vụ nuôi & mật độ | Farmer, Manager, Admin | [src/modules/crops/crops.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.controller.ts>); [src/services/cropApi.ts](<D:/Khóa Luận/Project/shrimp-mobile-app/src/services/cropApi.ts>) |
| Ghi nhận thu hoạch | Farmer, Manager, Admin | [src/modules/crops/crops.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.controller.ts>); [src/services/cropApi.ts](<D:/Khóa Luận/Project/shrimp-mobile-app/src/services/cropApi.ts>) |
| Xem nhật ký thu hoạch | Farmer, Manager, Admin | [src/modules/crops/crops.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.controller.ts>); [src/services/cropApi.ts](<D:/Khóa Luận/Project/shrimp-mobile-app/src/services/cropApi.ts>) |
| Xem tổng hợp thu hoạch | Farmer, Manager, Admin | [src/modules/crops/crops.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.controller.ts>); [src/services/cropApi.ts](<D:/Khóa Luận/Project/shrimp-mobile-app/src/services/cropApi.ts>) |
| Theo dõi & xử lý cảnh báo | Farmer, Manager, Admin | [src/modules/alerts/alerts.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/alerts/alerts.service.ts>); [web/src/pages/Alerts_History/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Alerts_History/index.tsx>) |
| Xem / lọc lịch sử cảnh báo | Farmer, Manager, Admin | [src/modules/alerts/alerts.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/alerts/alerts.service.ts>); [web/src/pages/Alerts_History/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Alerts_History/index.tsx>) |
| Xác nhận xử lý cảnh báo | Farmer, Manager, Admin | [src/modules/alerts/alerts.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/alerts/alerts.service.ts>); [web/src/pages/Alerts_History/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Alerts_History/index.tsx>) |
| Xuất Excel báo cáo cảnh báo | Farmer, Manager, Admin | [src/modules/alerts/alerts.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/alerts/alerts.service.ts>); [web/src/pages/Alerts_History/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Alerts_History/index.tsx>) |
| Quản lý nhận thông báo [*] | Farmer, Manager, Admin | [src/modules/notifications/notifications.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/notifications/notifications.controller.ts>); [src/services/notificationApi.ts](<D:/Khóa Luận/Project/shrimp-mobile-app/src/services/notificationApi.ts>) |
| Cấu hình kênh nhận | Farmer, Manager, Admin | [src/modules/notifications/notifications.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/notifications/notifications.controller.ts>); [src/services/notificationApi.ts](<D:/Khóa Luận/Project/shrimp-mobile-app/src/services/notificationApi.ts>) |
| Xem lịch sử thông báo | Farmer, Manager, Admin | [src/modules/notifications/notifications.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/notifications/notifications.controller.ts>); [src/services/notificationApi.ts](<D:/Khóa Luận/Project/shrimp-mobile-app/src/services/notificationApi.ts>) |
| Nhận cảnh báo môi trường | Farmer, Manager, Admin | [src/modules/notifications/notifications.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/notifications/notifications.controller.ts>); [src/services/notificationApi.ts](<D:/Khóa Luận/Project/shrimp-mobile-app/src/services/notificationApi.ts>) |
| Xem trang trại & vuông tôm | Manager, Admin | [src/modules/farms/farms.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/farms/farms.controller.ts>); [web/src/services/farmApi.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/services/farmApi.ts>) |
| Thu thập dữ liệu cảm biến | ESP32 Node | [src/modules/telemetry/telemetry-mqtt.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/telemetry/telemetry-mqtt.service.ts>); [src/modules/telemetry/entities/telemetry-data.entity.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/telemetry/entities/telemetry-data.entity.ts>) |
| Yêu cầu dự báo (phân biệt AI / heuristic) | Manager, Admin | [src/modules/predictions/predictions.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/predictions/predictions.controller.ts>); [web/src/pages/AI_Analysis/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/AI_Analysis/index.tsx>) |

## Lịch sử audit chức năng trước khi thay bố cục

Các số 35 Use Case/86 Association và cách trình bày không dùng Extend dưới đây là bản ban đầu, được thay bằng bố cục hiện tại ở trên. Bằng chứng chức năng và giới hạn kiểm thử vẫn được giữ để tra cứu.

# Bàn giao Use Case AquaSense — 29/11/2026

Project đang mở: [shimrp.vpp](<D:/Khóa Luận/shimrp.vpp>). Diagram: **Use Case tổng quát - AquaSense**.

## Kết quả

Đã tạo đúng một Diagram tổng quát mới bằng Import XML chính thức của Visual Paradigm for UML 10.0. Sơ đồ gồm 6 Actor, 35 Use Case và 86 Association. Các phần tử là UML model/view thật, có thể chọn riêng và mở Open Specification/Open Use Case Details. Không dùng ảnh nền, PlantUML hoặc Mermaid. Không có Include, Extend hay Generalization vì ở mức tổng quát này Association đã diễn đạt đủ sự tham gia; không dùng quan hệ kế thừa để suy ra cấp bậc tổ chức.

Bảo toàn Diagram rỗng Use Case Diagram1 đã có, 6 Interaction/Sequence Diagram và 11 Activity Diagram. trước 18 Diagram (1 Use Case + 6 Interaction + 11 Activity), sau 19 Diagram (2 Use Case + 6 Interaction + 11 Activity). Chỉ thêm 1 Diagram.

## Tệp bàn giao

- [PNG sơ đồ](artifacts/aquasense-usecase/AquaSense_UseCase_TongQuat.png).
- [Bản sao lưu gồm thay đổi chưa lưu trước khi vẽ](artifacts/aquasense-usecase/shimrp-before-edit.vpp). Đã Ctrl+S project đang mở trước khi sao lưu; dấu * đã biến mất.
- [Bản trên đĩa trước thao tác lưu ban đầu](artifacts/aquasense-usecase/shimrp-before-disk.vpp), giữ thêm để bảo toàn trạng thái lịch sử.
- [Screenshot ứng dụng sau hoàn thành](artifacts/aquasense-usecase/AquaSense_VisualParadigm_Screenshot.png).
- [XML kiểm chứng xuất từ VPP đã lưu](artifacts/aquasense-usecase/verified-project.xml). Đây là bản kiểm chứng, không phải tệp ảnh giả lập Diagram.

## Thêm, sửa, loại bỏ so với hình tham khảo

Thêm/diễn đạt rõ: dashboard; đăng nhập mật khẩu; đăng xuất tất cả thiết bị; xem/ghi nhật ký thủ công; lịch sử và xuất báo cáo cảnh báo; cấu hình ngưỡng; xem thiết bị; dự báo có nguồn/nhãn dự phòng; lịch sử/kích hoạt dự báo; xem trang trại; gán/thu hồi nhân sự; ghi nhận thu hoạch tách khỏi quản lý vụ nuôi để phản ánh đúng quyền; cài đặt/lịch sử nhận thông báo và nhận cảnh báo có chú thích kiểm chứng.

Sửa: bỏ các use case nhóm chung chung nối Extend hàng loạt; đặt các nhãn nhóm bằng Package. Đổi Firmware thành cập nhật **thông tin** thiết bị, không khẳng định OTA. Dự báo chỉ DO/pH 2 giờ, có nhãn heuristic. Không suy ra Manager/Admin kế thừa Farmer.

Loại: dự báo bệnh WSSV/AHPND; dự báo 12–24 giờ; dự báo khẩu phần ăn và khuyến nghị AI chưa có luồng nghiệp vụ vận hành được xác nhận; phát hiện bất thường AI (web service hiện trả mảng rỗng); OTA; tên thuật toán trong Use Case; MQTT TLS/ACK/JWT/WebSocket/Cron trong tên nghiệp vụ.

**Đính chính review trước:** tài liệu FE_BE_API_MAPPING.md và FE_BE_INTEGRATION_REPORT.md là snapshot cũ ngày 03/11. Source backend hiện có Farms, Crops, report-fault và Notifications; không được tiếp tục khẳng định các module này không tồn tại. Vụ nuôi/thu hoạch có entity, API và service thật, không suy ra từ trạng thái HARVESTED.

## Giới hạn triển khai và kiểm chứng

- V = có bằng chứng runtime lịch sử được ghi nhận trong CURRENT_STATE/acceptance report; không tái chạy live trong nhiệm vụ vẽ sơ đồ này. AQS-203 xác nhận read-only HTTP scope cho Alerts/Devices. AQS-104 ghi nhận browser/API cảnh báo trên fixture. Không đồng nhất chúng với kiểm thử mọi đường ghi.
- I = có triển khai source/API, chưa chứng minh E2E toàn luồng ở lần bàn giao này. Trạng thái này không có nghĩa là đã xác nhận hoạt động production.
- P = triển khai một phần hoặc phụ thuộc điều kiện. Production AI đang chờ phê duyệt, Core có heuristic fallback; các provider FCM/eSMS/SMTP có code gọi và ghi nhận kết quả nhưng không có phép thử gửi thực tế trong task này.
- UI-only: web PreferencesTab lưu localStorage; không dùng nó làm bằng chứng cấu hình đa kênh. Use Case cấu hình [*] dựa trên Notifications API và mobile notificationApi.
- Chưa triển khai/tích hợp được xác minh: OTA, bệnh WSSV/AHPND, khuyến nghị AI và phát hiện bất thường trên web; không đưa vào sơ đồ. Không thấy source firmware trong repo infrastructure đã rà, nên không khẳng định kiểm chứng phần cứng ESP32 hiện trường. Luồng ESP32 dựa trên backend MQTT ingestion đã có.

[*] trên sơ đồ chỉ chức năng có API nhưng chưa xác minh E2E đầy đủ. Các chức năng I khác cũng cần nghiệm thu runtime tương ứng; không có tuyên bố “100% end-to-end”. Không chạy migration, seed, gọi API thay đổi dữ liệu, gửi thông báo thật hay sửa source frontend/backend. Không commit/push/merge.

## Ma trận Actor ↔ Use Case ↔ bằng chứng

Mọi Association quản trị bị ràng buộc quyền đối tượng của backend. Admin xem toàn hệ thống; Manager trong trại/phạm vi được giao; Farmer theo phân công ao. Với Crops còn có predicate pond.user_id trong danh sách Manager, nên không suy ra mọi query có cùng cách lọc như Devices/Alerts. User management của Manager kiểm tra assertManagerCanManageUser; chỉ được tạo Farmer theo hợp đồng service, không cấp quyền tạo Admin. Admin vượt qua role guard không thay thế kiểm tra service.

| ID | Use Case | Actor | Trạng thái | Bằng chứng source |
|---|---|---|---|---|
| UC01 | Đăng nhập bằng mật khẩu | Farmer, Manager, Admin | I | [src/modules/auth/auth.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/auth/auth.controller.ts>); [web/src/pages/Login/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Login/index.tsx>) |
| UC02 | Đăng nhập bằng OTP | Farmer, Manager, Admin | I | [src/modules/auth/auth.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/auth/auth.service.ts>); [web/src/services/authApi.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/services/authApi.ts>) |
| UC03 | Khôi phục mật khẩu | Farmer, Manager, Admin | I | [src/modules/auth/auth.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/auth/auth.service.ts>); [web/src/pages/ForgotPassword/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/ForgotPassword/index.tsx>) |
| UC04 | Quản lý hồ sơ & đổi mật khẩu | Farmer, Manager, Admin | I | [src/modules/users/users.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.controller.ts>); [web/src/features/Profile/SecurityTab.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/features/Profile/SecurityTab.tsx>) |
| UC05 | Đăng xuất / đăng xuất tất cả thiết bị | Farmer, Manager, Admin | I | [src/modules/auth/auth.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/auth/auth.controller.ts>); [web/src/services/authApi.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/services/authApi.ts>) |
| UC06 | Xem dashboard tổng quan | Farmer, Manager, Admin | I | [web/src/pages/Dashboard/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Dashboard/index.tsx>) |
| UC07 | Giám sát chất lượng nước thời gian thực | Farmer, Manager, Admin | I | [src/modules/telemetry/telemetry.gateway.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/telemetry/telemetry.gateway.ts>); [web/src/hooks/useTelemetryRealtime.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/hooks/useTelemetryRealtime.ts>) |
| UC08 | Xem lịch sử & biểu đồ thông số môi trường | Farmer, Manager, Admin | I | [src/modules/telemetry/telemetry.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/telemetry/telemetry.controller.ts>); [web/src/services/deviceApi.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/services/deviceApi.ts>) |
| UC09 | Ghi nhận & quản lý nhật ký đo thủ công NH3 / NO2 | Farmer, Manager, Admin | I | [src/modules/ponds/ponds.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/ponds/ponds.controller.ts>); [web/src/features/Ponds/components/ManualTestLogModal.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/features/Ponds/components/ManualTestLogModal.tsx>) |
| UC10 | Thu thập dữ liệu cảm biến | ESP32 Node | I | [src/modules/telemetry/telemetry-mqtt.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/telemetry/telemetry-mqtt.service.ts>); [src/modules/telemetry/entities/telemetry-data.entity.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/telemetry/entities/telemetry-data.entity.ts>) |
| UC11 | Xem / lọc lịch sử cảnh báo | Farmer, Manager, Admin | V (đường đọc); I cho phần còn lại | [src/modules/alerts/alerts.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/alerts/alerts.service.ts>); [web/src/pages/Alerts_History/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Alerts_History/index.tsx>) |
| UC12 | Xác nhận xử lý cảnh báo | Farmer, Manager, Admin | I | [src/modules/alerts/alerts.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/alerts/alerts.controller.ts>); [web/src/services/alertsApi.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/services/alertsApi.ts>) |
| UC13 | Xuất Excel báo cáo cảnh báo | Farmer, Manager, Admin | I | [web/src/utils/exportAlertsExcel.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/utils/exportAlertsExcel.ts>); [web/src/features/Alerts_History/components/AlertList.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/features/Alerts_History/components/AlertList.tsx>) |
| UC14 | Xem dự báo DO / pH 2 giờ & lịch sử (có nhãn dự phòng) | Farmer, Manager, Admin | P | [src/modules/predictions/predictions.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/predictions/predictions.service.ts>); [web/src/services/aiApi.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/services/aiApi.ts>) |
| UC15 | Yêu cầu dự báo chất lượng nước | Manager, Admin | P | [src/modules/predictions/predictions.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/predictions/predictions.controller.ts>); [web/src/pages/AI_Analysis/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/AI_Analysis/index.tsx>) |
| UC16 | Xem danh sách / chi tiết vuông tôm | Farmer, Manager, Admin | I | [src/modules/ponds/ponds.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/ponds/ponds.service.ts>); [web/src/pages/Monitoring/index.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/pages/Monitoring/index.tsx>) |
| UC17 | Thêm / sửa / xóa vuông tôm & cập nhật trạng thái | Manager, Admin | I | [src/modules/ponds/ponds.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/ponds/ponds.controller.ts>) |
| UC18 | Gán / bỏ gán nhân viên phụ trách vuông tôm | Manager, Admin | I | [src/modules/ponds/ponds.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/ponds/ponds.service.ts>); [web/src/features/Ponds/components/AssignFarmerToPondModal.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/features/Ponds/components/AssignFarmerToPondModal.tsx>) |
| UC19 | Cấu hình ngưỡng cảnh báo | Manager, Admin | I | [src/modules/ponds/ponds.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/ponds/ponds.controller.ts>); [web/src/features/Ponds/components/ThresholdConfigModal.tsx](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/features/Ponds/components/ThresholdConfigModal.tsx>) |
| UC20 | Xem thiết bị & trạng thái kết nối | Farmer, Manager, Admin | V (đường đọc); I cho phần còn lại | [src/modules/devices/devices.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.service.ts>) |
| UC21 | Đăng ký / sửa / xóa thiết bị | Manager, Admin | I | [src/modules/devices/devices.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.controller.ts>) |
| UC22 | Gán / tháo thiết bị khỏi vuông tôm & cập nhật trạng thái | Manager, Admin | I | [src/modules/devices/devices.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.controller.ts>) |
| UC23 | Báo hỏng thiết bị | Farmer, Manager, Admin | I | [src/modules/devices/devices.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/devices/devices.controller.ts>); [web/src/services/deviceApi.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/services/deviceApi.ts>) |
| UC24 | Xem / thêm / sửa / xóa nhân viên & khóa / mở khóa tài khoản | Manager, Admin | I | [src/modules/users/users.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.controller.ts>); [src/modules/users/users.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.service.ts>) |
| UC25 | Thay đổi vai trò nhân viên (theo phạm vi cho phép) | Manager, Admin | I | [src/modules/users/users.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/users/users.service.ts>) |
| UC26 | Xem trang trại & các vuông tôm | Manager, Admin | I | [src/modules/farms/farms.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/farms/farms.controller.ts>); [web/src/services/farmApi.ts](<D:/Khóa Luận/Project/Smart Shrimp Farm/web/src/services/farmApi.ts>) |
| UC27 | Thêm / sửa / xóa trang trại | Admin | I | [src/modules/farms/farms.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/farms/farms.controller.ts>) |
| UC28 | Phân công / thu hồi Manager | Admin | I | [src/modules/farms/farms.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/farms/farms.controller.ts>) |
| UC29 | Xem vụ nuôi, mật độ & tổng hợp thu hoạch [*] | Farmer, Manager, Admin | I | [src/modules/crops/crops.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.controller.ts>); [src/services/cropApi.ts](<D:/Khóa Luận/Project/shrimp-mobile-app/src/services/cropApi.ts>) |
| UC30 | Quản lý vụ nuôi [*] | Manager, Admin | I | [src/modules/crops/crops.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.service.ts>); [src/modules/crops/crops.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.controller.ts>) |
| UC31 | Ghi nhận thu hoạch [*] | Farmer, Manager, Admin | I | [src/modules/crops/crops.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.service.ts>); [src/modules/crops/crops.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/crops/crops.controller.ts>) |
| UC32 | Cấu hình nhận cảnh báo & xem lịch sử thông báo [*] | Farmer, Manager, Admin | I | [src/modules/notifications/notifications.controller.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/notifications/notifications.controller.ts>); [src/services/notificationApi.ts](<D:/Khóa Luận/Project/shrimp-mobile-app/src/services/notificationApi.ts>) |
| UC33 | Nhận cảnh báo môi trường [*] | Farmer, Manager, Admin, FCM / eSMS / SMTP Gateway | P | [src/modules/notifications/notification-dispatcher.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/notifications/notification-dispatcher.service.ts>); [src/modules/notifications/alert-notification.listener.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/notifications/alert-notification.listener.ts>) |
| UC34 | Gửi OTP xác thực / khôi phục | FCM / eSMS / SMTP Gateway | I | [src/modules/auth/auth.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/auth/auth.service.ts>); [src/modules/notifications/notification.processor.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/notifications/notification.processor.ts>) |
| UC35 | Yêu cầu dịch vụ dự báo (cổng AI đang chờ phê duyệt) | AI Service | P | [src/modules/predictions/predictions.service.ts](<D:/Khóa Luận/Project/shrimp-core-backend/src/modules/predictions/predictions.service.ts>); [app/main.py](<D:/Khóa Luận/Project/shrimp-ai-service/app/main.py>) |

## Kiểm tra bàn giao

Đã kiểm tra thực tế UI: chọn riêng Use Case Đăng nhập, thấy Open Specification và Open Use Case Details; chuyển System Boundary xuống lớp nền; lưu project. Kiểm đếm XML xuất lại: 6 Actor, 35 UseCase, 86 Association; không tạo Actor mới ngoài 6 tên yêu cầu. Đối chiếu đầu nối thu hoạch: Farmer/Manager/Admin đều nối đúng; crop create/update/status/delete là Manager/Admin, harvest chỉ yêu cầu truy cập batch theo service hiện tại. Telemetry entity có nhiệt độ, pH, DO, độ mặn, độ đục và mực nước.

Không đánh dấu build/test hệ thống là PASS vì nhiệm vụ này không chạy lại các test đó. Kiểm chứng artifact gồm nhập XML trên bản sao, nhập vào project đang mở, chọn phần tử UI, lưu VPP, xuất PNG, xem ảnh và đọc lại XML bằng công cụ chính thức. Các lần thử trên bản sao không tạo Diagram khác trong project gốc.
